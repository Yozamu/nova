import { useEffect, useState } from 'react';
import { initApp, log, setPendingImport, useApp } from './app/store';
import { startFeedback } from './app/feedback';
import { decodeShareLink, isShareLink } from './domain/share';
import { totals } from './domain/history';
import { formatTrainingTime, useT } from './i18n';
import { SessionCard } from './features/home/SessionCard';
import { FolderTabs } from './features/home/FolderTabs';
import { DrillList } from './features/home/DrillList';
import { Editor } from './features/editor/Editor';
import { RunOverlay } from './features/run/RunOverlay';
import { SessionSummary } from './features/run/SessionSummary';
import { ShareDialog } from './features/share/ShareDialog';
import { ImportDialog } from './features/share/ImportDialog';
import { Menu } from './features/menu/Menu';
import { History } from './features/history/History';
import { DialogHost } from './ui/dialogs';
import { UpdateBanner } from './features/UpdateBanner';
import { HistoryIcon, MenuIcon } from './ui/icons';

/** Opens a drill shared through a link (…/#drill=…), then clears the address. */
async function handleShareLink(url: string) {
  if (!isShareLink(url)) return;
  const drill = await decodeShareLink(url);
  history.replaceState(null, '', location.pathname + location.search);
  if (drill) setPendingImport(drill);
  else log('Invalid share link');
}

export function App() {
  const t = useT();
  const ready = useApp((s) => s.ready);
  const theme = useApp((s) => s.settings.theme);
  const language = useApp((s) => s.settings.language);
  const [screen, setScreen] = useState<'home' | 'menu' | 'history'>('home');

  useEffect(() => {
    void initApp().then(() => handleShareLink(location.href));
    const stop = startFeedback();
    const onHash = () => void handleShareLink(location.href);
    window.addEventListener('hashchange', onHash);
    return () => {
      stop();
      window.removeEventListener('hashchange', onHash);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = language;
    const color = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color || '#ff6b4a');
  }, [theme, language]);

  if (!ready) return null;

  return (
    <>
      <div className="container">
        <header className="app-header">
          <button className="icon-btn" aria-label={t('history')} onClick={() => setScreen('history')}>
            <HistoryIcon />
          </button>
          <h1>{t('appTitle')}</h1>
          <button className="icon-btn" aria-label={t('menu')} onClick={() => setScreen('menu')}>
            <MenuIcon />
          </button>
        </header>
        <Home />
      </div>

      {screen === 'menu' && <Menu onClose={() => setScreen('home')} onHistory={() => setScreen('history')} />}
      {screen === 'history' && <History onClose={() => setScreen('home')} />}
      <Editor />
      <RunOverlay />
      <ShareDialog />
      <ImportDialog />
      <SessionSummary />
      <DialogHost />
      <Toast />
      <UpdateBanner />
    </>
  );
}

function Home() {
  const t = useT();
  const lib = useApp((s) => s.lib);
  const activeFolderId = useApp((s) => s.settings.activeFolderId);
  const history = useApp((s) => s.history);
  const statsSince = useApp((s) => s.settings.statsSince);
  const showLog = useApp((s) => s.settings.showDebugLog);
  const logs = useApp((s) => s.logs);
  const folder = lib.folders.find((f) => f.id === activeFolderId) ?? lib.folders[0];
  // The level only matters for drills that have one sequence per level (factory drills).
  const showLevels = !!folder?.drillIds.some((id) => (lib.drills[id]?.levels.length ?? 1) > 1);
  const total = totals(history, statsSince);

  return (
    <main>
      <SessionCard showLevels={showLevels} />
      <div className="section-label">{t('drills')}</div>
      <FolderTabs />
      <DrillList />
      <footer className="footer">
        <span>
          {t('footerStats', {
            balls: total.balls.toLocaleString(),
            drills: total.drills.toLocaleString(),
            time: formatTrainingTime(t, total.seconds),
          })}
        </span>
      </footer>
      {showLog && (
        <div className="log-box" aria-label={t('debugLog')}>
          {logs.map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
      )}
    </main>
  );
}

function Toast() {
  const toast = useApp((s) => s.toast);
  const [visible, setVisible] = useState<number | null>(null);
  useEffect(() => {
    if (!toast) return;
    setVisible(toast.id);
    const timer = setTimeout(() => setVisible(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);
  if (!toast || visible !== toast.id) return null;
  return (
    <div className="toast" role="status">
      {toast.text}
    </div>
  );
}
