import { useEffect, useRef, useState, type ReactNode } from 'react';
import { create } from 'zustand';
import { useT } from '../i18n';
import { useBack } from '../app/back';

/**
 * In-app dialogs replacing window.confirm / prompt (which look out of place, and are blocked in some
 * WebViews). Call `confirmDialog`, `promptDialog` or `chooseDialog` and await the answer.
 */
type Pending =
  | {
      kind: 'confirm';
      title?: string;
      message: string;
      confirmLabel?: string;
      danger?: boolean;
      resolve: (v: boolean) => void;
    }
  | {
      kind: 'prompt';
      title: string;
      initial: string;
      placeholder?: string;
      validate?: (v: string) => string | null;
      resolve: (v: string | null) => void;
    }
  | { kind: 'choose'; title?: string; options: ChooseOption[]; resolve: (v: string | null) => void };

export interface ChooseOption {
  value: string;
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  right?: string;
}

const useDialogs = create<{ queue: Pending[] }>(() => ({ queue: [] }));

function push(p: Pending) {
  useDialogs.setState((s) => ({ queue: [...s.queue, p] }));
}
function pop() {
  useDialogs.setState((s) => ({ queue: s.queue.slice(1) }));
}

export function confirmDialog(opts: {
  title?: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}) {
  return new Promise<boolean>((resolve) => push({ kind: 'confirm', ...opts, resolve }));
}

export function promptDialog(opts: {
  title: string;
  initial?: string;
  placeholder?: string;
  validate?: (v: string) => string | null;
}) {
  return new Promise<string | null>((resolve) => push({ kind: 'prompt', initial: '', ...opts, resolve }));
}

export function chooseDialog(opts: { title?: string; options: ChooseOption[] }) {
  return new Promise<string | null>((resolve) => push({ kind: 'choose', ...opts, resolve }));
}

export function DialogHost() {
  const current = useDialogs((s) => s.queue[0]);
  if (!current) return null;
  if (current.kind === 'confirm') return <ConfirmView d={current} />;
  if (current.kind === 'prompt') return <PromptView d={current} />;
  return <ChooseView d={current} />;
}

function ConfirmView({ d }: { d: Extract<Pending, { kind: 'confirm' }> }) {
  const t = useT();
  const answer = (v: boolean) => {
    pop();
    d.resolve(v);
  };
  useBack(true, () => answer(false));
  return (
    <div className="overlay" onClick={() => answer(false)}>
      <div className="modal" role="alertdialog" aria-modal onClick={(e) => e.stopPropagation()}>
        {d.title && <h2>{d.title}</h2>}
        <p>{d.message}</p>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={() => answer(false)}>
            {t('cancel')}
          </button>
          <button
            className={`btn ${d.danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={() => answer(true)}
            autoFocus
          >
            {d.confirmLabel ?? t('confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}

function PromptView({ d }: { d: Extract<Pending, { kind: 'prompt' }> }) {
  const t = useT();
  const [value, setValue] = useState(d.initial);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  const close = (v: string | null) => {
    pop();
    d.resolve(v);
  };
  const submit = () => {
    const err = d.validate?.(value) ?? null;
    if (err) setError(err);
    else close(value);
  };
  useBack(true, () => close(null));
  return (
    <div className="overlay" onClick={() => close(null)}>
      <form
        className="modal"
        role="dialog"
        aria-modal
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h2>{d.title}</h2>
        <input
          ref={input}
          type="text"
          value={value}
          placeholder={d.placeholder}
          maxLength={60}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
          }}
        />
        {error && <div className="conn-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={() => close(null)}>
            {t('cancel')}
          </button>
          <button type="submit" className="btn btn-primary">
            {t('ok')}
          </button>
        </div>
      </form>
    </div>
  );
}

function ChooseView({ d }: { d: Extract<Pending, { kind: 'choose' }> }) {
  const t = useT();
  const close = (v: string | null) => {
    pop();
    d.resolve(v);
  };
  useBack(true, () => close(null));
  return (
    <div className="overlay sheet-overlay" onClick={() => close(null)}>
      <div className="sheet" role="dialog" aria-modal onClick={(e) => e.stopPropagation()}>
        {d.title && <div className="sheet-title">{d.title}</div>}
        {d.options.map((o) => (
          <button
            key={o.value}
            className={`sheet-item${o.danger ? ' danger' : ''}`}
            onClick={() => close(o.value)}
          >
            {o.icon}
            <span>{o.label}</span>
            {o.right && <span className="right">{o.right}</span>}
          </button>
        ))}
        <button className="sheet-item" onClick={() => close(null)}>
          <span className="muted">{t('cancel')}</span>
        </button>
      </div>
    </div>
  );
}
