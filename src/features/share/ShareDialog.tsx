import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { toast, useApp } from '../../app/store';
import { encodeShareLink } from '../../domain/share';
import { useT } from '../../i18n';
import { canShare, copyText, shareText } from '../../platform';
import { closeShare, useShare } from './shareState';

/** Link + QR code of a drill. The link holds the whole drill: nothing is uploaded. */
export function ShareDialog() {
  const t = useT();
  const drillId = useShare((s) => s.drillId);
  const drill = useApp((s) => (drillId ? s.lib.drills[drillId] : undefined));
  const [link, setLink] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    setLink(null);
    setQr(null);
    if (!drill) return;
    let cancelled = false;
    void (async () => {
      const url = await encodeShareLink({ name: drill.name, shuffle: drill.shuffle, levels: drill.levels });
      const img = await QRCode.toDataURL(url, { errorCorrectionLevel: 'L', margin: 1, width: 480 });
      if (!cancelled) {
        setLink(url);
        setQr(img);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [drill]);

  if (!drill) return null;
  return (
    <div className="overlay" onClick={closeShare}>
      <div className="modal" role="dialog" aria-modal onClick={(e) => e.stopPropagation()}>
        <h2>{t('shareTitle', { name: drill.name })}</h2>
        <div className="qr">{qr ? <img src={qr} alt="QR code" /> : <div style={{ height: 240 }} />}</div>
        <p className="muted small">{t('shareHelp')}</p>
        <div className="modal-actions">
          <button
            className="btn btn-ghost"
            disabled={!link}
            onClick={async () => toast((await copyText(link!)) ? t('linkCopied') : t('copyFailed'))}
          >
            {t('copyLink')}
          </button>
          {canShare() && (
            <button
              className="btn btn-primary"
              disabled={!link}
              onClick={() => void shareText(drill.name, `Nova : ${drill.name}`, link!)}
            >
              {t('sendLink')}
            </button>
          )}
        </div>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={closeShare}>
            {t('close')}
          </button>
        </div>
      </div>
    </div>
  );
}
