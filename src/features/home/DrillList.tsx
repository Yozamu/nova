import { useRef, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { commitLib, openEditor, playDrill, toast, toggleFavorite, useApp } from '../../app/store';
import { setReordering, useNav } from '../../app/nav';
import { useBack } from '../../app/back';
import { isMultiLevel, stepsForLevel } from '../../domain/ball';
import { estimateDrill } from '../../domain/estimate';
import { folderOf, isModifiedFactory, moveDrill } from '../../domain/library';
import { displayName } from '../../domain/names';
import { useT } from '../../i18n';
import { GripIcon, MoreIcon, PlusIcon } from '../../ui/icons';
import { vibrate } from '../../platform';
import { createDrillFlow, drillActions } from './drillActions';
import { DrillPreview } from './DrillPreview';
import { drillIdsFor, isVirtual } from './virtualFolders';
import { matchesSearch } from './search';
import { folderDisplayName } from './folderName';
import { fmtDuration } from './SessionSettings';
import type { Drill } from '../../domain/types';

const LONG_PRESS_MS = 500;
const SWIPE_ACTION_PX = 80;

export function DrillList() {
  const t = useT();
  const lib = useApp((s) => s.lib);
  const settings = useApp((s) => s.settings);
  const history = useApp((s) => s.history);
  const reordering = useNav((n) => n.reordering);
  const search = useNav((n) => n.search);
  const folderId = settings.activeFolderId;
  const searching = search !== null;
  const ids = searching
    ? lib.folders
        .flatMap((f) => f.drillIds)
        .filter((id) => {
          const d = lib.drills[id];
          return d && matchesSearch(d, search, settings.level, settings.language);
        })
    : drillIdsFor(folderId, lib, settings.favoriteIds, history);
  const folder = searching ? undefined : lib.folders.find((f) => f.id === folderId);
  const canReorder = reordering && !!folder;
  useBack(reordering, () => setReordering(false));

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 0, tolerance: 4 } }),
  );

  const onDragEnd = (e: DragEndEvent) => {
    if (!folder || !e.over || e.active.id === e.over.id) return;
    const to = folder.drillIds.indexOf(String(e.over.id));
    commitLib(moveDrill(useApp.getState().lib, String(e.active.id), folder.id, to));
  };

  return (
    <>
      {reordering && (
        <div className="reorder-banner">
          <span>{t('reorderHelp')}</span>
          <button className="btn btn-primary" onClick={() => setReordering(false)}>
            {t('done')}
          </button>
        </div>
      )}
      {searching && <div className="section-label">{t('searchResults', { n: ids.length })}</div>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <div className="drill-list">
            {ids.map((id) => {
              const d = lib.drills[id];
              return d ? (
                <DrillRow
                  key={id}
                  drill={d}
                  reorder={canReorder}
                  favorite={settings.favoriteIds.includes(id)}
                  showFolder={searching || isVirtual(folderId)}
                />
              ) : null;
            })}
            {ids.length === 0 && (
              <p className="muted empty">
                {searching ? t('noResults') : isVirtual(folderId) ? t('noDrillsVirtual') : t('noDrills')}
              </p>
            )}
          </div>
        </SortableContext>
      </DndContext>
      {folder && !folder.builtIn && !reordering && (
        <button className="btn btn-ghost add-drill" onClick={() => void createDrillFlow(folder.id, t)}>
          <PlusIcon /> {t('newDrill')}
        </button>
      )}
    </>
  );
}

