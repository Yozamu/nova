import { useState } from 'react';
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { commitPrograms, playProgram, toast, updateSettings, useApp } from '../../app/store';
import { openProgramEditor, useNav } from '../../app/nav';
import { useBack } from '../../app/back';
import { newId } from '../../domain/history';
import { cleanName } from '../../domain/library';
import { displayName } from '../../domain/names';
import { PROGRAM_SORTS, sortPrograms, type Program, type ProgramItem } from '../../domain/program';
import { isMultiLevel } from '../../domain/ball';
import type { Drill, Level } from '../../domain/types';
import { formatClock, useT, type MessageKey, type Translate } from '../../i18n';
import { chooseDialog, promptDialog } from '../../ui/dialogs';
import {
  BackIcon,
  ChevronIcon,
  ClockIcon,
  GripIcon,
  MoreIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  RepeatIcon,
  StarIcon,
  TrashIcon,
} from '../../ui/icons';
import { Slider } from '../../ui/Slider';
import { useSwipeActions } from '../../ui/useSwipeActions';
import { DrillPicker } from './DrillPicker';
import { estimateProgram } from '../../domain/estimate';
import { fmtDuration } from '../home/SessionSettings';
import { openShare } from '../share/shareState';

const SORT_KEYS: Record<(typeof PROGRAM_SORTS)[number], MessageKey> = {
  manual: 'sortManual',
  name: 'sortName',
  duration: 'sortDuration',
};

function setFavorite(p: Program, favorite: boolean) {
  const all = useApp.getState().programs;
  commitPrograms(all.map((x) => (x.id === p.id ? { ...x, favorite } : x)));
}

