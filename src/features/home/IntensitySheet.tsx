import { updateSettings, useApp } from '../../app/store';
import { setIntensityOpen, useNav } from '../../app/nav';
import { useBack } from '../../app/back';
import { PAUSE_MAX } from '../../domain/settings';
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

          <Slider
            label={t('intensitySpeed')}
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
            label={t('intensityBpm')}
            value={s.bpmPct}
            min={-30}
            max={30}
            step={5}
            centered
            format={fmtPct}
            minLabel="−30 %"
            maxLabel="+30 %"
            help={t('intensityHelp')}
            onChange={(bpmPct) => updateSettings({ bpmPct })}
          />

          <div className="modal-actions">
            {(s.speedPct !== 0 || s.bpmPct !== 0) && (
              <button className="btn btn-ghost" onClick={() => updateSettings({ speedPct: 0, bpmPct: 0 })}>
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
