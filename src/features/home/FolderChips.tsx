import { useEffect, useRef, useState, type ReactNode } from 'react';
import { updateSettings, useApp } from '../../app/store';
import { openScreen, setSearch, useNav } from '../../app/nav';
import { useBack } from '../../app/back';
import { useT, type MessageKey } from '../../i18n';
import {
  ChevronIcon,
  CloseIcon,
  HistoryIcon,
  MoreIcon,
  ProgramsIcon,
  SearchIcon,
  ShuffleIcon,
  StarIcon,
} from '../../ui/icons';
import type { Folder } from '../../domain/types';
import { folderActions } from './drillActions';
import { folderDisplayName } from './folderName';
import { SEARCH_FILTERS, type SearchFilter } from './search';
import { FAVORITES_ID, RECENTS_ID, isVirtual } from './virtualFolders';

const FILTER_KEYS: Record<SearchFilter, MessageKey> = {
  top: 'filterTop',
  back: 'filterBack',
  left: 'filterLeft',
  right: 'filterRight',
  random: 'filterRandom',
};

/**
 * Bar kept at the top of the list: search, favorites and recents always at hand, then one menu for
 * the folders (factory folders first, the user's folders after a divider), each with its drill count.
 * The magnifier turns the bar into a search field.
 */
export function FolderChips() {
  const t = useT();
  const folders = useApp((s) => s.lib.folders);
  const active = useApp((s) => s.settings.activeFolderId);
  const search = useNav((n) => n.search);
  useBack(search !== null, () => setSearch(null));
  // While favorites or recents are shown, the menu keeps showing the folder chosen last.
  const lastFolder = useRef(isVirtual(active) ? folders[0]?.id : active);
  if (!isVirtual(active)) lastFolder.current = active;
  const current = folders.find((f) => f.id === lastFolder.current) ?? folders[0];

  if (search) {
    const toggle = (f: SearchFilter) =>
      setSearch({
        ...search,
        filters: search.filters.includes(f) ? search.filters.filter((x) => x !== f) : [...search.filters, f],
      });
    return (
      <nav className="chips-bar search-bar" aria-label={t('searchDrills')}>
        <div className="search-row">
          <SearchIcon />
          <input
            type="search"
            autoFocus
            value={search.query}
            placeholder={t('searchDrills')}
            aria-label={t('searchDrills')}
            onChange={(e) => setSearch({ ...search, query: e.target.value })}
          />
          <button className="icon-btn" aria-label={t('closeSearch')} onClick={() => setSearch(null)}>
            <CloseIcon />
          </button>
        </div>
        <div className="chips filters">
          {SEARCH_FILTERS.map((f) => (
            <button
              key={f}
              className={`chip filter-${f}${search.filters.includes(f) ? ' active' : ''}`}
              aria-pressed={search.filters.includes(f)}
              aria-label={t(FILTER_KEYS[f])}
              onClick={() => toggle(f)}
            >
              {f === 'random' ? (
                <span className="chip-icon" title={t(FILTER_KEYS[f])}>
                  <ShuffleIcon />
                </span>
              ) : (
                t(FILTER_KEYS[f])
              )}
            </button>
          ))}
        </div>
      </nav>
    );
  }

  const shortcut = (id: string, label: string, icon: ReactNode) => (
    <button
      className={`chip icon-chip${active === id ? ' active' : ''}`}
      aria-pressed={active === id}
      aria-label={label}
      title={label}
      onClick={() => updateSettings({ activeFolderId: id })}
    >
      {icon}
    </button>
  );

  return (
    <nav className="chips-bar folder-bar" aria-label={t('folders')}>
      <button
        className="icon-btn"
        aria-label={t('searchDrills')}
        onClick={() => setSearch({ query: '', filters: [] })}
      >
        <SearchIcon />
      </button>
      {shortcut(FAVORITES_ID, t('favorites'), <StarIcon filled />)}
      {shortcut(RECENTS_ID, t('recents'), <HistoryIcon />)}
      {current && <FolderMenu folders={folders} current={current} selected={!isVirtual(active)} />}
      <button
        className="icon-btn programs-btn"
        aria-label={t('programs')}
        title={t('programs')}
        onClick={() => openScreen('programs')}
      >
        <ProgramsIcon />
      </button>
      <button className="icon-btn" aria-label={t('folderActions')} onClick={() => void folderActions(t)}>
        <MoreIcon />
      </button>
    </nav>
  );
}

/** "Base 6 ▾": opens the list of folders, factory ones first, then the user's after a divider. */
function FolderMenu({
  folders,
  current,
  selected,
}: {
  folders: Folder[];
  current: Folder;
  selected: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useBack(open, () => setOpen(false));
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const builtIn = folders.filter((f) => f.builtIn);
  const mine = folders.filter((f) => !f.builtIn);
  const item = (f: Folder) => (
    <button
      key={f.id}
      role="menuitemradio"
      aria-checked={selected && f.id === current.id}
      className={`folder-item${selected && f.id === current.id ? ' active' : ''}`}
      onClick={() => {
        updateSettings({ activeFolderId: f.id });
        setOpen(false);
      }}
    >
      <span className="ellipsis">{folderDisplayName(f, t)}</span>
      <span className="count">{f.drillIds.length}</span>
    </button>
  );

  return (
    <div className="folder-menu" ref={box}>
      <button
        className={`chip folder-current${selected ? ' active' : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t('folders')} : ${folderDisplayName(current, t)}`}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="ellipsis">{folderDisplayName(current, t)}</span>
        <span className="count">{current.drillIds.length}</span>
        <ChevronIcon open={open} />
      </button>
      {open && (
        <div className="folder-list" role="menu">
          {builtIn.map(item)}
          {builtIn.length > 0 && mine.length > 0 && <hr className="folder-sep" />}
          {mine.map(item)}
        </div>
      )}
    </div>
  );
}