/** List of training programs: tap to play, swipe right = favorite, swipe left = edit, ⋮ for the rest. */
export function Programs({ onClose }: { onClose(): void }) {
  const t = useT();
  const programs = useApp((s) => s.programs);
  const drills = useApp((s) => s.lib.drills);
  const sort = useApp((s) => s.settings.programSort);
  const connected = useApp((s) => s.connection.status === 'ready');
  const editing = useNav((n) => n.programEditing);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const list = sortPrograms(programs, sort, (p) => estimateProgram(p, drills), favoritesOnly);

  return (
    <div className="screen" role="dialog" aria-modal aria-label={t('programs')}>
      <header className="screen-header">
        <button className="icon-btn" aria-label={t('close')} onClick={onClose}>
          <BackIcon />
        </button>
        <h2>{t('programs')}</h2>
        <button className="icon-btn" aria-label={t('newProgram')} onClick={() => void newProgram(t)}>
          <PlusIcon />
        </button>
      </header>
      <div className="container">
        {programs.length === 0 ? (
          <>
            <p className="muted small">{t('programsHelp')}</p>
            <button className="btn btn-primary btn-block" onClick={() => void newProgram(t)}>
              <PlusIcon /> {t('newProgram')}
            </button>
          </>
        ) : (
          <div className="program-toolbar">
            <button
              className={`chip icon-chip${favoritesOnly ? ' active' : ''}`}
              aria-pressed={favoritesOnly}
              aria-label={t('favoritesOnly')}
              title={t('favoritesOnly')}
              onClick={() => setFavoritesOnly((v) => !v)}
            >
              <StarIcon filled />
            </button>
            <div className="seg sort-seg" role="tablist" aria-label={t('sortLabel')}>
              {PROGRAM_SORTS.map((s) => (
                <button
                  key={s}
                  className={sort === s ? 'active' : ''}
                  onClick={() => updateSettings({ programSort: s })}
                >
                  {t(SORT_KEYS[s])}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="drill-list">
          {list.map((p) => (
            <ProgramRow key={p.id} program={p} connected={connected} />
          ))}
          {favoritesOnly && list.length === 0 && <p className="muted empty">{t('noFavoritePrograms')}</p>}
        </div>
        {programs.length > 0 && (
          <p className="muted small">{connected ? t('programSwipeHelp') : t('connectToPlay')}</p>
        )}
      </div>
      {editing && <ProgramEditor key={editing} id={editing} />}
    </div>
  );
}

function ProgramRow({ program: p, connected }: { program: Program; connected: boolean }) {
  const t = useT();
  const drills = useApp((s) => s.lib.drills);
  const toggleFav = () => {
    setFavorite(p, !p.favorite);
    toast(p.favorite ? t('favoriteRemoved') : t('favoriteAdded'));
  };
  const { dx, handlers, consumeClick } = useSwipeActions({
    onRight: toggleFav,
    onLeft: () => openProgramEditor(p.id),
    onLongPress: () => openProgramEditor(p.id),
  });

  const actions = async () => {
    const choice = await chooseDialog({
      title: p.name,
      options: [
        { value: 'favorite', label: p.favorite ? t('removeFavorite') : t('addFavorite') },
        { value: 'edit', label: t('edit') },
        { value: 'share', label: t('share') },
        { value: 'duplicate', label: t('duplicate') },
        { value: 'delete', label: t('delete'), danger: true },
      ],
    });
    const all = useApp.getState().programs;
    if (choice === 'favorite') toggleFav();
    else if (choice === 'edit') openProgramEditor(p.id);
    else if (choice === 'share') openShare({ kind: 'program', id: p.id });
    else if (choice === 'duplicate') {
      const copy = {
        ...structuredClone(p),
        id: newId(),
        name: cleanName(`${p.name} ${t('copySuffix')}`) ?? p.name,
        favorite: false,
      };
      commitPrograms([...all, copy]);
    } else if (choice === 'delete') {
      commitPrograms(all.filter((x) => x.id !== p.id));
      toast(t('deleted', { name: p.name }), { label: t('undo'), run: () => commitPrograms(all) });
    }
  };

  return (
    <div className="drill-swipe">
      {dx !== 0 && (
        <div className={`swipe-bg ${dx > 0 ? 'fav' : 'edit'}`} aria-hidden>
          <span>
            {dx > 0
              ? p.favorite
                ? '☆ ' + t('removeFavoriteShort')
                : '★ ' + t('favorites')
              : t('edit') + ' ✎'}
          </span>
        </div>
      )}
      <div
        className={`drill${connected ? '' : ' offline'}`}
        style={dx ? { transform: `translateX(${dx}px)`, transition: 'none' } : undefined}
        {...handlers}
      >
        <button
          className="drill-main"
          onClick={() => {
            if (consumeClick()) return;
            if (connected) playProgram(p.id);
            else toast(t('connectToPlay'));
          }}
        >
          <span className="play-badge">
            <PlayIcon />
          </span>
          <span className="drill-text">
            <span className="drill-name">
              {p.favorite && <span className="star">★ </span>}
              {p.name}
            </span>
            <span className="drill-info">
              {t('programInfo', { n: p.items.length, time: formatClock(estimateProgram(p, drills)) })}
            </span>
          </span>
        </button>
        <button className="icon-btn more" aria-label={t('drillActions')} onClick={() => void actions()}>
          <MoreIcon />
        </button>
      </div>
    </div>
  );
}

async function newProgram(t: Translate) {
  const name = await promptDialog({
    title: t('programName'),
    initial: '',
    placeholder: t('programNamePlaceholder'),
    validate: (v) => (cleanName(v) ? null : t('invalidName')),
  });
  if (!name) return;
  newProgramName = cleanName(name)!;
  openProgramEditor('new');
}

let newProgramName = '';

function newItem(drillId: string): ProgramItem {
  const s = useApp.getState().settings;
  return {
    id: newId(),
    drillId,
    level: s.level,
    mode: 'time',
    reps: 10,
    timeSeconds: 60,
    pauseSeconds: s.pauseSeconds,
    restSeconds: 30,
  };
}

function ProgramEditor({ id }: { id: string }) {
  const t = useT();
  const lib = useApp((s) => s.lib);
  const original = useApp((s) => s.programs.find((p) => p.id === id));
  const [draft, setDraft] = useState<Program>(
    () =>
      original ?? {
        id: newId(),
        name: newProgramName || t('newProgram'),
        items: [],
        updatedAt: new Date().toISOString(),
      },
  );
  const [picking, setPicking] = useState<'add' | number | null>(original ? null : 'add');
  // Cards are folded to one line when there are several, so the order is easy to see and change.
  const [open, setOpen] = useState<string | null>(() =>
    original && original.items.length <= 2 ? (original.items[0]?.id ?? null) : null,
  );
  const close = () => openProgramEditor(null);
  useBack(true, close);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 0, tolerance: 4 } }),
  );
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    setDraft((d) => {
      const from = d.items.findIndex((it) => it.id === e.active.id);
      const to = d.items.findIndex((it) => it.id === e.over!.id);
      return { ...d, items: arrayMove(d.items, from, to) };
    });
  };

  const update = (i: number, patch: Partial<ProgramItem>) =>
    setDraft((d) => ({ ...d, items: d.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) }));

  const save = () => {
    const all = useApp.getState().programs;
    const saved = { ...draft, updatedAt: new Date().toISOString() };
    commitPrograms(
      all.some((p) => p.id === saved.id) ? all.map((p) => (p.id === saved.id ? saved : p)) : [...all, saved],
    );
    toast(t('savedShort'));
    close();
  };

  return (
    <div className="screen" role="dialog" aria-modal aria-label={t('editProgram')}>
      <header className="screen-header">
        <button className="icon-btn" aria-label={t('close')} onClick={close}>
          <BackIcon />
        </button>
        <h2>{draft.name}</h2>
        <button
          className="icon-btn"
          aria-label={t('rename')}
          onClick={async () => {
            const name = await promptDialog({
              title: t('programName'),
              initial: draft.name,
              validate: (v) => (cleanName(v) ? null : t('invalidName')),
            });
            if (name) setDraft((d) => ({ ...d, name: cleanName(name)! }));
          }}
        >
          <PencilIcon />
        </button>
      </header>
      <div className="editor-body">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={draft.items.map((it) => it.id)} strategy={verticalListSortingStrategy}>
            {draft.items.map((it, i) => (
              <ProgramItemCard
                key={it.id}
                t={t}
                index={i}
                item={it}
                drill={lib.drills[it.drillId]}
                open={open === it.id}
                onOpen={() => setOpen((o) => (o === it.id ? null : it.id))}
                onChange={(patch) => update(i, patch)}
                onChangeDrill={() => setPicking(i)}
                onDelete={() => setDraft((d) => ({ ...d, items: d.items.filter((_, j) => j !== i) }))}
              />
            ))}
          </SortableContext>
        </DndContext>
        <button className="btn btn-ghost btn-block add-drill" onClick={() => setPicking('add')}>
          <PlusIcon /> {t('addDrillToProgram')}
        </button>
        {picking !== null && (
          <DrillPicker
            single={picking !== 'add'}
            onDone={(ids) => {
              const target = picking;
              setPicking(null);
              if (!ids.length) return;
              if (target === 'add') setDraft((d) => ({ ...d, items: [...d.items, ...ids.map(newItem)] }));
              else update(target, { drillId: ids[0]! });
            }}
          />
        )}
      </div>
      <footer className="editor-footer">
        <button className="btn btn-ghost" onClick={close}>
          {t('cancel')}
        </button>
        <button className="btn btn-primary" disabled={draft.items.length === 0} onClick={save}>
          {t('save')}
        </button>
      </footer>
    </div>
  );
}

