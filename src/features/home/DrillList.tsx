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
import { isModifiedFactory, moveDrill } from '../../domain/library';
import { useT } from '../../i18n';
import { GripIcon, MoreIcon, PlusIcon } from '../../ui/icons';
import { vibrate } from '../../platform';
import { createDrillFlow, drillActions } from './drillActions';
import type { Drill } from '../../domain/types';

const LONG_PRESS_MS = 550;

export function DrillList() {
  const t = useT();
  const lib = useApp((s) => s.lib);
  const folderId = useApp((s) => s.settings.activeFolderId);
  const folder = lib.folders.find((f) => f.id === folderId) ?? lib.folders[0];
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
  );
  if (!folder) return null;

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const to = folder.drillIds.indexOf(String(e.over.id));
    commitLib(moveDrill(useApp.getState().lib, String(e.active.id), folder.id, to));
  };

  return (
    <>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={folder.drillIds} strategy={verticalListSortingStrategy}>
          <div className="drill-list">
            {folder.drillIds.map((id) => {
              const d = lib.drills[id];
              return d ? <DrillRow key={id} drill={d} /> : null;
            })}
            {folder.drillIds.length === 0 && (
              <p className="muted" style={{ textAlign: 'center' }}>
                {t('noDrills')}
              </p>
            )}
          </div>
        </SortableContext>
      </DndContext>
      {!folder.builtIn && (
        <button
          className="round-btn primary add-drill"
          aria-label={t('newDrill')}
          onClick={() => void createDrillFlow(folder.id, t)}
        >
          <PlusIcon />
        </button>
      )}
    </>
  );
}

function DrillRow({ drill }: { drill: Drill }) {
  const t = useT();
  const connected = useApp((s) => s.connection.status === 'ready');
  const lastPlayed = useApp((s) => s.settings.lastPlayedDrillId === drill.id);
  const running = useApp((s) => s.run.drillId === drill.id && s.run.phase !== 'idle');
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: drill.id,
  });

  // Tap = play, long press = edit (like the original app).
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

  return (
    <div
      ref={setNodeRef}
      className={classes.join(' ')}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button
        className="drill-main"
        onPointerDown={(e) => {
          longPressed.current = false;
          start.current = { x: e.clientX, y: e.clientY };
          cancel();
          timer.current = setTimeout(() => {
            longPressed.current = true;
            void vibrate(40);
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
          playDrill(drill.id);
        }}
      >
        <span className="drill-dots" aria-hidden>
          <span />
          <span />
          <span />
          <span />
        </span>
        <span className="drill-name">{drill.name}</span>
        {drill.shuffle && <span className="badge">{t('shuffleBadge')}</span>}
        {isModifiedFactory(drill) && <span className="badge">{t('modifiedBadge')}</span>}
      </button>
      <div className="drill-side">
        <button
          className="icon-btn"
          aria-label={t('drillActions')}
          onClick={() => void drillActions(drill.id, t)}
        >
          <MoreIcon />
        </button>
        <span className="grip" aria-label={t('dragToReorder')} {...attributes} {...listeners}>
          <GripIcon />
        </span>
      </div>
    </div>
  );
}
