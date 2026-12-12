import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DrillRunner, GO_DELAY_MS, type RunRecord, type RunSettings, type RunSnapshot } from './runner';
import { newStep } from './ball';
import type { Step } from './types';

const settings = (over: Partial<RunSettings> = {}): RunSettings => ({
  mode: 'reps',
  reps: 3,
  timeSeconds: 10,
  pauseSeconds: 1,
  countdownSeconds: 3,
  ...over,
});

function setup() {
  const sent: Uint8Array[] = [];
  const stops: number[] = [];
  const records: RunRecord[] = [];
  let snap: RunSnapshot | null = null;
  const runner = new DrillRunner({
    send: async (b) => void sent.push(b),
    stop: async () => void stops.push(Date.now()),
    random: () => 0,
    onChange: (s) => (snap = s),
    onFinished: (r) => records.push(r),
  });
  return { runner, sent, stops, records, snap: () => snap! };
}

const drill = { id: 'd1', name: 'Drill 1', shuffle: false };
const steps: Step[] = [newStep(), newStep()];

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('DrillRunner', () => {
  it('counts down, says GO, then sends the first pass after the GO delay', () => {
    const t = setup();
    t.runner.start(drill, steps, 1, settings());
    expect(t.snap().phase).toBe('countdown');
    expect(t.snap().countdown).toBe(3);
    vi.advanceTimersByTime(1000);
    expect(t.snap().countdown).toBe(2);
    vi.advanceTimersByTime(2000);
    expect(t.snap().countdown).toBe('GO');
    expect(t.sent).toHaveLength(0);
    vi.advanceTimersByTime(GO_DELAY_MS);
    expect(t.snap().phase).toBe('running');
    expect(t.sent).toHaveLength(1);
    expect(t.sent[0]![0]).toBe(0x81);
  });

  it('starts immediately with a 0 s countdown', () => {
    const t = setup();
    t.runner.start(drill, steps, 1, settings({ countdownSeconds: 0 }));
    expect(t.snap().phase).toBe('running');
    expect(t.sent).toHaveLength(1);
  });

  it('skip countdown starts right away', () => {
    const t = setup();
    t.runner.start(drill, steps, 1, settings());
    t.runner.skipCountdown();
    expect(t.sent).toHaveLength(1);
    vi.advanceTimersByTime(5000);
    expect(t.sent).toHaveLength(1);
  });

  it('plays the requested number of passes with the pause in between, then records the run', () => {
    const t = setup();
    t.runner.start(drill, steps, 2, settings({ countdownSeconds: 0, reps: 3, pauseSeconds: 1.5 }));
    expect(t.snap().remaining).toBe(3);
    t.runner.onRobotDone();
    vi.advanceTimersByTime(1499);
    expect(t.sent).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(t.sent).toHaveLength(2);
    expect(t.snap().remaining).toBe(2);
    t.runner.onRobotDone();
    vi.advanceTimersByTime(1500);
    expect(t.sent).toHaveLength(3);
    t.runner.onRobotDone();
    expect(t.snap().phase).toBe('idle');
    expect(t.records).toHaveLength(1);
    expect(t.records[0]).toMatchObject({
      drillId: 'd1',
      level: 2,
      passes: 3,
      balls: 6,
      endReason: 'completed',
    });
    expect(t.stops).toHaveLength(1);
  });

  it('ignores a duplicated done notification', () => {
    const t = setup();
    t.runner.start(drill, steps, 1, settings({ countdownSeconds: 0, reps: 5 }));
    t.runner.onRobotDone();
    t.runner.onRobotDone();
    vi.advanceTimersByTime(1000);
    expect(t.sent).toHaveLength(2);
  });

  it('pause sends stop and holds; resume plays a new pass at once', () => {
    const t = setup();
    t.runner.start(drill, steps, 1, settings({ countdownSeconds: 0, reps: 5 }));
    t.runner.togglePause();
    expect(t.snap().phase).toBe('paused');
    expect(t.stops).toHaveLength(1);
    t.runner.onRobotDone();
    vi.advanceTimersByTime(5000);
    expect(t.sent).toHaveLength(1);
    t.runner.togglePause();
    expect(t.sent).toHaveLength(2);
  });

  it('time mode stops when the time is over and does not count paused seconds', () => {
    const t = setup();
    t.runner.start(drill, steps, 1, settings({ countdownSeconds: 0, mode: 'time', timeSeconds: 4 }));
    vi.advanceTimersByTime(2000);
    t.runner.togglePause();
    vi.advanceTimersByTime(10_000);
    expect(t.snap().remaining).toBe(2);
    t.runner.togglePause();
    vi.advanceTimersByTime(2000);
    expect(t.snap().phase).toBe('idle');
    expect(t.records[0]!.activeSeconds).toBe(4);
    expect(t.records[0]!.endReason).toBe('completed');
  });

  it('stopping during the countdown records nothing', () => {
    const t = setup();
    t.runner.start(drill, steps, 1, settings());
    t.runner.stop('user');
    expect(t.records).toHaveLength(0);
    expect(t.snap().phase).toBe('idle');
  });

  it('a disconnect ends the run without sending stop', () => {
    const t = setup();
    t.runner.start(drill, steps, 1, settings({ countdownSeconds: 0 }));
    t.runner.stop('disconnect');
    expect(t.stops).toHaveLength(0);
    expect(t.records[0]!.endReason).toBe('disconnect');
  });

  it('test mode loops without statistics', () => {
    const t = setup();
    t.runner.startTest('Test', steps, false);
    for (let i = 0; i < 4; i++) {
      t.runner.onRobotDone();
      vi.advanceTimersByTime(0);
    }
    expect(t.sent).toHaveLength(5);
    t.runner.stop();
    expect(t.records).toHaveLength(0);
  });

  it('refuses a drill without active balls', () => {
    const t = setup();
    expect(t.runner.start(drill, [{ ...newStep(), active: false }], 1, settings())).toBe(false);
    expect(t.snap()).toBeNull();
  });

  it('a one-pass test stops by itself when the robot is done', () => {
    const t = setup();
    t.runner.startTest('Test', steps, false, 0, 1);
    expect(t.sent).toHaveLength(1);
    expect(t.snap()?.total).toBe(1);
    t.runner.onRobotDone();
    vi.advanceTimersByTime(5000);
    expect(t.sent).toHaveLength(1);
    expect(t.runner.isActive).toBe(false);
    expect(t.records).toHaveLength(0);
  });

  it('test mode waits the pause between passes, like the original', () => {
    const t = setup();
    t.runner.startTest('Test', steps, false, 2);
    t.runner.onRobotDone();
    vi.advanceTimersByTime(1999);
    expect(t.sent).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(t.sent).toHaveLength(2);
  });
});
