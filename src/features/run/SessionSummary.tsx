import { dismissSummary, useApp } from '../../app/store';
import { formatClock, formatTrainingTime, useT } from '../../i18n';

/** Shown when the robot disconnects, whether the user or the robot ended the session. */
export function SessionSummary() {
  const t = useT();
  const summary = useApp((s) => s.summary);
  if (!summary) return null;
  return (
    <div className="overlay" onClick={dismissSummary}>
      <div className="modal" role="dialog" aria-modal onClick={(e) => e.stopPropagation()}>
        <h2>{t('sessionSummary')}</h2>
        <p className="muted">{t('sessionDone')}</p>
        <div className="stat-tiles">
          <div className="stat-tile">
            <div className="value">{summary.drills.toLocaleString()}</div>
            <div className="label">{t('drillsCount')}</div>
          </div>
          <div className="stat-tile">
            <div className="value">{summary.balls.toLocaleString()}</div>
            <div className="label">{t('balls')}</div>
          </div>
          <div className="stat-tile">
            <div className="value">{formatTrainingTime(t, summary.activeSeconds)}</div>
            <div className="label">{t('time')}</div>
          </div>
        </div>
        <p className="muted small" style={{ textAlign: 'center' }}>
          {t('sessionDuration')} : {formatClock(summary.connectedSeconds)}
        </p>
        <div className="modal-actions">
          <button className="btn btn-primary" onClick={dismissSummary}>
            {t('close')}
          </button>
        </div>
      </div>
    </div>
  );
}
