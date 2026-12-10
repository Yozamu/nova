import { describe, expect, it } from 'vitest';
import { initHistory, MERGE_MS, undoReducer, type UndoAction, type UndoHistory } from './undoHistory';

const run = (h: UndoHistory<number>, ...actions: UndoAction<number>[]) => actions.reduce(undoReducer, h);
const set = (v: number, at = 0, key?: string): UndoAction<number> => ({ type: 'edit', fn: () => v, at, key });

describe('undo history', () => {
  it('undoes and redoes each change', () => {
    let h = run(initHistory(0), set(1), set(2));
    h = run(h, { type: 'undo' });
    expect(h.present).toBe(1);
    h = run(h, { type: 'undo' }, { type: 'undo' });
    expect(h.present).toBe(0);
    h = run(h, { type: 'redo' });
    expect(h.present).toBe(1);
    expect(run(h, set(5)).future).toEqual([]);
  });

  it('merges a burst of changes of the same setting into one step', () => {
    const h = run(initHistory(0), set(1, 0, 'speed'), set(2, 100, 'speed'), set(3, 200, 'speed'));
    expect(h.present).toBe(3);
    expect(run(h, { type: 'undo' }).present).toBe(0);
  });

  it('keeps separate steps for other settings or after a pause', () => {
    const other = run(initHistory(0), set(1, 0, 'speed'), set(2, 100, 'spin'));
    expect(run(other, { type: 'undo' }).present).toBe(1);
    const later = run(initHistory(0), set(1, 0, 'speed'), set(2, MERGE_MS + 1, 'speed'));
    expect(run(later, { type: 'undo' }).present).toBe(1);
  });

  it('ignores changes that change nothing', () => {
    const h = initHistory(0);
    expect(undoReducer(h, { type: 'edit', fn: (v) => v, at: 0 })).toBe(h);
  });
});
