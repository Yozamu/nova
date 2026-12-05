import { useState } from 'react';
import { commitPrograms, playProgram, toast, useApp } from '../../app/store';
import { openProgramEditor, useNav } from '../../app/nav';
import { useBack } from '../../app/back';
import { newId } from '../../domain/history';
import { cleanName } from '../../domain/library';
import { displayName } from '../../domain/names';
import type { Program, ProgramItem } from '../../domain/program';
import { isMultiLevel } from '../../domain/ball';
import type { Level } from '../../domain/types';
import { formatClock, useT, type Translate } from '../../i18n';
import { chooseDialog, promptDialog } from '../../ui/dialogs';
import { BackIcon, DownIcon, MoreIcon, PlayIcon, PlusIcon, TrashIcon, UpIcon } from '../../ui/icons';
import { Stepper } from '../../ui/Stepper';
import { DrillPicker } from './DrillPicker';
import { estimateProgram } from '../../domain/estimate';
import { folderDisplayName } from '../home/folderName';
import { openShare } from '../share/shareState';

/** List of training programs; tap to play, ⋮ to edit, share, duplicate or delete. */
export function Programs({ onClose }: { onClose(): void }) {
  const t = useT();
  const programs = useApp((s) => s.programs);
  const connected = useApp((s) => s.connection.status === 'ready');
  const editing = useNav((n) => n.programEditing);

  const actions = async (p: Program) => {
    const choice = await chooseDialog({
      title: p.name,
      options: [
        { value: 'edit', label: t('edit') },
        { value: 'share', label: t('share') },
        { value: 'duplicate', label: t('duplicate') },
        { value: 'delete', label: t('delete'), danger: true },
      ],
    });
    const all = useApp.getState().programs;
    if (choice === 'edit') openProgramEditor(p.id);
    else if (choice === 'share') openShare({ kind: 'program', id: p.id });
    else if (choice === 'duplicate') {
      const copy = {
        ...structuredClone(p),
        id: newId(),
        name: cleanName(`${p.name} ${t('copySuffix')}`) ?? p.name,
      };
      commitPrograms([...all, copy]);
    } else if (choice === 'delete') {
      commitPrograms(all.filter((x) => x.id !== p.id));
      toast(t('deleted', { name: p.name }), { label: t('undo'), run: () => commitPrograms(all) });
    }
  };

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
        <p className="muted small">{t('programsHelp')}</p>
        {programs.length === 0 && (
          <button className="btn btn-primary btn-block" onClick={() => void newProgram(t)}>
            <PlusIcon /> {t('newProgram')}
          </button>
        )}
        <div className="drill-list">
          {programs.map((p) => (
            <div key={p.id} className="drill">
              <button className="drill-main" onClick={() => playProgram(p.id)} disabled={!connected}>
                <span className="play-badge">
                  <PlayIcon />
                </span>
                <span className="drill-text">
                  <span className="drill-name">{p.name}</span>
                  <span className="drill-info">
                    {t('programInfo', {
                      n: p.items.length,
                      time: formatClock(estimateProgram(p, useApp.getState().lib.drills)),
                    })}
                  </span>
                </span>
              </button>
              <button
                className="icon-btn more"
                aria-label={t('drillActions')}
                onClick={() => void actions(p)}
              >
                <MoreIcon />
              </button>
            </div>
          ))}
        </div>
        {!connected && programs.length > 0 && <p className="muted small">{t('connectToPlay')}</p>}
      </div>
      {editing && <ProgramEditor key={editing} id={editing} />}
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

/** Asks for a drill: folder first, then the drill. */
export async function pickDrill(t: Translate): Promise<string | null> {
  const { lib, settings } = useApp.getState();
  const folderId = await chooseDialog({
    title: t('chooseFolder'),
    options: lib.folders
      .filter((f) => f.drillIds.length)
      .map((f) => ({ value: f.id, label: folderDisplayName(f, t), right: String(f.drillIds.length) })),
  });
  if (!folderId) return null;
  const folder = lib.folders.find((f) => f.id === folderId)!;
  return chooseDialog({
    title: folderDisplayName(folder, t),
    options: folder.drillIds
      .filter((id) => lib.drills[id])
      .map((id) => ({ value: id, label: displayName(lib.drills[id]!, settings.language) })),
  });
}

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
  const lang = useApp((s) => s.settings.language);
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
  const [picking, setPicking] = useState(original ? false : true);
  const close = () => openProgramEditor(null);
  useBack(true, close);

  const update = (i: number, patch: Partial<ProgramItem>) =>
    setDraft((d) => ({ ...d, items: d.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) }));
  const move = (i: number, dir: -1 | 1) =>
    setDraft((d) => {
      const items = [...d.items];
      const j = i + dir;
      if (j < 0 || j >= items.length) return d;
      [items[i], items[j]] = [items[j]!, items[i]!];
      return { ...d, items };
    });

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
          className="link-btn inline"
          onClick={async () => {
            const name = await promptDialog({
              title: t('programName'),
              initial: draft.name,
              validate: (v) => (cleanName(v) ? null : t('invalidName')),
            });
            if (name) setDraft((d) => ({ ...d, name: cleanName(name)! }));
          }}
        >
          {t('rename')}
        </button>
      </header>
      <div className="editor-body">
        {draft.items.map((it, i) => {
          const drill = lib.drills[it.drillId];
          return (
            <section key={it.id} className="step program-item">
              <div className="step-head">
                <span className="title">{i + 1}</span>
                <button
                  className="grow left ellipsis"
                  onClick={async () => {
                    const drillId = await pickDrill(t);
                    if (drillId) update(i, { drillId });
                  }}
                >
                  <strong>{drill ? displayName(drill, lang) : t('missingDrill')}</strong>
                </button>
                <button
                  className="icon-btn"
                  aria-label={t('moveUp')}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                >
                  <UpIcon />
                </button>
                <button
                  className="icon-btn"
                  aria-label={t('moveDown')}
                  disabled={i === draft.items.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <DownIcon />
                </button>
                <button
                  className="icon-btn"
                  aria-label={t('delete')}
                  onClick={() => setDraft((d) => ({ ...d, items: d.items.filter((_, j) => j !== i) }))}
                >
                  <TrashIcon />
                </button>
              </div>
              <div className="variant">
                <div className="session-row">
                  {drill && isMultiLevel(drill) && (
                    <div className="seg levels">
                      <span className="seg-label">{t('level')}</span>
                      {([1, 2, 3] as Level[]).map((l) => (
                        <button
                          key={l}
                          className={it.level === l ? 'active' : ''}
                          onClick={() => update(i, { level: l })}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="seg mode">
                    <button
                      className={it.mode === 'reps' ? 'active' : ''}
                      onClick={() => update(i, { mode: 'reps' })}
                    >
                      {t('modeReps')}
                    </button>
                    <button
                      className={it.mode === 'time' ? 'active' : ''}
                      onClick={() => update(i, { mode: 'time' })}
                    >
                      {t('modeTime')}
                    </button>
                  </div>
                </div>
                <div className="grid3">
                  {it.mode === 'reps' ? (
                    <Stepper
                      compact
                      label={t('count')}
                      value={it.reps}
                      step={1}
                      min={1}
                      max={999}
                      onChange={(reps) => update(i, { reps })}
                    />
                  ) : (
                    <Stepper
                      compact
                      label={t('timeSeconds')}
                      value={it.timeSeconds}
                      step={10}
                      min={10}
                      max={3600}
                      onChange={(timeSeconds) => update(i, { timeSeconds })}
                    />
                  )}
                  <Stepper
                    compact
                    label={t('pauseSeconds')}
                    value={it.pauseSeconds}
                    step={0.5}
                    min={0}
                    max={5}
                    onChange={(pauseSeconds) => update(i, { pauseSeconds })}
                  />
                  <Stepper
                    compact
                    label={t('restSeconds')}
                    value={it.restSeconds}
                    step={5}
                    min={0}
                    max={600}
                    onChange={(restSeconds) => update(i, { restSeconds })}
                  />
                </div>
              </div>
            </section>
          );
        })}
        <button className="btn btn-ghost btn-block add-drill" onClick={() => setPicking(true)}>
          <PlusIcon /> {t('addDrillToProgram')}
        </button>
        {picking && (
          <DrillPicker
            onDone={(ids) => {
              setPicking(false);
              if (ids.length) setDraft((d) => ({ ...d, items: [...d.items, ...ids.map(newItem)] }));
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
