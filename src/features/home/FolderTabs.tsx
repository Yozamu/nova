import { updateSettings, useApp } from '../../app/store';
import { useT } from '../../i18n';

export function FolderTabs() {
  const t = useT();
  const folders = useApp((s) => s.lib.folders);
  const active = useApp((s) => s.settings.activeFolderId);
  return (
    <nav className="tabs" aria-label={t('folders')}>
      {folders.map((f) => (
        <button
          key={f.id}
          className={`tab${f.id === active ? ' active' : ''}`}
          aria-pressed={f.id === active}
          onClick={() => updateSettings({ activeFolderId: f.id })}
        >
          {f.name}
          {!f.builtIn && <span className="count">{f.drillIds.length}</span>}
        </button>
      ))}
    </nav>
  );
}
