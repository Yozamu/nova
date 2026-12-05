import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { commitLib, commitPrograms, setPendingImport, toast, updateSettings, useApp } from '../../app/store';
import { openScreen } from '../../app/nav';
import { useBack } from '../../app/back';
import { importShared } from '../../domain/importShared';
import { decodeShare } from '../../domain/share';
import { useT } from '../../i18n';
import { canScanQr, scanQr } from '../../platform';
import { QrIcon } from '../../ui/icons';
import { folderDisplayName } from '../home/folderName';

const useImportUi = create<{ open: boolean }>(() => ({ open: false }));
export const openImportDialog = () => useImportUi.setState({ open: true });

/**
 * Two steps: get the content (pasted link, QR code, or a link opened in the browser), then confirm
 * (and pick a folder for a single drill).
 */
export function ImportDialog() {
  const t = useT();
  const open = useImportUi((s) => s.open);
  const pending = useApp((s) => s.pendingImport);
  const allFolders = useApp((s) => s.lib.folders);
  const folders = allFolders.filter((f) => !f.builtIn);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [folderId, setFolderId] = useState<string>('');

  const firstFolder = folders[0]?.id ?? '';
  useEffect(() => {
    if (!folderId && firstFolder) setFolderId(firstFolder);
  }, [firstFolder, folderId]);

  const close = () => {
    useImportUi.setState({ open: false });
    setPendingImport(null);
    setText('');
    setError(null);
  };
  useBack(open || !!pending, close);

  const read = async (value: string) => {
    const payload = await decodeShare(value);
    if (!payload) return setError(t('invalidLink'));
    setError(null);
    setPendingImport(payload);
  };

  const doImport = () => {
    if (!pending) return;
    const { lib, programs } = useApp.getState();
    const res = importShared(lib, programs, pending, folderId);
    commitLib(res.lib);
    if (res.programs !== programs) commitPrograms(res.programs);
    if (res.folderId) updateSettings({ activeFolderId: res.folderId });
    if (res.programId) openScreen('programs');
    toast(t('imported', { name: res.name }));
    close();
  };

  if (!open && !pending) return null;
  let summary = '';
  if (pending?.kind === 'drill') summary = pending.drill.name;
  else if (pending?.kind === 'folder')
    summary = t('importFolderSummary', { name: pending.name, n: pending.drills.length });
  else if (pending?.kind === 'program')
    summary = t('importProgramSummary', { name: pending.name, n: pending.items.length });

  return (
    <div className="overlay" onClick={close}>
      <div className="modal" role="dialog" aria-modal onClick={(e) => e.stopPropagation()}>
        <h2>{t('importTitle')}</h2>
        {!pending ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void read(text);
            }}
          >
            <input
              type="url"
              value={text}
              placeholder={t('pasteLink')}
              onChange={(e) => setText(e.target.value)}
              autoFocus
            />
            {error && <div className="conn-error">{error}</div>}
            <div className="modal-actions">
              {canScanQr() && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={async () => {
                    try {
                      const value = await scanQr();
                      if (value) await read(value);
                    } catch (e) {
                      const msg = e instanceof Error ? e.message : String(e);
                      setError(msg === 'scanner-installing' ? t('scannerInstalling') : msg);
                    }
                  }}
                >
                  <QrIcon /> {t('scanQr')}
                </button>
              )}
              <button type="submit" className="btn btn-primary" disabled={!text.trim()}>
                {t('ok')}
              </button>
            </div>
          </form>
        ) : (
          <>
            <p>
              <strong>{summary}</strong>
            </p>
            {pending.kind === 'drill' && (
              <>
                <label className="muted small">{t('importInto')}</label>
                <select value={folderId} onChange={(e) => setFolderId(e.target.value)}>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {folderDisplayName(f, t)}
                    </option>
                  ))}
                </select>
              </>
            )}
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={close}>
                {t('cancel')}
              </button>
              <button
                className="btn btn-primary"
                onClick={doImport}
                disabled={pending.kind === 'drill' && !folderId}
              >
                {t('import')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
