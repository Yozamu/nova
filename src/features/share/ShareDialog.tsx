import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { toast, useApp } from '../../app/store';
import { useBack } from '../../app/back';
import { isModifiedFactory } from '../../domain/library';
import { displayName } from '../../domain/names';
import { encodeShare, type SharedDrill, type SharedProgramItem, type SharePayload } from '../../domain/share';
import type { Drill } from '../../domain/types';
import { useT } from '../../i18n';
import { canShare, copyText, shareText } from '../../platform';
import { closeShare, useShare, type ShareTarget } from './shareState';

const toShared = (d: Drill): SharedDrill => ({ name: d.name, shuffle: d.shuffle, levels: d.levels });

/** Builds what the link carries for a drill, a folder or a program. */
function buildPayload(target: ShareTarget): { payload: SharePayload; title: string } | null {
  const { lib, programs, settings } = useApp.getState();
  if (target.kind === 'drill') {
    const d = lib.drills[target.id];
    return d
      ? { payload: { kind: 'drill', drill: toShared(d) }, title: displayName(d, settings.language) }
      : null;
  }
  if (target.kind === 'folder') {
    const f = lib.folders.find((x) => x.id === target.id);
    const drills = f?.drillIds.map((id) => lib.drills[id]).filter((d): d is Drill => !!d) ?? [];
    return f && drills.length
      ? { payload: { kind: 'folder', name: f.name, drills: drills.map(toShared) }, title: f.name }
      : null;
  }
  const p = programs.find((x) => x.id === target.id);
  if (!p) return null;
  const items = p.items.flatMap((it): SharedProgramItem[] => {
    const d = lib.drills[it.drillId];
    if (!d) return [];
    const { level, mode, reps, timeSeconds, pauseSeconds, restSeconds } = it;
    const base = { level, mode, reps, timeSeconds, pauseSeconds, restSeconds };
    // Unchanged factory drills travel as a reference; the others travel whole.
    return d.builtIn && !isModifiedFactory(d)
      ? [{ ...base, factoryId: d.id }]
      : [{ ...base, drill: toShared(d) }];
  });
  return { payload: { kind: 'program', name: p.name, items }, title: p.name };
}

/** Link + QR code. The link holds the whole content: nothing is uploaded. */
export function ShareDialog() {
  const t = useT();
  const target = useShare((s) => s.target);
  const [state, setState] = useState<{ link: string; qr: string | null; title: string } | null>(null);
  useBack(!!target, closeShare);

  useEffect(() => {
    setState(null);
    if (!target) return;
    const built = buildPayload(target);
    if (!built) return;
    let cancelled = false;
    void (async () => {
      const link = await encodeShare(built.payload);
      let qr: string | null;
      try {
        qr = await QRCode.toDataURL(link, { errorCorrectionLevel: 'L', margin: 1, width: 480 });
      } catch {
        qr = null; // too long for a QR code: the link still works
      }
      if (!cancelled) setState({ link, qr, title: built.title });
    })();
    return () => {
      cancelled = true;
    };
  }, [target]);

  if (!target) return null;
  const helpKey =
    target.kind === 'drill' ? 'shareHelp' : target.kind === 'folder' ? 'shareFolderHelp' : 'shareProgramHelp';
  return (
    <div className="overlay" onClick={closeShare}>
      <div className="modal" role="dialog" aria-modal onClick={(e) => e.stopPropagation()}>
        <h2>{t('shareTitle', { name: state?.title ?? '…' })}</h2>
        <div className="qr">
          {state?.qr ? (
            <img src={state.qr} alt="QR code" />
          ) : state ? (
            <p className="muted small">{t('tooLongForQr')}</p>
          ) : (
            <div style={{ height: 240 }} />
          )}
        </div>
        <p className="muted small">{t(helpKey)}</p>
        <div className="modal-actions">
          <button
            className="btn btn-ghost"
            disabled={!state}
            onClick={async () => toast((await copyText(state!.link)) ? t('linkCopied') : t('copyFailed'))}
          >
            {t('copyLink')}
          </button>
          {canShare() && (
            <button
              className="btn btn-primary"
              disabled={!state}
              onClick={() => void shareText(state!.title, `Nova : ${state!.title}`, state!.link)}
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
