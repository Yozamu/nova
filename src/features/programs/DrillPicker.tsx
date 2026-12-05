import { useState } from 'react';
import { useApp } from '../../app/store';
import { useBack } from '../../app/back';
import { displayName } from '../../domain/names';
import { useT } from '../../i18n';
import { folderDisplayName } from '../home/folderName';

/** Choose several drills at once (checkboxes grouped by folder, with a search field). */
export function DrillPicker({ onDone }: { onDone(ids: string[]): void }) {
  const t = useT();
  const lib = useApp((s) => s.lib);
  const lang = useApp((s) => s.settings.language);
  const [picked, setPicked] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  useBack(true, () => onDone([]));
  const q = query.trim().toLowerCase();
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <div className="overlay sheet-overlay" onClick={() => onDone([])}>
      <div
        className="sheet picker"
        role="dialog"
        aria-modal
        aria-label={t('addDrillToProgram')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-title">{t('addDrillToProgram')}</div>
        <div className="sheet-body">
          <input
            type="search"
            value={query}
            placeholder={t('searchDrills')}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="picker-list">
          {lib.folders.map((f) => {
            const ids = f.drillIds.filter((id) => {
              const d = lib.drills[id];
              return (
                d &&
                (!q || displayName(d, lang).toLowerCase().includes(q) || d.name.toLowerCase().includes(q))
              );
            });
            if (!ids.length) return null;
            return (
              <div key={f.id}>
                <div className="section-label">{folderDisplayName(f, t)}</div>
                {ids.map((id) => (
                  <label key={id} className="sheet-item picker-item">
                    <input type="checkbox" checked={picked.includes(id)} onChange={() => toggle(id)} />
                    <span className="grow">{displayName(lib.drills[id]!, lang)}</span>
                    {picked.includes(id) && <span className="badge">{picked.indexOf(id) + 1}</span>}
                  </label>
                ))}
              </div>
            );
          })}
        </div>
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
      </div>
    </div>
  );
}
