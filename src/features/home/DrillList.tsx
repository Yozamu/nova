import { useRef } from 'react';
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
import { commitLib, openEditor, playDrill, useApp } from '../../app/store';
import { setReordering, useNav } from '../../app/nav';
import { useBack } from '../../app/back';
import { isMultiLevel, stepsForLevel } from '../../domain/ball';
import { isModifiedFactory, moveDrill } from '../../domain/library';
import { displayName } from '../../domain/names';
import { useT } from '../../i18n';
import { GripIcon, MoreIcon, PlusIcon } from '../../ui/icons';
import { vibrate } from '../../platform';
import { createDrillFlow, drillActions } from './drillActions';
import { DrillPreview } from './DrillPreview';
import { drillIdsFor, isVirtual } from './virtualFolders';
import type { Drill } from '../../domain/types';

const LONG_PRESS_MS = 500;

export function DrillList() {
  const t = useT();
  const lib = useApp((s) => s.lib);
  const folderId = useApp((s) => s.settings.activeFolderId);
  const favorites = useApp((s) => s.settings.favoriteIds);
  const history = useApp((s) => s.history);
  const reordering = useNav((n) => n.reordering);
  const ids = drillIdsFor(folderId, lib, favorites, history);
  const folder = lib.folders.find((f) => f.id === folderId);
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
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <div className="drill-list">
            {ids.map((id) => {
              const d = lib.drills[id];
              return d ? (
                <DrillRow key={id} drill={d} reorder={canReorder} favorite={favorites.includes(id)} />
              ) : null;
            })}
            {ids.length === 0 && (
              <p className="muted empty">{isVirtual(folderId) ? t('noDrillsVirtual') : t('noDrills')}</p>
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

function DrillRow({ drill, reorder, favorite }: { drill: Drill; reorder: boolean; favorite: boolean }) {
  const t = useT();
  const lang = useApp((s) => s.settings.language);
  const level = useApp((s) => s.settings.level);
  const connected = useApp((s) => s.connection.status === 'ready');
  const lastPlayed = useApp((s) => s.settings.lastPlayedDrillId === drill.id);
  const running = useApp((s) => s.run.drillId === drill.id && s.run.phase !== 'idle');
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: drill.id,
    disabled: !reorder,
  });
  const steps = stepsForLevel(drill, isMultiLevel(drill) ? level : 1);
  const balls = steps.filter((s) => s.active).length;

  // Tap = play, long press = edit.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const classes = ['drill'];
  if (lastPlayed) classes.push('last-played');
  if (running) classes.push('running');
  if (isDragging) classes.push('dragging');
  if (!connected) classes.push('offline');

  const info = [
    t('ballsCount', { n: balls }),
    ...(drill.shuffle ? [t('shuffleBadge')] : []),
    ...(isModifiedFactory(drill) ? [t('modifiedBadge')] : []),
  ].join(' · ');

  return (
    <div
      ref={setNodeRef}
      className={classes.join(' ')}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button
        className="drill-main"
        disabled={reorder}
        onPointerDown={(e) => {
          longPressed.current = false;
          start.current = { x: e.clientX, y: e.clientY };
          cancel();
          timer.current = setTimeout(() => {
            longPressed.current = true;
            void vibrate(30);
            openEditor(drill.id);
          }, LONG_PRESS_MS);
        }}
        onPointerMove={(e) => {
          if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10)
            cancel();
        }}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onContextMenu={(e) => e.preventDefault()}
        onClick={() => {
          if (longPressed.current) {
            longPressed.current = false;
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
            {displayName(drill, lang)}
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
  );
}
