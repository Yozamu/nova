import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { commitLib, setPendingImport, toast, updateSettings, useApp } from '../../app/store';
import { cleanName, createDrill, saveDrill } from '../../domain/library';
import { decodeShareLink } from '../../domain/share';
import { useT } from '../../i18n';
import { canScanQr, scanQr } from '../../platform';
import { QrIcon } from '../../ui/icons';

const useImportUi = create<{ open: boolean }>(() => ({ open: false }));
export const openImportDialog = () => useImportUi.setState({ open: true });

/**
 * Two steps: get a drill (pasted link, QR code, or a link opened in the browser), then pick the
 * folder to put it in.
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

  const read = async (value: string) => {
    const drill = await decodeShareLink(value);
    if (!drill) return setError(t('invalidLink'));
    setError(null);
    setPendingImport(drill);
  };

  const doImport = () => {
    if (!pending) return;
    const lib = useApp.getState().lib;
    const folder = lib.folders.find((f) => f.id === folderId);
    if (!folder) return;
    const name = cleanName(pending.name) ?? 'Drill';
    // Shared drills keep all their levels.
    const created = createDrill(lib, folder.id, name, pending.levels[0], pending.shuffle);
    commitLib(saveDrill(created.lib, { ...created.lib.drills[created.id]!, levels: pending.levels }));
    updateSettings({ activeFolderId: folder.id });
    toast(t('imported', { name }));
    close();
  };

  if (!open && !pending) return null;
  return (
    <div className="overlay" onClick={close}>
      <div className="modal" role="dialog" aria-modal onClick={(e) => e.stopPropagation()}>
        <h2>{t('importTitle')}</h2>
        {!pending ? (
          <>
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
          </>
        ) : (
          <>
            <p>
              <strong>{pending.name}</strong>
            </p>
            <label className="muted small">{t('importInto')}</label>
            <select value={folderId} onChange={(e) => setFolderId(e.target.value)}>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={close}>
                {t('cancel')}
              </button>
              <button className="btn btn-primary" onClick={doImport}>
                {t('import')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
