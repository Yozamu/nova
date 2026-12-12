import type { ReactNode } from 'react';
import { updateSettings, useApp } from '../../app/store';
import { setIntensityOpen } from '../../app/nav';
import { PAUSE_MAX, RAMP_PCT_MAX, SPIN_PCT_MAX, SPIN_PCT_MIN, type QuickSlider } from '../../domain/settings';
import { useT, type MessageKey, type Translate } from '../../i18n';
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
      nudge={inline}
      label={t('passesLabel')}
      value={s.reps}
      min={1}
      max={50}
      step={1}
      // On the home card the ▼ / ▲ buttons leave room for a short "×10".
      format={(v) => (inline ? `×${v}` : t('passesCount', { n: v }))}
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

/** Icon and names of each setting that can be pinned on the home card. */
export const QUICK_SLIDER_INFO: Record<
  QuickSlider,
  { icon: () => ReactNode; short: MessageKey; long: MessageKey }
> = {
  pause: { icon: PauseIcon, short: 'pause', long: 'pauseLabel' },
  speed: { icon: GaugeIcon, short: 'speed', long: 'intensitySpeed' },
  bpm: { icon: PulseIcon, short: 'cadence', long: 'intensityBpm' },
  spin: { icon: SpinIcon, short: 'spin', long: 'intensitySpin' },
  ramp: { icon: TrendIcon, short: 'rampLabel', long: 'rampLabel' },
};

/** One session setting as a slider: in the full panel, or inline on the home card. */
export function SessionSlider({ kind, inline }: { kind: QuickSlider; inline?: boolean }) {
  const t = useT();
  const s = useApp((st) => st.settings);
  const common = { inline, label: t(QUICK_SLIDER_INFO[kind].long) };
  const pct = {
    centered: true,
    format: fmtPct,
    minLabel: '−30 %',
    maxLabel: '+30 %',
    min: -30,
    max: 30,
    step: 5,
  };
  switch (kind) {
    case 'pause':
      return (
        <Slider
          {...common}
          value={s.pauseSeconds}
          min={0}
          max={PAUSE_MAX}
          step={0.5}
          format={(v) => t('secondsShort', { n: v })}
          help={inline ? undefined : t('pauseHelp')}
          onChange={(pauseSeconds) => updateSettings({ pauseSeconds })}
        />
      );
    case 'speed':
      return (
        <Slider
          {...common}
          {...pct}
          label={inline ? common.label : t('speed')}
          value={s.speedPct}
          onChange={(speedPct) => updateSettings({ speedPct })}
        />
      );
    case 'bpm':
      return (
        <Slider
          {...common}
          {...pct}
          label={inline ? common.label : t('cadence')}
          value={s.bpmPct}
          onChange={(bpmPct) => updateSettings({ bpmPct })}
        />
      );
    case 'spin':
      return (
        <Slider
          {...common}
          label={inline ? common.label : t('spin')}
          value={s.spinPct}
          min={SPIN_PCT_MIN}
          max={SPIN_PCT_MAX}
          step={10}
          centered
          format={fmtPct}
          minLabel={`−${-SPIN_PCT_MIN} %`}
          maxLabel={`+${SPIN_PCT_MAX} %`}
          onChange={(spinPct) => updateSettings({ spinPct })}
        />
      );
    case 'ramp':
      return (
        <Slider
          {...common}
          value={s.rampPct}
          min={0}
          max={RAMP_PCT_MAX}
          step={1}
          format={(n) => (n ? `+${n} %` : t('rampOff'))}
          minLabel={t('rampOff')}
          maxLabel={`+${RAMP_PCT_MAX} %`}
          onChange={(rampPct) => updateSettings({ rampPct })}
        />
      );
  }
}

/**
 * Settings of the next drill: the mode and its amount (passes or duration) stay at hand, with the
 * sliders pinned in the settings; the rest is summed up in one line that opens the full panel.
 */
export function SessionSettings({ showLevels }: { showLevels: boolean }) {
  const t = useT();
  const s = useApp((st) => st.settings);
  const pinned = new Set(s.quickSliders);
  // Each setting as an icon and its value; the full names stay for screen readers.
  // A setting pinned as a slider is not repeated here.
  const parts: { key: string; icon: ReactNode; text: string; label: string }[] = [
    ...(!pinned.has('pause')
      ? [
          {
            key: 'pause',
            icon: <PauseIcon />,
            text: t('secondsShort', { n: s.pauseSeconds }),
            label: t('pauseLabel'),
          },
        ]
      : []),
    ...(showLevels ? [{ key: 'level', icon: <LevelIcon />, text: String(s.level), label: t('level') }] : []),
    ...(s.speedPct && !pinned.has('speed')
      ? [{ key: 'speed', icon: <GaugeIcon />, text: fmtPct(s.speedPct), label: t('intensitySpeed') }]
      : []),
    ...(s.bpmPct && !pinned.has('bpm')
      ? [{ key: 'bpm', icon: <PulseIcon />, text: fmtPct(s.bpmPct), label: t('intensityBpm') }]
      : []),
    ...(s.spinPct && !pinned.has('spin')
      ? [{ key: 'spin', icon: <SpinIcon />, text: fmtPct(s.spinPct), label: t('intensitySpin') }]
      : []),
    ...(s.rampPct && !pinned.has('ramp')
      ? [{ key: 'ramp', icon: <TrendIcon />, text: t('rampValue', { n: s.rampPct }), label: t('rampLabel') }]
      : []),
  ];
  return (
    <section className="card session">
      <div className="session-grid">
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
        <AmountSlider inline />
        {s.quickSliders.map((kind) => {
          const { icon: Icon, short } = QUICK_SLIDER_INFO[kind];
          return (
            <div key={kind} className="session-quick">
              <span className="session-quick-name" aria-hidden>
                <Icon />
                {t(short)}
              </span>
              <SessionSlider kind={kind} inline />
            </div>
          );
        })}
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
