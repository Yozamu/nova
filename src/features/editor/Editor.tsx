import { useEffect, useMemo, useRef, useState } from 'react';
import {
  commitLib,
  commitLibWithUndo,
  openEditor,
  testBall,
  testDrill,
  toast,
  updateSettings,
  useApp,
} from '../../app/store';
import { useBack } from '../../app/back';
import { maxScatterFor, newStep } from '../../domain/ball';
import { cleanName, createDrill, deleteDrill, isModifiedFactory, saveDrill } from '../../domain/library';
import { factoryDrill } from '../../domain/defaults';
import { displayName } from '../../domain/names';
import type { Ball, Drill, Step } from '../../domain/types';
import { maxSpinFor } from '../../protocol/physics';
import { useT, type Translate } from '../../i18n';
import { chooseDialog, confirmDialog, promptDialog } from '../../ui/dialogs';
import {
  BackIcon,
  ChevronIcon,
  PlayIcon,
  CopyIcon,
  PencilIcon,
  PlusIcon,
  ShareIcon,
  SwapIcon,
  TrashIcon,
} from '../../ui/icons';
import { Stepper } from '../../ui/Stepper';
import { Slider } from '../../ui/Slider';
import { Trajectory } from './Trajectory';
import { Switch } from '../../ui/Switch';
import { nameValidator } from '../home/drillActions';
import { DrillPreview } from '../home/DrillPreview';
import { openShare } from '../share/shareState';
import { TablePicker } from './TablePicker';
import { folderDisplayName } from '../home/folderName';

const clone = <T,>(v: T): T => structuredClone(v);

/** Full-screen drill editor. Works on a draft; nothing is saved until "Save". */
export function Editor() {
  const id = useApp((s) => s.editing);
  const drill = useApp((s) => (id ? s.lib.drills[id] : undefined));
  if (!id || !drill) return null;
  return <EditorScreen key={id} original={drill} />;
}

/** "Back · 7.5/5 · H 50 · 36/min ×2" */
function ballSummary(t: Translate, b: Ball): string {
  const parts = [
    b.rotation === 'top' ? t('topspin') : t('backspin'),
    `${b.speed}/${b.spin}`,
    `${t('heightShort')} ${b.height}`,
    `${b.bpm}/min`,
  ];
  if (b.reps > 1) parts.push(`×${b.reps}`);
  return parts.join(' · ');
}

