import type { ReactNode } from 'react';
import { updateSettings, useApp } from '../../app/store';
import { setIntensityOpen } from '../../app/nav';
import { useT, type Translate } from '../../i18n';
import { Slider } from '../../ui/Slider';
import {
  ClockIcon,
  GaugeIcon,
  LevelIcon,
  PauseIcon,
  PulseIcon,
  RepeatIcon,
  SpinIcon,
  TrendIcon,
  TuneIcon,
} from '../../ui/icons';

export const fmtPct = (v: number) => (v > 0 ? `+${v}%` : `${v}%`);

/** "45 s", "2 min", "2 min 30". */
export function fmtDuration(t: Translate, seconds: number): string {
  const s = Math.round(seconds);
  if (s < 60) return t('secondsShort', { n: s });
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m} min ${String(r).padStart(2, '0')}` : t('minutesShort', { n: m });
}

/** The passes / duration slider, shared by the home card and the settings panel. */
export function AmountSlider({ inline }: { inline?: boolean }) {
  const t = useT();
  const s = useApp((st) => st.settings);
  return s.mode === 'reps' ? (
    <Slider
      inline={inline}
      label={t('passesLabel')}
      value={s.reps}
      min={1}
      max={50}
      step={1}
      format={(v) => t('passesCount', { n: v })}
      minLabel="1"
      maxLabel="50"
      help={inline ? undefined : t('passesHelp')}
      onChange={(reps) => updateSettings({ reps })}
    />
  ) : (
    <Slider
      inline={inline}
      label={t('modeTime')}
      value={s.timeSeconds}
      min={20}
      max={300}
      step={10}
      format={(v) => fmtDuration(t, v)}
      minLabel="20 s"
      maxLabel="5 min"
      help={inline ? undefined : t('timeHelp')}
      onChange={(timeSeconds) => updateSettings({ timeSeconds })}
    />
  );
}

/**
 * Settings of the next drill: the mode and its amount (passes or duration) stay at hand,
 * the rest is summed up in one line that opens the full panel.
 */
export function SessionSettings({ showLevels }: { showLevels: boolean }) {
  const t = useT();
  const s = useApp((st) => st.settings);
  // Each setting as an icon and its value; the full names stay for screen readers.
  const parts: { key: string; icon: ReactNode; text: string; label: string }[] = [
    {
      key: 'pause',
      icon: <PauseIcon />,
      text: t('secondsShort', { n: s.pauseSeconds }),
      label: t('pauseLabel'),
    },
    ...(showLevels ? [{ key: 'level', icon: <LevelIcon />, text: String(s.level), label: t('level') }] : []),
    ...(s.speedPct
      ? [{ key: 'speed', icon: <GaugeIcon />, text: fmtPct(s.speedPct), label: t('intensitySpeed') }]
      : []),
    ...(s.bpmPct
      ? [{ key: 'bpm', icon: <PulseIcon />, text: fmtPct(s.bpmPct), label: t('intensityBpm') }]
      : []),
    ...(s.spinPct
      ? [{ key: 'spin', icon: <SpinIcon />, text: fmtPct(s.spinPct), label: t('intensitySpin') }]
      : []),
    ...(s.rampPct
      ? [{ key: 'ramp', icon: <TrendIcon />, text: t('rampValue', { n: s.rampPct }), label: t('rampLabel') }]
      : []),
  ];
  return (
    <section className="card session">
      <div className="session-top">
        <div className="seg mode-inline" role="tablist" aria-label={t('modeLabel')}>
          <button
            className={s.mode === 'reps' ? 'active' : ''}
            aria-label={t('modeReps')}
            title={t('modeReps')}
            onClick={() => updateSettings({ mode: 'reps' })}
          >
            <RepeatIcon />
          </button>
          <button
            className={s.mode === 'time' ? 'active' : ''}
            aria-label={t('modeTime')}
            title={t('modeTime')}
            onClick={() => updateSettings({ mode: 'time' })}
          >
            <ClockIcon />
          </button>
        </div>
        <div className="session-amount">
          <AmountSlider inline />
        </div>
      </div>
      <button className="session-summary" onClick={() => setIntensityOpen(true)}>
        <span className="session-parts">
          {parts.map((p) => (
            <span key={p.key} className="session-part" aria-label={`${p.label} ${p.text}`}>
              {p.icon}
              {p.text}
            </span>
          ))}
        </span>
        <span className="session-edit" aria-label={t('sessionSettings')}>
          <TuneIcon />
        </span>
      </button>
    </section>
  );
}
