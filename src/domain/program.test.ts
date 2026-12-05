import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProgramPlayer, type Program, type ProgramItem, type ProgramState } from './program';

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
