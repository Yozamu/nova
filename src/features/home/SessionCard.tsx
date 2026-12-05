import {
  bluetoothAvailable,
  canReconnect,
  connect,
  disconnect,
  updateSettings,
  useApp,
} from '../../app/store';
import { useT } from '../../i18n';
import { Stepper } from '../../ui/Stepper';
import type { Level } from '../../domain/types';
import { PAUSE_MAX } from '../../domain/settings';

/** Connection button and the settings of the next drill (level, reps or time, pause). */
export function SessionCard({ showLevels }: { showLevels: boolean }) {
  const t = useT();
  const connection = useApp((s) => s.connection);
  const settings = useApp((s) => s.settings);
  const demo = useApp((s) => s.demo);
  const status = connection.status;
  const busy = status === 'connecting' || status === 'authenticating';

  const statusText = {
    disconnected: t('statusDisconnected'),
    connecting: t('statusConnecting'),
    authenticating: t('statusAuthenticating'),
    ready: t('statusReady'),
  }[status];

  const known = canReconnect() && settings.lastDeviceId && !demo;

  return (
    <section className="card">
      <div className={`conn-status${status === 'ready' ? ' ready' : busy ? ' busy' : ''}`}>
        {statusText}
        {status === 'ready' && connection.deviceName ? ` · ${connection.deviceName}` : ''}
        {demo && (
          <span className="badge" style={{ marginLeft: 8 }}>
            {t('demoBadge')}
          </span>
        )}
      </div>

      {status === 'ready' ? (
        <button className="btn btn-connect connected" onClick={() => void disconnect()}>
          {t('disconnect')}
        </button>
      ) : known ? (
        <>
          <button
            className="btn btn-primary btn-connect"
            disabled={busy}
            onClick={() => void connect({ deviceId: settings.lastDeviceId! })}
          >
            {busy ? statusText : t('reconnect', { name: settings.lastDeviceName ?? 'Nova' })}
          </button>
          <button className="link-btn" disabled={busy} onClick={() => void connect()}>
            {t('connectOther')}
          </button>
        </>
      ) : (
        <button
          className="btn btn-primary btn-connect"
          disabled={busy || !bluetoothAvailable()}
          onClick={() => void connect()}
        >
          {busy ? statusText : t('connect')}
        </button>
      )}
      {!bluetoothAvailable() && <div className="conn-error">{t('bluetoothUnsupported')}</div>}
      {connection.error && (
        <div className="conn-error">{t('connectFailed', { error: connection.error })}</div>
      )}

      {showLevels && (
        <div className="level-select" role="radiogroup" aria-label={t('level')}>
          {([1, 2, 3] as Level[]).map((l) => (
            <button
              key={l}
              role="radio"
              aria-checked={settings.level === l}
              className={`lvl-dot${settings.level === l ? ' active' : ''}`}
              onClick={() => updateSettings({ level: l })}
            >
              {l}
            </button>
          ))}
        </div>
      )}

      <div className="mode-switch" role="tablist">
        <button
          className={settings.mode === 'reps' ? 'active' : ''}
          onClick={() => updateSettings({ mode: 'reps' })}
        >
          {t('modeReps')}
        </button>
        <button
          className={settings.mode === 'time' ? 'active' : ''}
          onClick={() => updateSettings({ mode: 'time' })}
        >
          {t('modeTime')}
        </button>
      </div>

      <div className="controls-row">
        {settings.mode === 'reps' ? (
          <Stepper
            label={t('count')}
            value={settings.reps}
            step={1}
            min={1}
            max={999}
            onChange={(reps) => updateSettings({ reps })}
          />
        ) : (
          <Stepper
            label={t('timeSeconds')}
            value={settings.timeSeconds}
            step={10}
            min={10}
            max={3600}
            onChange={(timeSeconds) => updateSettings({ timeSeconds })}
          />
        )}
        <Stepper
          label={t('pauseSeconds')}
          value={settings.pauseSeconds}
          step={0.1}
          min={0}
          max={PAUSE_MAX}
          onChange={(pauseSeconds) => updateSettings({ pauseSeconds })}
        />
      </div>
    </section>
  );
}
