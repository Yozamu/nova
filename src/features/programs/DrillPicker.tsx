import { useState } from 'react';
import { useApp } from '../../app/store';
import { useBack } from '../../app/back';
import { isMultiLevel, stepsForLevel } from '../../domain/ball';
import { displayName } from '../../domain/names';
import { useT } from '../../i18n';
import { ChevronIcon, StarIcon } from '../../ui/icons';
import { DrillPreview } from '../home/DrillPreview';
import { folderDisplayName } from '../home/folderName';
import { FAVORITES_ID } from '../home/virtualFolders';

/** Lower case without accents, so "coupe" finds "Coupé". */
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/**
 * Choose drills for a program. Folders fold open one at a time (favorites first), each telling how
 * many drills it holds and how many are picked; every drill shows its mini table. Searching opens
 * every folder with a match. With `single`, one tap picks the drill.
 */
export function DrillPicker({ onDone, single }: { onDone(ids: string[]): void; single?: boolean }) {
  const t = useT();
  const lib = useApp((s) => s.lib);
  const lang = useApp((s) => s.settings.language);
  const level = useApp((s) => s.settings.level);
  const favorites = useApp((s) => s.settings.favoriteIds);
  const activeFolder = useApp((s) => s.settings.activeFolderId);
  const [picked, setPicked] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const groups = [
    ...(favorites.length
      ? [{ id: FAVORITES_ID, name: t('favorites'), ids: favorites.filter((id) => lib.drills[id]) }]
      : []),
    ...lib.folders.map((f) => ({ id: f.id, name: folderDisplayName(f, t), ids: f.drillIds })),
  ].filter((g) => g.ids.length);
  const [open, setOpen] = useState<string | null>(
    () => groups.find((g) => g.id === activeFolder)?.id ?? groups[0]?.id ?? null,
  );
  useBack(true, () => onDone([]));
  const q = fold(query.trim());
  const toggle = (id: string) => {
    if (single) return onDone([id]);
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  return (
    <div className="overlay sheet-overlay" onClick={() => onDone([])}>
      <div
        className="sheet picker"
        role="dialog"
        aria-modal
        aria-label={t(single ? 'changeDrill' : 'addDrillToProgram')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-title">{t(single ? 'changeDrill' : 'addDrillToProgram')}</div>
        <div className="sheet-body">
          <input
            type="search"
            value={query}
            placeholder={t('searchDrills')}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="picker-list">
          {groups.map((g) => {
            const ids = g.ids.filter((id) => {
              const d = lib.drills[id];
              return d && (!q || fold(displayName(d, lang)).includes(q) || fold(d.name).includes(q));
            });
            if (!ids.length) return null;
            const expanded = !!q || open === g.id;
            const count = ids.filter((id) => picked.includes(id)).length;
            return (
              <div key={g.id} className={`picker-group${expanded ? ' open' : ''}`}>
                <button
                  className="picker-group-head"
                  aria-expanded={expanded}
                  onClick={() => setOpen((o) => (o === g.id ? null : g.id))}
                >
                  {g.id === FAVORITES_ID && <StarIcon filled />}
                  <span className="grow ellipsis">{g.name}</span>
                  {count > 0 && <span className="badge">{t('pickedN', { n: count })}</span>}
                  <span className="count">{ids.length}</span>
                  <ChevronIcon open={expanded} />
                </button>
                {expanded &&
                  ids.map((id) => {
                    const d = lib.drills[id]!;
                    const n = picked.indexOf(id);
                    return (
                      <button
                        key={id}
                        className={`picker-item${n >= 0 ? ' on' : ''}`}
                        aria-pressed={single ? undefined : n >= 0}
                        onClick={() => toggle(id)}
                      >
                        <DrillPreview steps={stepsForLevel(d, isMultiLevel(d) ? level : 1)} />
                        <span className="grow ellipsis">{displayName(d, lang)}</span>
                        {!single && <span className="pick-mark">{n >= 0 ? n + 1 : ''}</span>}
                      </button>
                    );
                  })}
              </div>
            );
          })}
        </div>
        {!single && (
          <div className="sheet-body">
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => onDone([])}>
                {t('cancel')}
              </button>
              <button className="btn btn-primary" disabled={!picked.length} onClick={() => onDone(picked)}>
                {t('addN', { n: picked.length })}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
