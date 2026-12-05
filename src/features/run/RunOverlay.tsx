import { useEffect } from 'react';
import { skipCountdown, stopRun, togglePause, useApp } from '../../app/store';
import { formatClock, useT } from '../../i18n';

const CIRC = 2 * Math.PI * 90;

/** Countdown, progress ring and pause/stop buttons while a drill runs. */
export function RunOverlay() {
  const t = useT();
  const run = useApp((s) => s.run);
  const countdownTotal = useApp((s) => s.settings.countdownSeconds);
  const active = run.phase !== 'idle';

  useEffect(() => {
    if (!active) return;
    document.body.classList.add('locked');
    return () => document.body.classList.remove('locked');
  }, [active]);

  if (!active) return null;

  if (run.test) {
    return (
      <div className="overlay">
        <div className="modal run-modal">
          <div className="run-title">{t('testing')}</div>
          <p className="muted">{run.drillName}</p>
          <div className="run-controls">
            <button className="btn btn-danger" onClick={stopRun}>
              {t('stop')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  let value: string;
  let label: string;
  let fraction: number;
  if (run.phase === 'countdown') {
    value = run.countdown === 'GO' ? t('go') : String(run.countdown ?? '');
    label = run.countdown === 'GO' ? '' : t('getReady');
    fraction = run.countdown === 'GO' ? 1 : 1 - (Number(run.countdown) || 0) / Math.max(1, countdownTotal);
  } else {
    value = run.mode === 'time' ? formatClock(run.remaining) : String(run.remaining);
    label = run.phase === 'paused' ? t('paused') : t('remaining');
    fraction = run.total ? 1 - run.remaining / run.total : 0;
  }

  return (
    <div className="overlay">
      <div className="modal run-modal">
        <div className="run-title">{run.drillName}</div>
        <button
          className="ring"
          onClick={skipCountdown}
          aria-label={run.phase === 'countdown' ? t('tapToSkip') : label}
          style={{ display: 'block', background: 'none' }}
        >
          <svg viewBox="0 0 200 200">
            <circle className="track" cx="100" cy="100" r="90" />
            <circle
              className="progress"
              cx="100"
              cy="100"
              r="90"
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC * (1 - Math.min(1, Math.max(0, fraction)))}
            />
          </svg>
          <span className="ring-center">
            <span className="ring-value">{value}</span>
            <span className="ring-label">{label}</span>
            {run.phase === 'countdown' && run.countdown !== 'GO' && (
              <span className="ring-label">{t('tapToSkip')}</span>
            )}
          </span>
        </button>
        <div className="run-controls">
          {run.phase !== 'countdown' && (
            <button
              className={`btn btn-outline${run.phase === 'paused' ? ' pulse' : ''}`}
              onClick={togglePause}
            >
              {run.phase === 'paused' ? t('resume') : t('pause')}
            </button>
          )}
          <button className="btn btn-danger" onClick={stopRun}>
            {t('stop')}
          </button>
        </div>
      </div>
    </div>
  );
}
