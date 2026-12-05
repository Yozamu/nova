import { useEffect, useState } from 'react';
import { initApp, log, setPendingImport, useApp } from './app/store';
import { startFeedback } from './app/feedback';
import { installBackHandling, useBack } from './app/back';
import { openScreen, useNav } from './app/nav';
import { decodeShare, isShareLink } from './domain/share';
import { streak, totals, weekStart } from './domain/history';
import { formatTrainingTime, useT } from './i18n';
import { SessionSettings } from './features/home/SessionSettings';
import { FolderChips } from './features/home/FolderChips';
import { DrillList } from './features/home/DrillList';
import { BottomBar } from './features/home/BottomBar';
import { IntensitySheet } from './features/home/IntensitySheet';
import { drillIdsFor } from './features/home/virtualFolders';
import { isMultiLevel } from './domain/ball';
import { Editor } from './features/editor/Editor';
import { RunOverlay } from './features/run/RunOverlay';
import { SessionSummary } from './features/run/SessionSummary';
import { ShareDialog } from './features/share/ShareDialog';
import { ImportDialog } from './features/share/ImportDialog';
import { Menu } from './features/menu/Menu';
import { History } from './features/history/History';
import { Programs } from './features/programs/Programs';
import { DialogHost } from './ui/dialogs';
import { UpdateBanner } from './features/UpdateBanner';
import { Tips } from './features/Tips';
import { HistoryIcon, SettingsIcon } from './ui/icons';
import { installFileOpening } from './app/fileOpen';

/** Opens content shared through a link (…/#drill=…), then clears the address. */
async function handleShareLink(url: string) {
  if (!isShareLink(url)) return;
  const payload = await decodeShare(url);
  if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
  if (payload) setPendingImport(payload);
  else log('Invalid share link');
}

/** "auto" follows the phone's dark mode. */
function useResolvedTheme(theme: string): string {
  const query = '(prefers-color-scheme: dark)';
  const [dark, setDark] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const mq = matchMedia(query);
    const onChange = () => setDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return theme === 'auto' ? (dark ? 'night' : 'standard') : theme;
}

export function App() {
  const t = useT();
  const ready = useApp((s) => s.ready);
  const theme = useResolvedTheme(useApp((s) => s.settings.theme));
  const language = useApp((s) => s.settings.language);
  const screen = useNav((n) => n.screen);
  const showLevelsHere = useApp((s) =>
    drillIdsFor(s.settings.activeFolderId, s.lib, s.settings.favoriteIds, s.history).some(
      (id) => s.lib.drills[id] && isMultiLevel(s.lib.drills[id]),
    ),
  );

  useEffect(() => {
    void installBackHandling();
    void initApp().then(() => {
      void handleShareLink(location.href);
      void installFileOpening(handleShareLink);
    });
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

  useBack(screen !== 'home', () => openScreen('home'));

  if (!ready) return null;

  return (
    <>
      <div className="container home">
        <header className="app-header">
          <button className="icon-btn" aria-label={t('history')} onClick={() => openScreen('history')}>
            <HistoryIcon />
          </button>
          <h1>{t('appTitle')}</h1>
          <button className="icon-btn" aria-label={t('settings')} onClick={() => openScreen('menu')}>
            <SettingsIcon />
          </button>
        </header>
        <Home />
      </div>
      <BottomBar />

      {screen === 'menu' && <Menu onClose={() => openScreen('home')} />}
      {screen === 'history' && <History onClose={() => openScreen('home')} />}
      {screen === 'programs' && <Programs onClose={() => openScreen('home')} />}
      <Editor />
      <RunOverlay />
      <IntensitySheet showLevels={showLevelsHere} />
      <ShareDialog />
      <ImportDialog />
      <SessionSummary />
      <Tips />
      <DialogHost />
      <Toast />
      <UpdateBanner />
    </>
  );
}

function Home() {
  const t = useT();
  const lib = useApp((s) => s.lib);
  const settings = useApp((s) => s.settings);
  const history = useApp((s) => s.history);
  const logs = useApp((s) => s.logs);
  const ids = drillIdsFor(settings.activeFolderId, lib, settings.favoriteIds, history);
  // The level only matters for drills that have one sequence per level (factory drills).
  const showLevels = ids.some((id) => lib.drills[id] && isMultiLevel(lib.drills[id]));
  const total = totals(history, settings.statsSince);
  const week = totals(history, weekStart());
  const days = streak(history);

  return (
    <main>
      <SessionSettings showLevels={showLevels} />
      <FolderChips />
      <DrillList />
      <footer className="footer">
        <span>
          {t('footerStats', {
            balls: total.balls.toLocaleString(),
            drills: total.drills.toLocaleString(),
            time: formatTrainingTime(t, total.seconds),
          })}
        </span>
        {(settings.weeklyGoal > 0 || days > 1) && (
          <button className="link-btn inline" onClick={() => openScreen('history')}>
            {settings.weeklyGoal > 0 &&
              t('goalProgress', {
                done: week.balls.toLocaleString(),
                goal: settings.weeklyGoal.toLocaleString(),
              })}
            {settings.weeklyGoal > 0 && days > 1 && ' · '}
            {days > 1 && t('streakDays', { n: days })}
          </button>
        )}
      </footer>
      {settings.showDebugLog && (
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
    const timer = setTimeout(() => setVisible(null), toast.action ? 5000 : 2600);
    return () => clearTimeout(timer);
  }, [toast]);
  if (!toast || visible !== toast.id) return null;
  return (
    <div className="toast" role="status">
      <span>{toast.text}</span>
      {toast.action && (
        <button
          className="toast-action"
          onClick={() => {
            toast.action!.run();
            setVisible(null);
          }}
        >
          {toast.action.label}
        </button>
      )}
    </div>
  );
}
