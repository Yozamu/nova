import { updateSettings, useApp } from '../../app/store';
import { setIntensityOpen, useNav } from '../../app/nav';
import { useBack } from '../../app/back';
import { PAUSE_MAX, RAMP_PCT_MAX, SPIN_PCT_MAX, SPIN_PCT_MIN } from '../../domain/settings';
import type { Level } from '../../domain/types';
import { useT } from '../../i18n';
import { Slider } from '../../ui/Slider';
import { AmountSlider, fmtPct } from './SessionSettings';

/** Panel with every setting of the next drill, each with a one-line explanation. */
export function IntensitySheet({ showLevels }: { showLevels: boolean }) {
  const t = useT();
  const open = useNav((n) => n.intensityOpen);
  const s = useApp((st) => st.settings);
  useBack(open, () => setIntensityOpen(false));
  if (!open) return null;
  return (
    <div className="overlay sheet-overlay" onClick={() => setIntensityOpen(false)}>
      <div
        className="sheet session-sheet"
        role="dialog"
        aria-modal
        aria-label={t('sessionSettings')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-title">{t('sessionSettings')}</div>
        <div className="sheet-body">
          <div className="seg big" role="tablist">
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

          <AmountSlider />

          <Slider
            label={t('pauseLabel')}
            value={s.pauseSeconds}
            min={0}
            max={PAUSE_MAX}
            step={0.5}
            format={(v) => t('secondsShort', { n: v })}
            help={t('pauseHelp')}
            onChange={(pauseSeconds) => updateSettings({ pauseSeconds })}
          />

          {showLevels && (
            <div className="setting-row">
              <span className="slider-label">{t('level')}</span>
              <div className="seg">
                {([1, 2, 3] as Level[]).map((l) => (
                  <button
                    key={l}
                    className={s.level === l ? 'active' : ''}
                    onClick={() => updateSettings({ level: l })}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          )}
          {showLevels && <div className="slider-help">{t('levelHelp')}</div>}

          <div className="sheet-section">{t('intensity')}</div>
          <div className="slider-pair">
            <Slider
              label={t('speed')}
              value={s.speedPct}
              min={-30}
              max={30}
              step={5}
              centered
              format={fmtPct}
              minLabel="−30 %"
              maxLabel="+30 %"
              onChange={(speedPct) => updateSettings({ speedPct })}
            />
            <Slider
              label={t('cadence')}
              value={s.bpmPct}
              min={-30}
              max={30}
              step={5}
              centered
              format={fmtPct}
              minLabel="−30 %"
              maxLabel="+30 %"
              onChange={(bpmPct) => updateSettings({ bpmPct })}
            />
            <Slider
              label={t('spin')}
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
            <Slider
              label={t('rampLabel')}
              value={s.rampPct}
              min={0}
              max={RAMP_PCT_MAX}
              step={1}
              format={(n) => (n ? `+${n} %` : t('rampOff'))}
              minLabel={t('rampOff')}
              maxLabel={`+${RAMP_PCT_MAX} %`}
              onChange={(rampPct) => updateSettings({ rampPct })}
            />
          </div>
          <div className="slider-help">{t('intensityHelp')}</div>
          {s.rampPct > 0 && <div className="slider-help">{t('rampHelp')}</div>}

          <div className="modal-actions">
            {(s.speedPct !== 0 || s.bpmPct !== 0 || s.spinPct !== 0 || s.rampPct !== 0) && (
              <button
                className="btn btn-ghost"
                onClick={() => updateSettings({ speedPct: 0, bpmPct: 0, spinPct: 0, rampPct: 0 })}
              >
                {t('resetIntensity')}
              </button>
            )}
            <button className="btn btn-primary" onClick={() => setIntensityOpen(false)}>
              {t('ok')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
