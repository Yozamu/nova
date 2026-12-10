import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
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
import { isMultiLevel, makeLevels, maxScatterFor, newStep, normalizeVary } from '../../domain/ball';
import { hasVary } from '../../domain/sequence';
import {
  cleanName,
  createDrill,
  deleteDrill,
  isModified,
  originalDrill,
  saveDrill,
} from '../../domain/library';
import { displayName } from '../../domain/names';
import { NO_VARY, VARY_MAX, type Ball, type Drill, type Step, type Vary } from '../../domain/types';
import { maxSpinFor } from '../../protocol/physics';
import { useT, type Translate } from '../../i18n';
import { chooseDialog, confirmDialog, promptDialog } from '../../ui/dialogs';
import {
  BackIcon,
  BoltIcon,
  ChevronIcon,
  LevelIcon,
  ShuffleIcon,
  VariantIcon,
  PlayIcon,
  CopyIcon,
  PencilIcon,
  PlusIcon,
  RedoIcon,
  ShareIcon,
  SwapIcon,
  TrashIcon,
  UndoIcon,
} from '../../ui/icons';
import { initHistory, undoReducer, type UndoAction, type UndoHistory } from '../../ui/undoHistory';
import { Stepper } from '../../ui/Stepper';
import { Slider } from '../../ui/Slider';
import { Trajectory } from './Trajectory';
import { Switch } from '../../ui/Switch';
import { nameValidator } from '../home/drillActions';
import { TableOverview } from './TableOverview';
import { strokeOf } from '../../domain/tableView';
import { openShare } from '../share/shareState';
import { TablePicker } from './TablePicker';
import { folderDisplayName } from '../home/folderName';

const clone = <T,>(v: T): T => structuredClone(v);

