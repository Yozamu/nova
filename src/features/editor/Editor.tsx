import { useEffect, useMemo, useState } from 'react';
import { commitLib, openEditor, testBall, testDrill, toast, updateSettings, useApp } from '../../app/store';
import { maxScatterFor, newStep } from '../../domain/ball';
import { cleanName, createDrill, deleteDrill, isModifiedFactory, saveDrill } from '../../domain/library';
import { factoryDrill } from '../../domain/defaults';
import type { Ball, Drill, Step } from '../../domain/types';
import { maxSpinFor } from '../../protocol/physics';
import { useT, type Translate } from '../../i18n';
import { chooseDialog, confirmDialog, promptDialog } from '../../ui/dialogs';
import { BackIcon, CopyIcon, PencilIcon, PlusIcon, ShareIcon, SwapIcon, TrashIcon } from '../../ui/icons';
import { Stepper } from '../../ui/Stepper';
import { Switch } from '../../ui/Switch';
import { nameValidator } from '../home/drillActions';
import { openShare } from '../share/shareState';

const clone = <T,>(v: T): T => structuredClone(v);

/** Full-screen drill editor. Works on a draft; nothing is saved until "Save". */
export function Editor() {
  const id = useApp((s) => s.editing);
  const drill = useApp((s) => (id ? s.lib.drills[id] : undefined));
  if (!id || !drill) return null;
  return <EditorScreen key={id} original={drill} />;
}

