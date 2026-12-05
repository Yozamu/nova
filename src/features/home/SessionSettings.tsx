import { updateSettings, useApp } from '../../app/store';
import { setIntensityOpen } from '../../app/nav';
import { useT, type Translate } from '../../i18n';

export const fmtPct = (v: number) => (v > 0 ? `+${v}%` : `${v}%`);

/** "45 s", "2 min", "2 min 30". */
export function fmtDuration(t: Translate, seconds: number): string {
  const s = Math.round(seconds);
  if (s < 60) return t('secondsShort', { n: s });
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m} min ${String(r).padStart(2, '0')}` : t('minutesShort', { n: m });
}

/**
 * Settings of the next drill, summed up in one line; the mode switch stays at hand,
 * the rest opens in a panel (sliders + explanations).
 */
export function SessionSettings({ showLevels }: { showLevels: boolean }) {
  const t = useT();
  const s = useApp((st) => st.settings);
  const parts = [
    s.mode === 'reps' ? t('passesCount', { n: s.reps }) : fmtDuration(t, s.timeSeconds),
    t('pauseShort', { n: s.pauseSeconds }),
    ...(showLevels ? [t('levelShortN', { n: s.level })] : []),
    ...(s.speedPct || s.bpmPct
      ? [`${t('speedShort')} ${fmtPct(s.speedPct)} · ${t('bpmShort')} ${fmtPct(s.bpmPct)}`]
      : []),
  ];
  return (
    <section className="card session">
      <div className="seg mode-inline" role="tablist" aria-label={t('modeLabel')}>
        <button
          className={s.mode === 'reps' ? 'active' : ''}
          onClick={() => updateSettings({ mode: 'reps' })}
        >
          {t('modeReps')}
        </button>
        <button
          className={s.mode === 'time' ? 'active' : ''}
          onClick={() => updateSettings({ mode: 'time' })}
        >
          {t('modeTime')}
        </button>
      </div>
      <button className="session-edit-btn" onClick={() => setIntensityOpen(true)}>
        {t('modify')}
      </button>
      <button className="session-summary" onClick={() => setIntensityOpen(true)}>
        {parts.join(' · ')}
      </button>
    </section>
  );
}
