import type { ReactNode } from 'react';
import { commitLib, eraseAll, isNativeApp, updateSettings, useApp } from '../../app/store';
import { exportBackup, exportCsvFile, importFile } from '../../app/dataActions';
import { APP_VERSION } from '../../app/version';
import { addFolder, cleanName, deleteFolder, renameFolder } from '../../domain/library';
import { factoryDrill } from '../../domain/defaults';
import { COUNTDOWN_MAX, THEMES, type Theme } from '../../domain/settings';
import { useT, type MessageKey } from '../../i18n';
import { canSpeak } from '../../platform';
import { chooseDialog, confirmDialog, promptDialog } from '../../ui/dialogs';
import { BackIcon } from '../../ui/icons';
import { Stepper } from '../../ui/Stepper';
import { Switch } from '../../ui/Switch';
import { openImportDialog } from '../share/ImportDialog';
import { toast } from '../../app/store';

const THEME_COLORS: Record<Theme, string> = {
  standard: '#ff6b4a',
  ocean: '#0984e3',
  forest: '#00b894',
  night: '#2d3436',
};
const THEME_KEYS: Record<Theme, MessageKey> = {
  standard: 'themeStandard',
  ocean: 'themeOcean',
  forest: 'themeForest',
  night: 'themeNight',
};

function Item({
  children,
  onClick,
  danger,
}: {
  children: ReactNode;
  onClick?: () => void;
  danger?: boolean;
}) {
  return (
    <button className={`sheet-item${danger ? ' danger' : ''}`} onClick={onClick}>
      {children}
    </button>
  );
}

