import { updateSettings, useApp } from '../../app/store';
import { setIntensityOpen } from '../../app/nav';
import { PAUSE_MAX } from '../../domain/settings';
import type { Level } from '../../domain/types';
import { useT } from '../../i18n';
import { Stepper } from '../../ui/Stepper';

export const fmtPct = (v: number) => (v > 0 ? `+${v}%` : `${v}%`);

/** Settings of the next drill, compact: level, intensity, reps or time, pause. */
export function SessionSettings({ showLevels }: { showLevels: boolean }) {
  const t = useT();
  const s = useApp((st) => st.settings);
  const intensity = s.speedPct !== 0 || s.bpmPct !== 0;
  return (
    <section className="card session">
      <div className="session-row">
        {showLevels ? (
          <div className="seg levels" role="radiogroup" aria-label={t('level')}>
            <span className="seg-label">{t('level')}</span>
            {([1, 2, 3] as Level[]).map((l) => (
              <button
                key={l}
                role="radio"
                aria-checked={s.level === l}
                className={s.level === l ? 'active' : ''}
                onClick={() => updateSettings({ level: l })}
              >
                {l}
              </button>
            ))}
          </div>
        ) : (
          <span className="muted small">{t('singleLevelHint')}</span>
        )}
        <button className={`chip${intensity ? ' on' : ''}`} onClick={() => setIntensityOpen(true)}>
          {t('intensity')}
          {intensity && ` ${fmtPct(s.speedPct)} / ${fmtPct(s.bpmPct)}`}
        </button>
      </div>
      <div className="controls-row">
        <div className="seg mode" role="tablist">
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
        {s.mode === 'reps' ? (
          <Stepper
            compact
            label={t('count')}
            value={s.reps}
            step={1}
            min={1}
            max={999}
            onChange={(reps) => updateSettings({ reps })}
          />
        ) : (
          <Stepper
            compact
            label={t('timeSeconds')}
            value={s.timeSeconds}
            step={10}
            min={10}
            max={3600}
            onChange={(timeSeconds) => updateSettings({ timeSeconds })}
          />
        )}
        <Stepper
          compact
          label={t('pauseSeconds')}
          value={s.pauseSeconds}
          step={0.5}
          min={0}
          max={PAUSE_MAX}
          onChange={(pauseSeconds) => updateSettings({ pauseSeconds })}
        />
      </div>
    </section>
  );
}
