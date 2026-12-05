import { useRegisterSW } from 'virtual:pwa-register/react';
import { useApp } from '../app/store';
import { useT } from '../i18n';

/** Offers to load a new version of the web app; never reloads during a drill. */
export function UpdateBanner() {
  const t = useT();
  const idle = useApp((s) => s.run.phase === 'idle');
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true });
  if (!needRefresh || !idle) return null;
  return (
    <div className="toast row" role="status" style={{ gap: 12 }}>
      <span>{t('updateAvailable')}</span>
      <button
        className="btn btn-primary"
        style={{ minHeight: 32, padding: '6px 12px' }}
        onClick={() => void updateServiceWorker(true)}
      >
        {t('reload')}
      </button>
      <button aria-label={t('close')} onClick={() => setNeedRefresh(false)}>
        ✕
      </button>
    </div>
  );
}