function EditorScreen({ original }: { original: Drill }) {
  const t = useT();
  const level = useApp((s) => s.settings.level);
  const lang = useApp((s) => s.settings.language);
  const connected = useApp((s) => s.connection.status === 'ready');
  const [draft, setDraft] = useState<Drill>(() => clone(original));
  const multi = draft.levels.length > 1;
  const [levelIndex, setLevelIndex] = useState(multi ? level - 1 : 0);
  const steps = draft.levels[levelIndex] ?? [];
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(original), [draft, original]);
  // Balls are folded into one line each when there are several, so the whole drill fits on screen.
  const [open, setOpen] = useState<Set<number>>(
    () => new Set(steps.length <= 2 ? steps.map((_, i) => i) : []),
  );
  const toggleOpen = (i: number) =>
    setOpen((o) => {
      const n = new Set(o);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  useEffect(() => {
    document.body.classList.add('locked');
    return () => document.body.classList.remove('locked');
  }, []);

  const setSteps = (fn: (steps: Step[]) => Step[]) =>
    setDraft((d) => ({ ...d, levels: d.levels.map((l, i) => (i === levelIndex ? fn(clone(l)) : l)) }));

  // "Test auto": sends the ball being adjusted 1 s after the last change (off by default).
  const [autoTest, setAutoTest] = useState(false);
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (autoTimer.current) clearTimeout(autoTimer.current);
    },
    [],
  );

  const updateBall = (si: number, vi: number, patch: Partial<Ball>) => {
    const current = steps[si]?.variants[vi];
    if (!current) return;
    const ball: Ball = { ...current, ...patch };
    delete ball.exact; // edited: computed from the visible values from now on
    ball.spin = Math.min(ball.spin, maxSpinFor(ball.speed));
    setSteps((s) => {
      const step = s[si]!;
      step.variants[vi] = ball;
      if (vi === 0) step.scatter = Math.min(step.scatter, maxScatterFor(ball.drop));
      return s;
    });
    if (autoTest && connected) {
      if (autoTimer.current) clearTimeout(autoTimer.current);
      autoTimer.current = setTimeout(() => void testBall(ball), 1000);
    }
  };

  const close = async () => {
    if (
      dirty &&
      !(await confirmDialog({ message: t('unsavedChanges'), confirmLabel: t('discard'), danger: true }))
    )
      return;
    openEditor(null);
  };
  useBack(true, () => void close());

  const save = () => {
    commitLib(saveDrill(useApp.getState().lib, draft));
    toast(t('saved'));
    openEditor(null);
  };

  const saveAs = async () => {
    const lib = useApp.getState().lib;
    const name = await promptDialog({
      title: t('saveAsTitle'),
      initial: cleanName(`${displayName(draft, lang)} ${t('copySuffix')}`) ?? '',
      validate: nameValidator(t),
    });
    if (!name) return;
    const folders = lib.folders.filter((f) => !f.builtIn);
    const folderId =
      folders.length === 1
        ? folders[0]!.id
        : await chooseDialog({
            title: t('destination'),
            options: folders.map((f) => ({ value: f.id, label: folderDisplayName(f, t) })),
          });
    if (!folderId) return;
    const created = createDrill(lib, folderId, cleanName(name)!, steps, draft.shuffle);
    commitLib(created.lib);
    updateSettings({ activeFolderId: folderId });
    toast(t('savedTo', { folder: lib.folders.find((f) => f.id === folderId)!.name }));
    openEditor(created.id);
  };

  const rename = async () => {
    const name = await promptDialog({ title: t('rename'), initial: draft.name, validate: nameValidator(t) });
    if (name) setDraft((d) => ({ ...d, name: cleanName(name)! }));
  };

  const remove = () => {
    openEditor(null);
    commitLibWithUndo(deleteDrill(useApp.getState().lib, draft.id), t('deleted', { name: draft.name }));
  };

  const totalBalls = steps.reduce((n, s) => n + s.variants.length, 0);

  return (
    <div className="screen" role="dialog" aria-modal aria-label={t('editorTitle')}>
      <header className="screen-header">
        <button className="icon-btn" aria-label={t('close')} onClick={() => void close()}>
          <BackIcon />
        </button>
        <h2>{displayName(draft, lang)}</h2>
        {!draft.builtIn && (
          <button className="icon-btn" aria-label={t('rename')} onClick={() => void rename()}>
            <PencilIcon />
          </button>
        )}
        <button
          className="icon-btn"
          aria-label={t('share')}
          onClick={() => openShare({ kind: 'drill', id: draft.id })}
          disabled={dirty}
        >
          <ShareIcon />
        </button>
      </header>

      <div className="editor-body">
        <div className="editor-toolbar">
          <DrillPreview steps={steps} width={84} height={44} />
          {multi && (
            <div className="level-tabs" role="tablist" aria-label={t('level')}>
              {draft.levels.map((_, i) => (
                <button key={i} className={i === levelIndex ? 'active' : ''} onClick={() => setLevelIndex(i)}>
                  {t('levelTab', { n: i + 1 })}
                </button>
              ))}
            </div>
          )}
          {steps.length > 1 && (
            <button className="toggle-row" onClick={() => setDraft((d) => ({ ...d, shuffle: !d.shuffle }))}>
              {t('shuffleBalls')} <Switch on={draft.shuffle} />
            </button>
          )}
          <button className="toggle-row" onClick={() => setAutoTest((v) => !v)} title={t('autoTestHelp')}>
            {t('autoTest')} <Switch on={autoTest} />
          </button>
        </div>

        {steps.map((step, si) => (
          <div key={si}>
            {si > 0 && (
              <div className="between">
                <button
                  className="round-btn"
                  aria-label={t('swapBalls')}
                  onClick={() =>
                    setSteps((s) => {
                      [s[si - 1], s[si]] = [s[si]!, s[si - 1]!];
                      return s;
                    })
                  }
                >
                  <SwapIcon />
                </button>
              </div>
            )}
            <StepCard
              t={t}
              index={si}
              step={step}
              open={open.has(si)}
              onOpen={() => toggleOpen(si)}
              connected={connected}
              canDelete={totalBalls > 1}
              onBall={(vi, patch) => updateBall(si, vi, patch)}
              onToggle={() =>
                setSteps((s) => {
                  s[si]!.active = !s[si]!.active;
                  return s;
                })
              }
              onScatter={(v) =>
                setSteps((s) => {
                  s[si]!.scatter = Math.min(v, maxScatterFor(s[si]!.variants[0]!.drop));
                  return s;
                })
              }
              onDuplicate={() => {
                setSteps((s) => {
                  s.splice(si + 1, 0, clone(s[si]!));
                  return s;
                });
                setOpen(new Set([si + 1]));
              }}
              onAddVariant={(vi) =>
                setSteps((s) => {
                  s[si]!.variants.push(clone(s[si]!.variants[vi]!));
                  return s;
                })
              }
              onDelete={(vi) => {
                if (totalBalls <= 1) return toast(t('cannotDeleteLast'));
                setSteps((s) => {
                  s[si]!.variants.splice(vi, 1);
                  if (s[si]!.variants.length === 0) s.splice(si, 1);
                  return s;
                });
              }}
              onTest={async (ball) => {
                if (await testBall(ball)) toast(t('testBallFired'));
              }}
            />
          </div>
        ))}

        <button
          className="btn btn-ghost btn-block add-drill"
          onClick={() => {
            setSteps((s) => [...s, s.length ? clone(s[s.length - 1]!) : newStep()]);
            setOpen(new Set([steps.length]));
          }}
        >
          <PlusIcon /> {t('addBall')}
        </button>
      </div>

      <footer className="editor-footer">
        {!draft.builtIn ? (
          <button className="btn btn-danger icon-only" aria-label={t('delete')} onClick={remove}>
            <TrashIcon />
          </button>
        ) : (
          isModifiedFactory(draft) && (
            <button
              className="btn btn-ghost"
              onClick={() => {
                const fresh = factoryDrill(draft.id);
                if (fresh) setDraft({ ...fresh, updatedAt: draft.updatedAt });
              }}
            >
              {t('restoreFactoryShort')}
            </button>
          )
        )}
        <button
          className="btn btn-outline"
          disabled={!connected}
          onClick={() => testDrill(displayName(draft, lang), steps, draft.shuffle)}
        >
          {t('testDrill')}
        </button>
        <button className="btn btn-ghost" onClick={() => void saveAs()}>
          {t('saveAs')}
        </button>
        <button className="btn btn-primary" disabled={!dirty} onClick={save}>
          {t('save')}
        </button>
      </footer>
    </div>
  );
}

