import type { ReactNode } from 'react';
import {
  commitLibWithUndo,
  eraseAll,
  resetSparringPack,
  isNativeApp,
  updateSettings,
  useApp,
} from '../../app/store';
import { exportBackup, exportCsvFile, exportHistoryCsv, importFile } from '../../app/dataActions';
import { APP_VERSION } from '../../app/version';
import { factoryDrill } from '../../domain/defaults';
import { COUNTDOWN_MAX, QUICK_SLIDERS, THEMES, type Theme } from '../../domain/settings';
import { useT, type MessageKey } from '../../i18n';
import { canSpeak } from '../../platform';
import { confirmDialog } from '../../ui/dialogs';
import {
  BackIcon,
  BluetoothIcon,
  CrosshairIcon,
  DatabaseIcon,
  HelpIcon,
  InfoIcon,
  PaletteIcon,
  TargetIcon,
  TransferIcon,
  TuneIcon,
} from '../../ui/icons';
import { Stepper } from '../../ui/Stepper';
import { Switch } from '../../ui/Switch';
import { QUICK_SLIDER_INFO } from '../home/SessionSettings';
import { openImportDialog } from '../share/ImportDialog';

const THEME_COLORS: Record<Theme, string> = {
  auto: 'linear-gradient(135deg, #f5f6fa 50%, #2d3436 50%)',
  standard: '#ff6b4a',
  ocean: '#0984e3',
  forest: '#00b894',
  night: '#2d3436',
};
const THEME_KEYS: Record<Theme, MessageKey> = {
  auto: 'themeAuto',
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

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="sheet-item">
      <span className="grow">
        {label}
        {hint && <span className="muted small block">{hint}</span>}
      </span>
      {children}
    </div>
  );
}