export function Menu({ onClose, onHistory }: { onClose(): void; onHistory(): void }) {
  const t = useT();
  const s = useApp((st) => st.settings);
  const toggle = (key: 'sound' | 'voice' | 'vibration' | 'autoReconnect' | 'showDebugLog' | 'demoMode') =>
    updateSettings({ [key]: !s[key] });
  const disconnected = useApp((st) => st.connection.status === 'disconnected');

  const manageFolders = async () => {
    const lib = useApp.getState().lib;
    const choice = await chooseDialog({
      title: t('manageFolders'),
      options: [
        ...lib.folders
          .filter((f) => !f.builtIn)
          .map((f) => ({ value: f.id, label: f.name, right: String(f.drillIds.length) })),
        { value: '__new', label: '+ ' + t('newFolder') },
      ],
    });
    if (!choice) return;
    const validate = (v: string) => (cleanName(v) ? null : t('invalidName'));
    if (choice === '__new') {
      const name = await promptDialog({ title: t('newFolder'), validate });
      if (!name) return;
      const res = addFolder(useApp.getState().lib, cleanName(name)!);
      commitLib(res.lib);
      updateSettings({ activeFolderId: res.id });
      onClose();
      return;
    }
    const folder = lib.folders.find((f) => f.id === choice)!;
    const action = await chooseDialog({
      title: folder.name,
      options: [
        { value: 'rename', label: t('renameFolder') },
        { value: 'delete', label: t('deleteFolder'), danger: true },
      ],
    });
    if (action === 'rename') {
      const name = await promptDialog({ title: t('folderName'), initial: folder.name, validate });
      if (name) commitLib(renameFolder(useApp.getState().lib, folder.id, cleanName(name)!));
    } else if (action === 'delete') {
      if (folder.drillIds.length) return toast(t('folderNotEmpty'));
      commitLib(deleteFolder(useApp.getState().lib, folder.id));
      if (s.activeFolderId === folder.id) updateSettings({ activeFolderId: 'basic' });
    }
  };

  const resetFactory = async () => {
    if (!(await confirmDialog({ message: t('resetFactoryConfirm'), danger: true }))) return;
    const lib = useApp.getState().lib;
    const drills = { ...lib.drills };
    for (const d of Object.values(drills)) if (d.builtIn) drills[d.id] = factoryDrill(d.id) ?? d;
    commitLib({ ...lib, drills });
  };

  return (
    <div className="screen" role="dialog" aria-modal aria-label={t('menu')}>
      <header className="screen-header">
        <button className="icon-btn" aria-label={t('close')} onClick={onClose}>
          <BackIcon />
        </button>
        <h2>{t('menu')}</h2>
      </header>
      <div className="container">
        <div className="menu-group">
          <Item onClick={onHistory}>{t('history')}</Item>
          <Item onClick={() => void manageFolders()}>{t('manageFolders')}</Item>
        </div>

        <div className="section-label">{t('importExport')}</div>
        <div className="menu-group">
          <Item
            onClick={() => {
              onClose();
              openImportDialog();
            }}
          >
            {t('importDrill')}
          </Item>
          <Item onClick={() => void importFile(t)}>{t('importFile')}</Item>
          <Item onClick={() => void exportCsvFile()}>{t('exportCsv')}</Item>
          <Item onClick={() => void exportBackup('drills')}>{t('backupDrillsOnly')}</Item>
          <Item onClick={() => void exportBackup('full')}>{t('backup')}</Item>
        </div>

        <div className="section-label">{t('appearance')}</div>
        <div className="menu-group">
          <div className="sheet-item">
            <span>{t('theme')}</span>
            <div className="theme-dots">
              {THEMES.map((th) => (
                <button
                  key={th}
                  className={`theme-dot${s.theme === th ? ' active' : ''}`}
                  style={{ background: THEME_COLORS[th] }}
                  aria-label={t(THEME_KEYS[th])}
                  aria-pressed={s.theme === th}
                  onClick={() => updateSettings({ theme: th })}
                />
              ))}
            </div>
          </div>
          <div className="sheet-item">
            <span>{t('language')}</span>
            <div className="seg">
              {(['fr', 'en'] as const).map((l) => (
                <button
                  key={l}
                  className={s.language === l ? 'active' : ''}
                  onClick={() => updateSettings({ language: l })}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="section-label">{t('settings')}</div>
        <div className="menu-group">
          <div className="sheet-item">
            <span className="grow">{t('countdown')}</span>
            <div style={{ width: 140 }}>
              <Stepper
                label=""
                value={s.countdownSeconds}
                step={1}
                min={0}
                max={COUNTDOWN_MAX}
                onChange={(countdownSeconds) => updateSettings({ countdownSeconds })}
              />
            </div>
          </div>
          <Item onClick={() => toggle('sound')}>
            {t('sound')} <Switch on={s.sound} />
          </Item>
          {canSpeak() && (
            <Item onClick={() => toggle('voice')}>
              {t('voice')} <Switch on={s.voice} />
            </Item>
          )}
          <Item onClick={() => toggle('vibration')}>
            {t('vibration')} <Switch on={s.vibration} />
          </Item>
          {isNativeApp() && (
            <Item onClick={() => toggle('autoReconnect')}>
              {t('autoReconnect')} <Switch on={s.autoReconnect} />
            </Item>
          )}
          <Item onClick={() => disconnected && toggle('demoMode')}>
            <span style={{ opacity: disconnected ? 1 : 0.5 }}>{t('demoMode')}</span>{' '}
            <Switch on={s.demoMode} />
          </Item>
          <Item onClick={() => toggle('showDebugLog')}>
            {t('debugLog')} <Switch on={s.showDebugLog} />
          </Item>
        </div>

        <div className="section-label">{t('data')}</div>
        <div className="menu-group">
          <Item
            onClick={async () => {
              if (await confirmDialog({ message: t('resetStatsConfirm') }))
                updateSettings({ statsSince: new Date().toISOString() });
            }}
          >
            {t('resetStats')}
          </Item>
          <Item danger onClick={() => void resetFactory()}>
            {t('resetFactory')}
          </Item>
          <Item
            danger
            onClick={async () => {
              if (
                await confirmDialog({
                  message: t('eraseAllConfirm'),
                  danger: true,
                  confirmLabel: t('eraseAll'),
                })
              )
                await eraseAll();
            }}
          >
            {t('eraseAll')}
          </Item>
        </div>

        <div className="section-label">{t('about')}</div>
        <div className="menu-group" style={{ padding: 14 }}>
          <p style={{ marginTop: 0 }}>{t('aboutText')}</p>
          <p className="muted small">
            {t('basedOn')}{' '}
            <a
              href="https://github.com/olanga/nova"
              target="_blank"
              rel="noreferrer"
              style={{ color: 'var(--primary)' }}
            >
              github.com/olanga/nova
            </a>
          </p>
          <p className="muted small" style={{ marginBottom: 0 }}>
            {t('version', { v: APP_VERSION })} ·{' '}
            <a
              href="https://github.com/Yozamu/nova"
              target="_blank"
              rel="noreferrer"
              style={{ color: 'var(--primary)' }}
            >
              github.com/Yozamu/nova
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
