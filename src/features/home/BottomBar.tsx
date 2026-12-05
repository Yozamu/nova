import { bluetoothAvailable, canReconnect, connect, disconnect, playDrill, useApp } from '../../app/store';
import { displayName } from '../../domain/names';
import { useT } from '../../i18n';
import { BluetoothIcon, PlayIcon, PowerIcon } from '../../ui/icons';

/**
 * Always at the bottom, under the thumb: robot status and the main action
 * (connect, reconnect, or play the last drill again).
 */
export function BottomBar() {
  const t = useT();
  const connection = useApp((s) => s.connection);
  const settings = useApp((s) => s.settings);
  const demo = useApp((s) => s.demo);
  const last = useApp((s) =>
    s.settings.lastPlayedDrillId ? s.lib.drills[s.settings.lastPlayedDrillId] : undefined,
  );
  const status = connection.status;
  const busy = status === 'connecting' || status === 'authenticating';
  const known = canReconnect() && !!settings.lastDeviceId && !demo;
  const statusText = {
    disconnected: t('statusDisconnected'),
    connecting: t('statusConnecting'),
    authenticating: t('statusAuthenticating'),
    ready: t('statusReady'),
  }[status];

  let action;
  if (status === 'ready') {
    action = last ? (
      <button className="btn btn-primary bar-main" onClick={() => playDrill(last.id)}>
        <PlayIcon />
        <span className="ellipsis">{displayName(last, settings.language)}</span>
      </button>
    ) : (
      <span className="muted small bar-hint">{t('tapDrillToPlay')}</span>
    );
  } else if (known) {
    action = (
      <button
        className="btn btn-primary bar-main"
        disabled={busy}
        onClick={() => void connect({ deviceId: settings.lastDeviceId! })}
      >
        <span className="ellipsis">
          {busy ? statusText : t('reconnect', { name: settings.lastDeviceName ?? 'Nova' })}
        </span>
      </button>
    );
  } else {
    action = (
      <button
        className="btn btn-primary bar-main"
        disabled={busy || !bluetoothAvailable()}
        onClick={() => void connect()}
      >
        {busy ? statusText : t('connect')}
      </button>
    );
  }

  return (
    <div className="bottom-bar">
      {connection.error && <div className="bar-error">{t('connectFailed', { error: connection.error })}</div>}
      {!bluetoothAvailable() && <div className="bar-error">{t('bluetoothUnsupported')}</div>}
      <div className="bar-row">
        <div className={`bar-status ${status}`} aria-live="polite">
          <span className="dot" />
          <span className="bar-status-text">
            <span className="ellipsis">{statusText}</span>
            {(demo || (status === 'ready' && connection.deviceName)) && (
              <span className="ellipsis sub">{demo ? t('demoBadge') : connection.deviceName}</span>
            )}
          </span>
        </div>
        {action}
        {status === 'ready' && (
          <button className="icon-btn" aria-label={t('disconnect')} onClick={() => void disconnect()}>
            <PowerIcon />
          </button>
        )}
        {status !== 'ready' && known && !busy && (
          <button
            className="icon-btn"
            aria-label={t('connectOther')}
            title={t('connectOther')}
            onClick={() => void connect()}
          >
            <BluetoothIcon />
          </button>
        )}
      </div>
    </div>
  );
}
