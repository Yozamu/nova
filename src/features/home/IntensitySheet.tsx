import { updateSettings, useApp } from '../../app/store';
import { setIntensityOpen, useNav } from '../../app/nav';
import { useBack } from '../../app/back';
import { useT } from '../../i18n';
import { Stepper } from '../../ui/Stepper';

/** Speed and rhythm of the session in %, applied from the next pass without changing the drills. */
export function IntensitySheet() {
  const t = useT();
  const open = useNav((n) => n.intensityOpen);
  const s = useApp((st) => st.settings);
  useBack(open, () => setIntensityOpen(false));
  if (!open) return null;
  return (
    <div className="overlay sheet-overlay" onClick={() => setIntensityOpen(false)}>
      <div className="sheet" role="dialog" aria-modal onClick={(e) => e.stopPropagation()}>
        <div className="sheet-title">{t('intensity')}</div>
        <div className="sheet-body">
          <p className="muted small">{t('intensityHelp')}</p>
          <div className="controls-row">
            <Stepper
              label={t('speed')}
              value={s.speedPct}
              step={5}
              min={-30}
              max={30}
              suffix="%"
              onChange={(speedPct) => updateSettings({ speedPct })}
            />
            <Stepper
              label={t('bpm')}
              value={s.bpmPct}
              step={5}
              min={-30}
              max={30}
              suffix="%"
              onChange={(bpmPct) => updateSettings({ bpmPct })}
            />
          </div>
          <div className="modal-actions">
            <button className="btn btn-ghost" onClick={() => updateSettings({ speedPct: 0, bpmPct: 0 })}>
              {t('reset')}
            </button>
            <button className="btn btn-primary" onClick={() => setIntensityOpen(false)}>
              {t('ok')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