export function Menu({ onClose }: { onClose(): void }) {
  const t = useT();
  const s = useApp((st) => st.settings);
  const disconnected = useApp((st) => st.connection.status === 'disconnected');
  const toggle = (key: 'sound' | 'voice' | 'vibration' | 'autoReconnect' | 'showDebugLog' | 'demoMode') =>
    updateSettings({ [key]: !s[key] });

  const resetFactory = async () => {
    if (!(await confirmDialog({ message: t('resetFactoryConfirm'), danger: true }))) return;
    const lib = useApp.getState().lib;
    const drills = { ...lib.drills };
    for (const d of Object.values(drills)) if (d.builtIn) drills[d.id] = factoryDrill(d.id) ?? d;
    commitLibWithUndo({ ...lib, drills }, t('factoryRestored'));
  };

  return (
    <div className="screen" role="dialog" aria-modal aria-label={t('settings')}>
      <header className="screen-header">
        <button className="icon-btn" aria-label={t('close')} onClick={onClose}>
          <BackIcon />
        </button>
        <h2>{t('settings')}</h2>
      </header>
      <div className="container">
        <div className="menu-group">
          <Item
            onClick={() => {
              updateSettings({ seenTips: false });
              onClose();
            }}
          >
            <HelpIcon />
            <span className="grow">{t('help')}</span>
          </Item>
        </div>

        <details className="menu-section">
          <summary className="section-label">
            <span className="section-title">
              <TransferIcon />
              {t('importExport')}
            </span>
          </summary>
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
            <Item onClick={() => void exportHistoryCsv()}>{t('exportHistory')}</Item>
          </div>
        </details>

        <details className="menu-section" open>
          <summary className="section-label">
            <span className="section-title">
              <TargetIcon />
              {t('training')}
            </span>
          </summary>
          <div className="menu-group">
            <Row label={t('countdown')}>
              <div className="menu-stepper">
                <Stepper
                  compact
                  label=""
                  value={s.countdownSeconds}
                  step={1}
                  min={0}
                  max={COUNTDOWN_MAX}
                  onChange={(countdownSeconds) => updateSettings({ countdownSeconds })}
                />
              </div>
            </Row>
            <Row label={t('weeklyGoal')} hint={t('weeklyGoalHint')}>
              <div className="menu-stepper">
                <Stepper
                  compact
                  label=""
                  value={s.weeklyGoal}
                  step={100}
                  min={0}
                  max={20000}
                  onChange={(weeklyGoal) => updateSettings({ weeklyGoal })}
                />
              </div>
            </Row>
            <Item onClick={() => updateSettings({ leftHanded: !s.leftHanded })}>
              <span className="grow">
                {t('leftHanded')}
                <span className="muted small block">{t('leftHandedHint')}</span>
              </span>
              <Switch on={s.leftHanded} />
            </Item>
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
          </div>
        </details>

        <details className="menu-section">
          <summary className="section-label">
            <span className="section-title">
              <TuneIcon />
              {t('quickSettings')}
            </span>
          </summary>
          <div className="menu-group">
            <p className="muted small menu-note">{t('quickSettingsHelp')}</p>
            {QUICK_SLIDERS.map((kind) => {
              const on = s.quickSliders.includes(kind);
              const { icon: Icon, long } = QUICK_SLIDER_INFO[kind];
              return (
                <Item
                  key={kind}
                  onClick={() =>
                    updateSettings({
                      // Kept in QUICK_SLIDERS order, whatever the order they were switched on.
                      quickSliders: QUICK_SLIDERS.filter((k) =>
                        k === kind ? !on : s.quickSliders.includes(k),
                      ),
                    })
                  }
                >
                  <Icon />
                  <span className="grow">{t(long)}</span>
                  <Switch on={on} />
                </Item>
              );
            })}
          </div>
        </details>

        <details className="menu-section">
          <summary className="section-label">
            <span className="section-title">
              <CrosshairIcon />
              {t('calibration')}
            </span>
          </summary>
          <div className="menu-group">
            <p className="muted small menu-note">{t('calibrationHelp')}</p>
            <Row label={t('height')} hint={t('heightOffsetHint')}>
              <div className="menu-stepper">
                <Stepper
                  compact
                  label=""
                  value={s.heightOffset}
                  step={1}
                  min={-20}
                  max={20}
                  onChange={(heightOffset) => updateSettings({ heightOffset })}
                />
              </div>
            </Row>
            <Row label={t('drop')} hint={t('dropOffsetHint')}>
              <div className="menu-stepper">
                <Stepper
                  compact
                  label=""
                  value={s.dropOffset}
                  step={0.5}
                  min={-3}
                  max={3}
                  onChange={(dropOffset) => updateSettings({ dropOffset })}
                />
              </div>
            </Row>
          </div>
        </details>

        <details className="menu-section">
          <summary className="section-label">
            <span className="section-title">
              <PaletteIcon />
              {t('appearance')}
            </span>
          </summary>
          <div className="menu-group">
            <Row label={t('theme')}>
              <div className="theme-dots">
                {THEMES.map((th) => (
                  <button
                    key={th}
                    className={`theme-dot${s.theme === th ? ' active' : ''}`}
                    style={{ background: THEME_COLORS[th] }}
                    aria-label={t(THEME_KEYS[th])}
                    title={t(THEME_KEYS[th])}
                    aria-pressed={s.theme === th}
                    onClick={() => updateSettings({ theme: th })}
                  />
                ))}
              </div>
            </Row>
            <Row label={t('language')}>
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
            </Row>
          </div>
        </details>

        <details className="menu-section">
          <summary className="section-label">
            <span className="section-title">
              <BluetoothIcon />
              {t('robot')}
            </span>
          </summary>
          <div className="menu-group">
            {isNativeApp() && (
              <Item onClick={() => toggle('autoReconnect')}>
                {t('autoReconnect')} <Switch on={s.autoReconnect} />
              </Item>
            )}
            <Item onClick={() => disconnected && toggle('demoMode')}>
              <span className={disconnected ? '' : 'muted'}>{t('demoMode')}</span> <Switch on={s.demoMode} />
            </Item>
            <Item onClick={() => toggle('showDebugLog')}>
              {t('debugLog')} <Switch on={s.showDebugLog} />
            </Item>
          </div>
        </details>

        <details className="menu-section">
          <summary className="section-label">
            <span className="section-title">
              <DatabaseIcon />
              {t('data')}
            </span>
          </summary>
          <div className="menu-group">
            <Item
              onClick={async () => {
                if (await confirmDialog({ message: t('resetStatsConfirm') }))
                  updateSettings({ statsSince: new Date().toISOString() });
              }}
            >
              {t('resetStats')}
            </Item>
            <Item
              onClick={async () => {
                if (await confirmDialog({ message: t('restorePackConfirm'), danger: true }))
                  resetSparringPack();
              }}
            >
              <span className="grow">
                {t('restorePack')}
                <span className="muted small block">{t('restorePackHint')}</span>
              </span>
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
        </details>

        <details className="menu-section">
          <summary className="section-label">
            <span className="section-title">
              <InfoIcon />
              {t('about')}
            </span>
          </summary>
          <div className="menu-group menu-note">
            <p style={{ marginTop: 0 }}>{t('aboutText')}</p>
            <p className="muted small">
              {t('basedOn')}{' '}
              <a href="https://github.com/olanga/nova" target="_blank" rel="noreferrer">
                github.com/olanga/nova
              </a>
            </p>
            <p className="muted small" style={{ marginBottom: 0 }}>
              {t('version', { v: APP_VERSION })} ·{' '}
              <a href="https://github.com/Yozamu/nova" target="_blank" rel="noreferrer">
                github.com/Yozamu/nova
              </a>
            </p>
          </div>
        </details>
      </div>
    </div>
  );
}