function EditorScreen({ original }: { original: Drill }) {
  const t = useT();
  const level = useApp((s) => s.settings.level);
  const connected = useApp((s) => s.connection.status === 'ready');
  const [draft, setDraft] = useState<Drill>(() => clone(original));
  const multi = draft.levels.length > 1;
  const [levelIndex, setLevelIndex] = useState(multi ? level - 1 : 0);
  const steps = draft.levels[levelIndex] ?? [];
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(original), [draft, original]);

  useEffect(() => {
    document.body.classList.add('locked');
    return () => document.body.classList.remove('locked');
  }, []);

  const setSteps = (fn: (steps: Step[]) => Step[]) =>
    setDraft((d) => ({ ...d, levels: d.levels.map((l, i) => (i === levelIndex ? fn(clone(l)) : l)) }));

  const updateBall = (si: number, vi: number, patch: Partial<Ball>) =>
    setSteps((s) => {
      const step = s[si]!;
      const ball = { ...step.variants[vi]!, ...patch };
      delete ball.exact; // edited: computed from the visible values from now on
      ball.spin = Math.min(ball.spin, maxSpinFor(ball.speed));
      step.variants[vi] = ball;
      if (vi === 0) step.scatter = Math.min(step.scatter, maxScatterFor(ball.drop));
      return s;
    });

  const close = async () => {
    if (
      dirty &&
      !(await confirmDialog({ message: t('unsavedChanges'), confirmLabel: t('discard'), danger: true }))
    )
      return;
    openEditor(null);
  };

  const save = () => {
    commitLib(saveDrill(useApp.getState().lib, draft));
    toast(t('saved'));
    openEditor(null);
  };

  const saveAs = async () => {
    const lib = useApp.getState().lib;
    const name = await promptDialog({
      title: t('saveAsTitle'),
      initial: cleanName(`${draft.name} ${t('copySuffix')}`) ?? '',
      validate: nameValidator(t),
    });
    if (!name) return;
    const folders = lib.folders.filter((f) => !f.builtIn);
    const folderId =
      folders.length === 1
        ? folders[0]!.id
        : await chooseDialog({
            title: t('destination'),
            options: folders.map((f) => ({ value: f.id, label: f.name })),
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

  const remove = async () => {
    if (
      !(await confirmDialog({
        message: t('deleteDrillConfirm', { name: draft.name }),
        danger: true,
        confirmLabel: t('delete'),
      }))
    )
      return;
    commitLib(deleteDrill(useApp.getState().lib, draft.id));
    openEditor(null);
  };

  const restore = async () => {
    if (!(await confirmDialog({ message: t('restoreFactoryConfirm', { name: draft.name }), danger: true })))
      return;
    const fresh = factoryDrill(draft.id);
    if (fresh) setDraft({ ...fresh, updatedAt: draft.updatedAt });
  };

  const totalBalls = steps.reduce((n, s) => n + s.variants.length, 0);

  return (
    <div className="screen" role="dialog" aria-modal aria-label={t('editorTitle')}>
      <header className="screen-header">
        <button className="icon-btn" aria-label={t('close')} onClick={() => void close()}>
          <BackIcon />
        </button>
        <h2>{draft.name}</h2>
        {!draft.builtIn && (
          <button className="icon-btn" aria-label={t('rename')} onClick={() => void rename()}>
            <PencilIcon />
          </button>
        )}
        <button
          className="icon-btn"
          aria-label={t('share')}
          onClick={() => openShare(draft.id)}
          disabled={dirty}
        >
          <ShareIcon />
        </button>
      </header>

      <div className="editor-body">
        <div className="editor-toolbar">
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
              onDuplicate={() =>
                setSteps((s) => {
                  s.splice(si + 1, 0, clone(s[si]!));
                  return s;
                })
              }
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

        <div className="between">
          <button
            className="round-btn primary"
            aria-label={t('addBall')}
            onClick={() => setSteps((s) => [...s, s.length ? clone(s[s.length - 1]!) : newStep()])}
          >
            <PlusIcon />
          </button>
        </div>
      </div>

      <footer className="editor-footer">
        {!draft.builtIn ? (
          <button className="btn btn-danger icon-only" aria-label={t('delete')} onClick={() => void remove()}>
            <TrashIcon />
          </button>
        ) : (
          isModifiedFactory(draft) && (
            <button className="btn btn-ghost" onClick={() => void restore()}>
              {t('restoreFactory')}
            </button>
          )
        )}
        <button
          className="btn btn-outline"
          disabled={!connected}
          onClick={() => testDrill(draft.name, steps, draft.shuffle)}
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

function StepCard({
  t,
  index,
  step,
  connected,
  canDelete,
  onBall,
  onToggle,
  onScatter,
  onDuplicate,
  onAddVariant,
  onDelete,
  onTest,
}: StepProps) {
  const firstDrop = step.variants[0]?.drop ?? 0;
  return (
    <section className={`step${step.active ? '' : ' inactive'}`}>
      <div className="step-head">
        <span className="title">{t('ball', { n: index + 1 })}</span>
        <button onClick={onToggle} aria-label={t('ballActive')}>
          <Switch on={step.active} />
        </button>
        <span className="grow" />
        <Stepper
          label={t('scatter')}
          value={step.scatter}
          step={0.5}
          min={0}
          max={maxScatterFor(firstDrop)}
          onChange={onScatter}
        />
        <button className="round-btn primary" aria-label={t('duplicateBall')} onClick={onDuplicate}>
          <CopyIcon />
        </button>
      </div>
      {step.variants.map((b, vi) => (
        <div className="variant" key={vi}>
          {step.variants.length > 1 && <div className="variant-label">{t('variant', { n: vi + 1 })}</div>}
          <div className="spin-row">
            <span>{t('rotation')}</span>
            <div className="capsule">
              <button
                className={`top${b.rotation === 'top' ? ' active' : ''}`}
                onClick={() => onBall(vi, { rotation: 'top' })}
              >
                {t('topspin')}
              </button>
              <button
                className={`back${b.rotation === 'back' ? ' active' : ''}`}
                onClick={() => onBall(vi, { rotation: 'back' })}
              >
                {t('backspin')}
              </button>
            </div>
          </div>
          <div className="grid3">
            <Stepper
              label={t('speed')}
              hint="0-10"
              value={b.speed}
              step={0.5}
              min={0}
              max={10}
              onChange={(speed) => onBall(vi, { speed })}
            />
            <Stepper
              label={t('spin')}
              hint={t('maxN', { n: maxSpinFor(b.speed) })}
              value={b.spin}
              step={0.5}
              min={0}
              max={maxSpinFor(b.speed)}
              alert={b.rotation === 'back'}
              onChange={(spin) => onBall(vi, { spin })}
            />
            <Stepper
              label={t('height')}
              hint="-50/100"
              value={b.height}
              step={1}
              min={-50}
              max={100}
              onChange={(height) => onBall(vi, { height })}
            />
            <Stepper
              label={t('drop')}
              hint={t('dropHint')}
              value={b.drop}
              step={0.5}
              min={-10}
              max={10}
              onChange={(drop) => onBall(vi, { drop })}
            />
            <Stepper
              label={t('bpm')}
              hint="30-90"
              value={b.bpm}
              step={1}
              min={30}
              max={90}
              onChange={(bpm) => onBall(vi, { bpm })}
            />
            <Stepper
              label={t('reps')}
              value={b.reps}
              step={1}
              min={1}
              max={200}
              onChange={(reps) => onBall(vi, { reps })}
            />
          </div>
          <div className="variant-actions">
            <button className="btn btn-ghost" disabled={!connected || !step.active} onClick={() => onTest(b)}>
              {t('testBall')}
            </button>
            <button className="btn btn-ghost" onClick={() => onAddVariant(vi)}>
              {t('addVariant')}
            </button>
            <button
              className="btn btn-ghost"
              style={{ color: 'var(--danger)' }}
              disabled={!canDelete}
              onClick={() => onDelete(vi)}
            >
              {t('delete')}
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}
