import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProgramPlayer, sortPrograms, type Program, type ProgramItem, type ProgramState } from './program';

const item = (id: string, restSeconds: number): ProgramItem => ({
  id,
  drillId: 'd-' + id,
  level: 1,
  mode: 'reps',
  reps: 3,
  timeSeconds: 60,
  pauseSeconds: 0,
  restSeconds,
});

const program: Program = {
  id: 'p',
  name: 'P',
  items: [item('a', 10), item('b', 0), item('c', 5)],
  updatedAt: '',
};

function setup(startOk = true) {
  const started: string[] = [];
  let state: ProgramState | null = null;
  const completed = vi.fn();
  const player = new ProgramPlayer({
    startDrill: (it) => {
      started.push(it.id);
      return startOk;
    },
    onChange: (s) => (state = s),
    onCompleted: completed,
  });
  return { player, started, completed, state: () => state! };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('ProgramPlayer', () => {
  it('plays drills in order with the rests in between', () => {
    const t = setup();
    t.player.start(program);
    expect(t.started).toEqual(['a']);
    t.player.onDrillFinished('completed');
    expect(t.state().phase).toBe('rest');
    expect(t.state().restRemaining).toBe(10);
    vi.advanceTimersByTime(9000);
    expect(t.started).toEqual(['a']);
    vi.advanceTimersByTime(1000);
    expect(t.started).toEqual(['a', 'b']);
    // No rest after b
    t.player.onDrillFinished('completed');
    expect(t.started).toEqual(['a', 'b', 'c']);
    t.player.onDrillFinished('completed');
    expect(t.state().phase).toBe('idle');
    expect(t.completed).toHaveBeenCalledOnce();
  });

  it('skip rest starts the next drill at once', () => {
    const t = setup();
    t.player.start(program);
    t.player.onDrillFinished('completed');
    t.player.skipRest();
    expect(t.started).toEqual(['a', 'b']);
    vi.advanceTimersByTime(20000);
    expect(t.started).toEqual(['a', 'b']);
  });

  it('a drill stopped by the user ends the program', () => {
    const t = setup();
    t.player.start(program);
    t.player.onDrillFinished('user');
    expect(t.state().phase).toBe('idle');
    expect(t.completed).not.toHaveBeenCalled();
  });

  it('stops when a drill cannot start', () => {
    const t = setup(false);
    expect(t.player.start(program)).toBe(false);
    expect(t.state().phase).toBe('idle');
  });
});

describe('program list order', () => {
  const p = (id: string, name: string, n: number, favorite = false): Program => ({
    id,
    name,
    items: Array.from({ length: n }, (_, i) => item(id + i, 0)),
    updatedAt: '',
    favorite,
  });
  const list = [p('1', 'Zeta', 3), p('2', 'alpha', 1, true), p('3', 'Beta', 2)];
  const length = (x: Program) => x.items.length;

  it('puts favorites first, then follows the chosen order', () => {
    expect(sortPrograms(list, 'manual', length).map((x) => x.id)).toEqual(['2', '1', '3']);
    expect(sortPrograms(list, 'name', length).map((x) => x.id)).toEqual(['2', '3', '1']);
    expect(sortPrograms(list, 'duration', length).map((x) => x.id)).toEqual(['2', '3', '1']);
    expect(sortPrograms(list, 'manual', length, true).map((x) => x.id)).toEqual(['2']);
  });
});