interface CardProps {
  t: Translate;
  index: number;
  item: ProgramItem;
  drill: Drill | undefined;
  open: boolean;
  onOpen(): void;
  onChange(patch: Partial<ProgramItem>): void;
  onChangeDrill(): void;
  onDelete(): void;
}

/** One drill of the program: drag by the grip, tap to unfold its settings. */
function ProgramItemCard({
  t,
  index,
  item: it,
  drill,
  open,
  onOpen,
  onChange,
  onChangeDrill,
  onDelete,
}: CardProps) {
  const lang = useApp((s) => s.settings.language);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: it.id });
  const multi = !!drill && isMultiLevel(drill);
  const amount = it.mode === 'reps' ? t('passesCount', { n: it.reps }) : fmtDuration(t, it.timeSeconds);
  const summary = [
    ...(multi ? [t('levelShortN', { n: it.level })] : []),
    amount,
    `${t('restShort')} ${fmtDuration(t, it.restSeconds)}`,
  ].join(' · ');

  return (
    <section
      ref={setNodeRef}
      className={`step program-item${open ? ' open' : ''}${isDragging ? ' dragging' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <div className="step-head">
        <span className="grip" aria-label={t('dragToReorder')} {...attributes} {...listeners}>
          <GripIcon />
        </span>
        <button className="step-title" onClick={onOpen} aria-expanded={open}>
          <span className="title">{index + 1}</span>
          <span className="program-item-text">
            <strong className="ellipsis">{drill ? displayName(drill, lang) : t('missingDrill')}</strong>
            <span className="step-summary ellipsis">{summary}</span>
          </span>
          <ChevronIcon open={open} />
        </button>
        <button className="icon-btn" aria-label={t('delete')} onClick={onDelete}>
          <TrashIcon />
        </button>
      </div>
      {open && (
        <div className="variant program-settings">
          <div className="program-modes">
            <div className="seg mode-inline" role="tablist" aria-label={t('modeLabel')}>
              <button
                className={it.mode === 'reps' ? 'active' : ''}
                onClick={() => onChange({ mode: 'reps' })}
              >
                <RepeatIcon /> {t('modeReps')}
              </button>
              <button
                className={it.mode === 'time' ? 'active' : ''}
                onClick={() => onChange({ mode: 'time' })}
              >
                <ClockIcon /> {t('modeTime')}
              </button>
            </div>
            {multi && (
              <div className="seg level-seg" role="tablist" aria-label={t('level')}>
                <span className="seg-label">{t('levelPrefix')}</span>
                {([1, 2, 3] as Level[]).map((l) => (
                  <button
                    key={l}
                    className={it.level === l ? 'active' : ''}
                    onClick={() => onChange({ level: l })}
                  >
                    {l}
                  </button>
                ))}
              </div>
            )}
          </div>
          {it.mode === 'reps' ? (
            <Slider
              label={t('passesLabel')}
              value={it.reps}
              min={1}
              max={50}
              step={1}
              format={(v) => t('passesCount', { n: v })}
              onChange={(reps) => onChange({ reps })}
            />
          ) : (
            <Slider
              label={t('modeTime')}
              value={it.timeSeconds}
              min={20}
              max={300}
              step={10}
              format={(v) => fmtDuration(t, v)}
              onChange={(timeSeconds) => onChange({ timeSeconds })}
            />
          )}
          <Slider
            label={t('pauseLabel')}
            value={it.pauseSeconds}
            min={0}
            max={5}
            step={0.5}
            format={(v) => t('secondsShort', { n: v })}
            onChange={(pauseSeconds) => onChange({ pauseSeconds })}
          />
          <Slider
            label={t('restLabel')}
            value={it.restSeconds}
            min={0}
            max={300}
            step={5}
            format={(v) => fmtDuration(t, v)}
            onChange={(restSeconds) => onChange({ restSeconds })}
          />
          <button className="btn btn-ghost btn-block" onClick={onChangeDrill}>
            {t('changeDrill')}
          </button>
        </div>
      )}
    </section>
  );
}
