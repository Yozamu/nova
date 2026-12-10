/**
 * Undo/redo history of a value edited in place (the drill draft of the editor). Pure reducer, so it
 * can be used with `useReducer` and tested on its own.
 *
 * Changes that come in a burst with the same `key` (a slider being dragged, a value typed) are
 * merged into one step, so one undo puts back what was there before the gesture.
 */
export interface UndoHistory<T> {
  past: T[];
  present: T;
  future: T[];
  /** Key and time of the last change, to merge a burst of changes of the same setting. */
  lastKey: string | null;
  lastAt: number;
}

export type UndoAction<T> =
  { type: 'edit'; fn: (present: T) => T; key?: string; at: number } | { type: 'undo' } | { type: 'redo' };

/** Changes of the same setting closer than this are one step. */
export const MERGE_MS = 1200;
export const MAX_UNDO = 100;

export const initHistory = <T>(present: T): UndoHistory<T> => ({
  past: [],
  present,
  future: [],
  lastKey: null,
  lastAt: 0,
});

export function undoReducer<T>(h: UndoHistory<T>, a: UndoAction<T>): UndoHistory<T> {
  switch (a.type) {
    case 'edit': {
      const next = a.fn(h.present);
      if (next === h.present) return h;
      const merge = !!a.key && a.key === h.lastKey && a.at - h.lastAt < MERGE_MS && h.past.length > 0;
      return {
        past: merge ? h.past : [...h.past, h.present].slice(-MAX_UNDO),
        present: next,
        future: [],
        lastKey: a.key ?? null,
        lastAt: a.at,
      };
    }
    case 'undo': {
      const prev = h.past.at(-1);
      if (prev === undefined) return h;
      return {
        past: h.past.slice(0, -1),
        present: prev,
        future: [h.present, ...h.future],
        lastKey: null,
        lastAt: 0,
      };
    }
    case 'redo': {
      const [next, ...rest] = h.future;
      if (next === undefined) return h;
      return { past: [...h.past, h.present], present: next, future: rest, lastKey: null, lastAt: 0 };
    }
  }
}
