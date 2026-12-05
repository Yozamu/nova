import { updateSettings, useApp } from '../app/store';
import { useBack } from '../app/back';
import { useT } from '../i18n';

/** Three tips shown once at first launch (and again from the menu). */
export function Tips() {
  const t = useT();
  const show = useApp((s) => !s.settings.seenTips);
  const done = () => updateSettings({ seenTips: true });
  useBack(show, done);
  if (!show) return null;
  const tips = [t('tip1'), t('tip2'), t('tip3')];
  return (
    <div className="overlay" onClick={done}>
      <div
        className="modal tips"
        role="dialog"
        aria-modal
        aria-labelledby="tips-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="tips-title">{t('welcome')}</h2>
        {tips.map((tip, i) => (
          <div key={i} className="tip">
            <span className="tip-num">{i + 1}</span>
            <span>{tip}</span>
          </div>
        ))}
        <div className="modal-actions">
          <button className="btn btn-primary" onClick={done}>
            {t('letsGo')}
          </button>
        </div>
      </div>
    </div>
  );
}