function DrillRow({
  drill,
  reorder,
  favorite,
  showFolder,
}: {
  drill: Drill;
  reorder: boolean;
  favorite: boolean;
  showFolder: boolean;
}) {
  const t = useT();
  const settings = useApp((s) => s.settings);
  const folderName = useApp((s) => {
    const f = folderOf(s.lib, drill.id);
    return f ? folderDisplayName(f, t) : '';
  });
  const connected = useApp((s) => s.connection.status === 'ready');
  const running = useApp((s) => s.run.drillId === drill.id && s.run.phase !== 'idle');
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: drill.id,
    disabled: !reorder,
  });
  const level = isMultiLevel(drill) ? settings.level : 1;
  const steps = stepsForLevel(drill, level);
  const balls = steps.filter((s) => s.active).length;
  const est = estimateDrill(drill, level, settings, settings.bpmPct);

  // Tap = play, long press = edit, swipe right = favorite, swipe left = edit.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressClick = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiping = useRef(false);
  const [dx, setDx] = useState(0);
  const cancelLongPress = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const endGesture = () => {
    cancelLongPress();
    if (swiping.current) {
      if (dx > SWIPE_ACTION_PX) {
        void vibrate(30);
        toggleFavorite(drill.id);
        toast(favorite ? t('favoriteRemoved') : t('favoriteAdded'));
      } else if (dx < -SWIPE_ACTION_PX) {
        void vibrate(30);
        openEditor(drill.id);
      }
      suppressClick.current = true;
    }
    swiping.current = false;
    start.current = null;
    setDx(0);
  };

  const classes = ['drill'];
  if (settings.lastPlayedDrillId === drill.id) classes.push('last-played');
  if (running) classes.push('running');
  if (isDragging) classes.push('dragging');
  if (!connected) classes.push('offline');

  const info = [
    ...(showFolder && folderName ? [folderName] : []),
    t('ballsCount', { n: balls }),
    ...(est.seconds > 0
      ? [
          settings.mode === 'reps'
            ? `≈ ${fmtDuration(t, est.seconds)}`
            : `≈ ${t('passesCount', { n: est.passes })}`,
        ]
      : []),
    ...(drill.shuffle ? [t('shuffleBadge')] : []),
    ...(isModifiedFactory(drill) ? [t('modifiedBadge')] : []),
  ].join(' · ');

  return (
    <div
      ref={setNodeRef}
      className="drill-swipe"
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      {dx !== 0 && (
        <div className={`swipe-bg ${dx > 0 ? 'fav' : 'edit'}`} aria-hidden>
          <span>
            {dx > 0 ? (favorite ? '☆ ' + t('removeFavoriteShort') : '★ ' + t('favorites')) : t('edit') + ' ✎'}
          </span>
        </div>
      )}
      <div
        className={classes.join(' ')}
        style={dx ? { transform: `translateX(${dx}px)`, transition: 'none' } : undefined}
        onPointerDown={(e) => {
          if (reorder) return;
          start.current = { x: e.clientX, y: e.clientY };
          suppressClick.current = false;
          cancelLongPress();
          timer.current = setTimeout(() => {
            suppressClick.current = true;
            void vibrate(30);
            openEditor(drill.id);
          }, LONG_PRESS_MS);
        }}
        onPointerMove={(e) => {
          if (!start.current || reorder) return;
          const mx = e.clientX - start.current.x;
          const my = e.clientY - start.current.y;
          if (Math.hypot(mx, my) > 10) cancelLongPress();
          if (!swiping.current && Math.abs(mx) > 14 && Math.abs(mx) > Math.abs(my) * 1.5) {
            swiping.current = true;
            (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
          }
          if (swiping.current) setDx(Math.max(-140, Math.min(140, mx)));
        }}
        onPointerUp={endGesture}
        onPointerCancel={endGesture}
        onPointerLeave={() => !swiping.current && cancelLongPress()}
        onContextMenu={(e) => e.preventDefault()}
      >
        <button
          className="drill-main"
          disabled={reorder}
          onClick={() => {
            if (suppressClick.current) {
              suppressClick.current = false;
              return;
            }
            void vibrate(15);
            playDrill(drill.id);
          }}
        >
          <DrillPreview steps={steps} />
          <span className="drill-text">
            <span className="drill-name">
              {favorite && <span className="star">★ </span>}
              {displayName(drill, settings.language)}
            </span>
            <span className="drill-info">{info}</span>
          </span>
        </button>
        {reorder ? (
          <span className="grip" aria-label={t('dragToReorder')} {...attributes} {...listeners}>
            <GripIcon />
          </span>
        ) : (
          <button
            className="icon-btn more"
            aria-label={t('drillActions')}
            onClick={() => void drillActions(drill.id, t)}
          >
            <MoreIcon />
          </button>
        )}
      </div>
    </div>
  );
}