/** What one undo step puts back: the drill and whether its levels are edited apart. */
interface Snap {
  draft: Drill;
  multi: boolean;
}
const snapReducer = undoReducer as (h: UndoHistory<Snap>, a: UndoAction<Snap>) => UndoHistory<Snap>;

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
  const leftHanded = useApp((s) => s.settings.leftHanded);
  // Levels are shown only when the versions differ (or the user just asked for 3 levels).
  // Identical versions (factory "Combined" / "Complex" drills) are edited together.
  // Every change goes through the undo history (one step per gesture).
  const [history, dispatch] = useReducer(snapReducer, null, () =>
    initHistory<Snap>({ draft: clone(original), multi: isMultiLevel(original) }),
  );
  const { draft, multi } = history.present;
  const edit = (fn: (s: Snap) => Snap, key?: string) => dispatch({ type: 'edit', fn, key, at: Date.now() });
  const setDraft = (fn: (d: Drill) => Drill) => edit((s) => ({ ...s, draft: fn(s.draft) }));
  const undo = () => dispatch({ type: 'undo' });
  const redo = () => dispatch({ type: 'redo' });
  const [levelPick, setLevelIndex] = useState(multi ? level - 1 : 0);
  // An undo can take the levels away: fall back to the single sequence.
  const levelIndex = multi ? Math.min(levelPick, draft.levels.length - 1) : 0;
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

  // Ctrl+Z / Ctrl+Y (or Ctrl+Shift+Z) outside text fields.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        !(e.ctrlKey || e.metaKey) ||
        (e.target as HTMLElement | null)?.closest?.('input[type=text], textarea')
      )
        return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) dispatch({ type: 'undo' });
      else if (k === 'y' || (k === 'z' && e.shiftKey)) dispatch({ type: 'redo' });
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const setSteps = (fn: (steps: Step[]) => Step[], key?: string) =>
    edit(
      (s) => {
        const d = s.draft;
        if (!s.multi) {
          const next = fn(clone(d.levels[0] ?? []));
          return { ...s, draft: { ...d, levels: d.levels.map(() => clone(next)) } };
        }
        return {
          ...s,
          draft: { ...d, levels: d.levels.map((l, i) => (i === levelIndex ? fn(clone(l)) : l)) },
        };
      },
      key && `${levelIndex}:${key}`,
    );

  const toggleLevels = async () => {
    if (!multi) {
      edit((s) => ({ draft: { ...s.draft, levels: makeLevels(s.draft.levels[0] ?? []) }, multi: true }));
      setLevelIndex(0);
      return;
    }
    const n = levelIndex + 1;
    if (
      isMultiLevel(draft) &&
      !(await confirmDialog({ message: t('keepOneLevel', { n }), confirmLabel: t('keepOneLevelConfirm') }))
    )
      return;
    edit((s) => ({ draft: { ...s.draft, levels: [clone(s.draft.levels[levelIndex] ?? [])] }, multi: false }));
    setLevelIndex(0);
  };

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
    setSteps(
      (s) => {
        const step = s[si]!;
        step.variants[vi] = ball;
        if (vi === 0) step.scatter = Math.min(step.scatter, maxScatterFor(ball.drop));
        return s;
      },
      `ball:${si}:${vi}:${Object.keys(patch).join(',')}`,
    );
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
    toast(
      t('savedTo', {
        folder: folderDisplayName(
          lib.folders.find((f) => f.id === folderId)!,
          t,
        ),
      }),
    );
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
      <div className="editor-sticky">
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
            aria-label={t('undoEdit')}
            title={t('undoEdit')}
            disabled={!history.past.length}
            onClick={undo}
          >
            <UndoIcon />
          </button>
          <button
            className="icon-btn"
            aria-label={t('redoEdit')}
            title={t('redoEdit')}
            disabled={!history.future.length}
            onClick={redo}
          >
            <RedoIcon />
          </button>
          <button
            className="icon-btn"
            aria-label={t('share')}
            onClick={() => openShare({ kind: 'drill', id: draft.id })}
            disabled={dirty}
          >
            <ShareIcon />
          </button>
        </header>
        <div className="editor-overview">
          <TableOverview
            steps={steps}
            leftHanded={leftHanded}
            open={open}
            label={t('tableOverview')}
            onPick={(i) => {
              setOpen(new Set([i]));
              requestAnimationFrame(() =>
                document
                  .getElementById(`step-${i}`)
                  ?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }),
              );
            }}
          />
        </div>
      </div>

      <div className="editor-body">
        <div className="editor-toolbar">
          {multi && (
            <div className="seg level-seg" role="tablist" aria-label={t('level')} title={t('level')}>
              <span className="seg-label">{t('levelPrefix')}</span>
              {draft.levels.map((_, i) => (
                <button
                  key={i}
                  className={i === levelIndex ? 'active' : ''}
                  aria-label={t('levelTab', { n: i + 1 })}
                  onClick={() => setLevelIndex(i)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}
          <div className="toolbar-toggles">
            <button
              className={`icon-toggle${multi ? ' on' : ''}`}
              aria-pressed={multi}
              aria-label={t('threeLevels')}
              title={t('threeLevels')}
              onClick={() => void toggleLevels()}
            >
              <LevelIcon />
            </button>
            {steps.length > 1 && (
              <button
                className={`icon-toggle${draft.shuffle ? ' on' : ''}`}
                aria-pressed={draft.shuffle}
                aria-label={t('shuffleBalls')}
                title={t('shuffleBalls')}
                onClick={() => setDraft((d) => ({ ...d, shuffle: !d.shuffle }))}
              >
                <ShuffleIcon />
              </button>
            )}
            <button
              className={`icon-toggle${autoTest ? ' on' : ''}`}
              aria-pressed={autoTest}
              aria-label={t('autoTest')}
              title={t('autoTestHelp')}
              onClick={() => setAutoTest((v) => !v)}
            >
              <BoltIcon />
            </button>
          </div>
        </div>

        {multi && <p className="slider-help levels-hint">{t('threeLevelsHint')}</p>}

        {steps.map((step, si) => (
          <div key={si} id={`step-${si}`} className="step-anchor">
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
              leftHanded={leftHanded}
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
                }, `scatter:${si}`)
              }
              onVary={(patch) =>
                setSteps(
                  (s) => {
                    const vary = normalizeVary({ ...NO_VARY, ...s[si]!.vary, ...patch });
                    if (vary) s[si]!.vary = vary;
                    else delete s[si]!.vary;
                    return s;
                  },
                  `vary:${si}:${Object.keys(patch).join(',')}`,
                )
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
        {!draft.builtIn && (
          <button className="btn btn-danger icon-only" aria-label={t('delete')} onClick={remove}>
            <TrashIcon />
          </button>
        )}
        {isModified(draft) && (
          <button
            className="btn btn-ghost"
            onClick={() => {
              const fresh = originalDrill(draft.id, lang);
              if (!fresh) return;
              edit(() => ({ draft: { ...fresh, updatedAt: draft.updatedAt }, multi: isMultiLevel(fresh) }));
            }}
          >
            {t(draft.builtIn ? 'restoreFactoryShort' : 'restoreOriginalShort')}
          </button>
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
  leftHanded: boolean;
  index: number;
  step: Step;
  open: boolean;
  onOpen(): void;
  connected: boolean;
  canDelete: boolean;
  onBall(vi: number, patch: Partial<Ball>): void;
  onToggle(): void;
  onScatter(v: number): void;
  onVary(patch: Partial<Vary>): void;
  onDuplicate(): void;
  onAddVariant(vi: number): void;
  onDelete(vi: number): void;
  onTest(ball: Ball): void;
}

/** "Revers 5", "Coup droit 3", "Centre": the stroke, whichever hand the player uses. */
function sideLabel(t: Translate, drop: number): string {
  const stroke = strokeOf(drop);
  if (stroke === 'center') return drop === 0 ? t('sideCenter') : `${t('sideCenter')} ${drop}`;
  return `${t(stroke)} ${Math.abs(drop)}`;
}

function StepCard(p: StepProps) {
  const { t, index, step, open } = p;
  const first = step.variants[0]!;
  const side = sideLabel(t, first.drop);
  return (
    <section className={`step${step.active ? '' : ' inactive'}${open ? ' open' : ''}`}>
      <div className="step-head">
        <button className="step-title" onClick={p.onOpen} aria-expanded={open}>
          <span className={`step-dot ${first.rotation}`} />
          <span className="title">{t('ball', { n: index + 1 })}</span>
          {!open && (
            <span className="step-summary ellipsis">
              {side} · {ballSummary(t, first)}
              {step.variants.length > 1 && ` · +${step.variants.length - 1} ${t('variantsShort')}`}
              {step.scatter > 0 && ` · ±${step.scatter}`}
              {hasVary(step.vary) && ` · ${t('variesShort')}`}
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
                  {sideLabel(t, b.drop)}
                  {vi === 0 && step.scatter > 0 && ` · ±${step.scatter}`}
                </span>
              </div>
              <TablePicker
                drop={b.drop}
                speed={b.speed}
                scatter={vi === 0 ? step.scatter : 0}
                speedSpread={vi === 0 ? step.vary?.speed : 0}
                rotation={b.rotation}
                leftHanded={p.leftHanded}
                backhand={t('backhand')}
                forehand={t('forehand')}
                label={t('placement')}
                onChange={(drop) => p.onBall(vi, { drop })}
              />
              <div className="slider-help">{t('placementHelp')}</div>
              <Trajectory ball={b} vary={vi === 0 ? step.vary : undefined} label={t('trajectoryLabel')} />
              <div className="slider-pair">
                <Slider
                  label={t('speed')}
                  value={b.speed}
                  min={0}
                  max={10}
                  step={0.5}
                  onChange={(speed) => p.onBall(vi, { speed })}
                />
                <Slider
                  label={t('spin')}
                  value={b.spin}
                  min={0}
                  max={10}
                  step={0.5}
                  tone={b.rotation === 'back' ? 'back' : 'top'}
                  help={t('spinMax', { n: maxSpinFor(b.speed) })}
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
                  format={(v) => t('bpmCompact', { n: v })}
                  onChange={(bpm) => p.onBall(vi, { bpm })}
                />
              </div>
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
              <div className="ball-actions">
                <button
                  className="ball-action primary"
                  disabled={!p.connected || !step.active}
                  title={t('testThisBall')}
                  onClick={() => p.onTest(b)}
                >
                  <PlayIcon />
                  <span>{t('actionTest')}</span>
                </button>
                <button className="ball-action" title={t('addVariant')} onClick={() => p.onAddVariant(vi)}>
                  <VariantIcon />
                  <span>{t('actionVariant')}</span>
                </button>
                {vi === step.variants.length - 1 && (
                  <button className="ball-action" title={t('duplicateBall')} onClick={p.onDuplicate}>
                    <CopyIcon />
                    <span>{t('actionDuplicate')}</span>
                  </button>
                )}
                <button
                  className="ball-action danger"
                  disabled={!p.canDelete}
                  title={t('delete')}
                  onClick={() => p.onDelete(vi)}
                >
                  <TrashIcon />
                  <span>{t('delete')}</span>
                </button>
              </div>
            </div>
          ))}
          <VaryPanel t={t} step={step} onScatter={p.onScatter} onVary={p.onVary} />
        </>
      )}
    </section>
  );
}

/** "Placement ±1 · Length ±5", or "none". */
function varySummary(t: Translate, step: Step): string {
  const v = step.vary ?? NO_VARY;
  const parts: string[] = [];
  if (step.scatter > 0) parts.push(`${t('placement')} ±${step.scatter}`);
  if (v.height > 0) parts.push(`${t('height')} ±${v.height}`);
  if (v.speed > 0) parts.push(`${t('speed')} ±${v.speed}`);
  if (v.spin > 0) parts.push(`${t('spin')} ±${v.spin}`);
  if (v.bpm > 0) parts.push(`${t('cadence')} ±${v.bpm}`);
  return parts.length ? parts.join(' · ') : t('varyNone');
}

/** Random spread of the ball, folded by default: shared by all the variants of the step. */
function VaryPanel({
  t,
  step,
  onScatter,
  onVary,
}: {
  t: Translate;
  step: Step;
  onScatter(v: number): void;
  onVary(patch: Partial<Vary>): void;
}) {
  const [open, setOpen] = useState(false);
  const first = step.variants[0]!;
  const v = step.vary ?? NO_VARY;
  const pm = (n: number) => `±${n}`;
  const active = step.scatter > 0 || hasVary(step.vary);
  return (
    <div className={`vary${open ? ' open' : ''}`}>
      <button className="vary-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="slider-label">{t('varyTitle')}</span>
        <span className={`vary-summary ellipsis${active ? ' on' : ''}`}>{!open && varySummary(t, step)}</span>
        <ChevronIcon open={open} />
      </button>
      {open && (
        <>
          <div className="slider-pair">
            <Slider
              label={t('placement')}
              value={step.scatter}
              min={0}
              max={Math.max(0.5, maxScatterFor(first.drop))}
              step={0.5}
              format={pm}
              onChange={(x) => onScatter(Math.min(x, maxScatterFor(first.drop)))}
            />
            <Slider
              label={t('height')}
              value={v.height}
              min={0}
              max={VARY_MAX.height}
              step={1}
              format={pm}
              onChange={(height) => onVary({ height })}
            />
            <Slider
              label={t('speed')}
              value={v.speed}
              min={0}
              max={VARY_MAX.speed}
              step={0.5}
              format={pm}
              onChange={(speed) => onVary({ speed })}
            />
            <Slider
              label={t('spin')}
              value={v.spin}
              min={0}
              max={VARY_MAX.spin}
              step={0.5}
              format={pm}
              onChange={(spin) => onVary({ spin })}
            />
            <Slider
              label={t('cadence')}
              value={v.bpm}
              min={0}
              max={VARY_MAX.bpm}
              step={1}
              format={pm}
              onChange={(bpm) => onVary({ bpm })}
            />
          </div>
          <div className="slider-help">{t('varyHelp')}</div>
        </>
      )}
    </div>
  );
}