interface StepProps {
  t: Translate;
  index: number;
  step: Step;
  open: boolean;
  onOpen(): void;
  connected: boolean;
  canDelete: boolean;
  onBall(vi: number, patch: Partial<Ball>): void;
  onToggle(): void;
  onScatter(v: number): void;
  onDuplicate(): void;
  onAddVariant(vi: number): void;
  onDelete(vi: number): void;
  onTest(ball: Ball): void;
}

function StepCard(p: StepProps) {
  const { t, index, step, open } = p;
  const first = step.variants[0]!;
  const side = first.drop < -2 ? t('sideLeft') : first.drop > 2 ? t('sideRight') : t('sideCenter');
  return (
    <section className={`step${step.active ? '' : ' inactive'}${open ? ' open' : ''}`}>
      <div className="step-head">
        <button className="step-title" onClick={p.onOpen} aria-expanded={open}>
          <span className={`step-dot ${first.rotation}`} />
          <span className="title">{t('ball', { n: index + 1 })}</span>
          {!open && (
            <span className="step-summary ellipsis">
              {side} {first.drop} · {ballSummary(t, first)}
              {step.variants.length > 1 && ` · +${step.variants.length - 1} ${t('variantsShort')}`}
              {step.scatter > 0 && ` · ±${step.scatter}`}
            </span>
          )}
          <ChevronIcon open={open} />
        </button>
        <button onClick={p.onToggle} aria-label={t('ballActive')} className="switch-btn">
          <Switch on={step.active} />
        </button>
      </div>
      {open && (
        <>
          {step.variants.map((b, vi) => (
            <div className="variant" key={vi}>
              {step.variants.length > 1 && <div className="variant-label">{t('variant', { n: vi + 1 })}</div>}
              <div className="spin-row">
                <span>{t('rotation')}</span>
                <div className="capsule">
                  <button
                    className={`top${b.rotation === 'top' ? ' active' : ''}`}
                    onClick={() => p.onBall(vi, { rotation: 'top' })}
                  >
                    {t('topspin')}
                  </button>
                  <button
                    className={`back${b.rotation === 'back' ? ' active' : ''}`}
                    onClick={() => p.onBall(vi, { rotation: 'back' })}
                  >
                    {t('backspin')}
                  </button>
                </div>
              </div>
              <div className="field-head">
                <span className="slider-label">{t('placement')}</span>
                <span className="field-value">
                  {b.drop < -2 ? t('sideLeft') : b.drop > 2 ? t('sideRight') : t('sideCenter')} {b.drop}
                  {vi === 0 && step.scatter > 0 && ` · ±${step.scatter}`}
                </span>
              </div>
              <TablePicker
                drop={b.drop}
                scatter={vi === 0 ? step.scatter : 0}
                rotation={b.rotation}
                label={t('placement')}
                onChange={(drop) => p.onBall(vi, { drop })}
              />
              <div className="slider-help">{t('placementHelp')}</div>
              <Trajectory ball={b} label={t('trajectoryLabel')} />
              <Slider
                label={t('speed')}
                value={b.speed}
                min={0}
                max={10}
                step={0.5}
                onChange={(speed) => p.onBall(vi, { speed })}
              />
              <Slider
                label={t('spinWithMax', { n: maxSpinFor(b.speed) })}
                value={b.spin}
                min={0}
                max={10}
                step={0.5}
                tone={b.rotation === 'back' ? 'back' : 'top'}
                onChange={(spin) => p.onBall(vi, { spin: Math.min(spin, maxSpinFor(b.speed)) })}
              />
              <Slider
                label={t('height')}
                value={b.height}
                min={-50}
                max={100}
                step={1}
                onChange={(height) => p.onBall(vi, { height })}
              />
              <Slider
                label={t('cadence')}
                value={b.bpm}
                min={30}
                max={90}
                step={1}
                format={(v) => t('bpmValue', { n: v })}
                onChange={(bpm) => p.onBall(vi, { bpm })}
              />
              {vi === 0 && (
                <Slider
                  label={t('scatter')}
                  value={step.scatter}
                  min={0}
                  max={Math.max(0.5, maxScatterFor(first.drop))}
                  step={0.5}
                  format={(v) => `±${v}`}
                  help={t('scatterHelp')}
                  onChange={(v) => p.onScatter(Math.min(v, maxScatterFor(first.drop)))}
                />
              )}
              <div className="setting-row">
                <span>
                  <span className="slider-label">{t('repsOfBall')}</span>
                  <span className="slider-help block">{t('repsOfBallHelp', { n: b.reps })}</span>
                </span>
                <div className="menu-stepper">
                  <Stepper
                    compact
                    label=""
                    value={b.reps}
                    step={1}
                    min={1}
                    max={200}
                    onChange={(reps) => p.onBall(vi, { reps })}
                  />
                </div>
              </div>
              <button
                className="btn btn-primary btn-block test-ball"
                disabled={!p.connected || !step.active}
                onClick={() => p.onTest(b)}
              >
                <PlayIcon /> {t('testThisBall')}
              </button>
              <div className="variant-actions two">
                <button className="btn btn-ghost" onClick={() => p.onAddVariant(vi)}>
                  {t('addVariant')}
                </button>
                <button
                  className="btn btn-ghost danger-text"
                  disabled={!p.canDelete}
                  onClick={() => p.onDelete(vi)}
                >
                  {t('delete')}
                </button>
              </div>
            </div>
          ))}
          <div className="step-foot">
            <button className="btn btn-ghost" onClick={p.onDuplicate}>
              <CopyIcon /> {t('duplicateBall')}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
