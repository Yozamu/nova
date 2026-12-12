import { updateSettings, useApp } from '../../app/store';
import { setIntensityOpen, useNav } from '../../app/nav';
import { useBack } from '../../app/back';
import type { Level } from '../../domain/types';
import { useT } from '../../i18n';
import { AmountSlider, SessionSlider } from './SessionSettings';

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

          <SessionSlider kind="pause" />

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
            <SessionSlider kind="speed" />
            <SessionSlider kind="bpm" />
            <SessionSlider kind="spin" />
            <SessionSlider kind="ramp" />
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
