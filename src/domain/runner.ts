import { encodeSequence } from '../protocol/packets';
import { buildSequence, hasActiveSteps, type PassBall, type RandomFn } from './sequence';
import { forPass, type Adjust } from './adjust';
import type { Level, Step } from './types';

export type RunMode = 'reps' | 'time';

export interface RunSettings {
  mode: RunMode;
  /** Number of passes through the drill (reps mode). */
  reps: number;
  /** Duration in seconds (time mode). */
  timeSeconds: number;
  /** Pause between two passes, 0–5 s. */
  pauseSeconds: number;
  /** Countdown before the drill starts, 0–5 s. */
  countdownSeconds: number;
}

export type RunPhase = 'idle' | 'countdown' | 'running' | 'paused';

export interface RunSnapshot {
  phase: RunPhase;
  test: boolean;
  drillId: string | null;
  drillName: string;
  mode: RunMode;
  /** Countdown value, or "GO" once it reaches zero. */
  countdown: number | 'GO' | null;
  /** Remaining passes (reps mode) or remaining seconds (time mode). */
  remaining: number;
  /** Total passes or seconds, for the progress ring. */
  total: number;
  ballsThrown: number;
  /** Number of the pass being played (1-based, 0 before the first). */
  pass: number;
  /** Balls of the current pass, in the order drawn. */
  played: PassBall[];
}

export type EndReason = 'completed' | 'user' | 'disconnect';

export interface RunRecord {
  drillId: string;
  drillName: string;
  level: Level;
  mode: RunMode;
  startedAt: string;
  endedAt: string;
  /** Time the robot was really playing (pauses excluded). */
  activeSeconds: number;
  balls: number;
  passes: number;
  endReason: EndReason;
}

export interface RunnerDeps {
  send(bytes: Uint8Array): Promise<void>;
  /** Stop command to the robot (also used to pause, like the original app). */
  stop(): Promise<void>;
  random?: RandomFn;
  /** Read before each pass, so a change of intensity applies from the next pass. */
  getAdjust?: () => Adjust;
  now?: () => number;
  onChange(snapshot: RunSnapshot): void;
  onFinished?(record: RunRecord): void;
  log?(message: string): void;
}

const IDLE: RunSnapshot = {
  phase: 'idle',
  test: false,
  drillId: null,
  drillName: '',
  mode: 'reps',
  countdown: null,
  remaining: 0,
  total: 0,
  ballsThrown: 0,
  pass: 0,
  played: [],
};

/** Delay between "GO" and the first ball, as in the original app. */
export const GO_DELAY_MS = 800;

/**
 * Plays a drill: countdown, passes in reps or time mode, pause/resume, stop.
 * Same timing rules as the original runner; the robot's "done" notification drives the next pass.
 */
export class DrillRunner {
  private snap: RunSnapshot = { ...IDLE };
  private steps: Step[] = [];
  private shuffle = false;
  private settings: RunSettings | null = null;
  private level: Level = 1;
  private passesStarted = 0;
  private startedAt = 0;
  private activeSince = 0;
  private activeMs = 0;
  private begun = false;
  private testPauseSeconds = 0;
  /** Passes played by an editor test before it stops by itself (0: until stopped). */
  private testPasses = 0;

  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private goTimer: ReturnType<typeof setTimeout> | null = null;
  private clockTimer: ReturnType<typeof setInterval> | null = null;
  private pauseTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly deps: RunnerDeps) {}

  get snapshot(): RunSnapshot {
    return this.snap;
  }

  get isActive(): boolean {
    return this.snap.phase !== 'idle';
  }

  /** Starts a drill. Returns false when it has no active ball. */
  start(
    drill: { id: string; name: string; shuffle: boolean },
    steps: Step[],
    level: Level,
    settings: RunSettings,
  ): boolean {
    if (this.isActive) this.stop('user');
    if (!hasActiveSteps(steps)) return false;
    this.steps = steps;
    this.shuffle = drill.shuffle;
    this.settings = { ...settings };
    this.level = level;
    this.resetCounters();
    this.update({
      ...IDLE,
      drillId: drill.id,
      drillName: drill.name,
      mode: settings.mode,
      phase: 'countdown',
      countdown: settings.countdownSeconds,
    });

    if (settings.countdownSeconds <= 0) {
      this.update({ countdown: 'GO' });
      this.begin();
      return true;
    }
    let count = settings.countdownSeconds;
    this.countdownTimer = setInterval(() => {
      count--;
      if (count > 0) {
        this.update({ countdown: count });
      } else {
        this.clear('countdown');
        this.update({ countdown: 'GO' });
        this.goTimer = setTimeout(() => this.begin(), GO_DELAY_MS);
      }
    }, 1000);
    return true;
  }

  /**
   * Editor test: plays the sequence with no countdown and no statistics, `passes` times
   * (one pass: each active ball once, with its repetitions), or until stopped when 0.
   */
  startTest(name: string, steps: Step[], shuffle: boolean, pauseSeconds = 0, passes = 0): boolean {
    if (this.isActive) this.stop('user');
    if (!hasActiveSteps(steps)) return false;
    this.steps = steps;
    this.shuffle = shuffle;
    this.settings = null;
    this.testPauseSeconds = pauseSeconds;
    this.testPasses = Math.max(0, Math.floor(passes));
    this.resetCounters();
    this.update({ ...IDLE, phase: 'running', test: true, drillName: name, total: this.testPasses });
    void this.runPass();
    return true;
  }

  /** Tap on the countdown: start right away. */
  skipCountdown(): void {
    if (this.snap.phase !== 'countdown' || this.begun) return;
    this.clear('countdown');
    this.clear('go');
    this.update({ countdown: 'GO' });
    this.begin();
  }

  togglePause(): void {
    if (this.snap.phase === 'running' && !this.snap.test) {
      this.stopActiveClock();
      this.clear('pause');
      this.update({ phase: 'paused' });
      void this.deps.stop();
    } else if (this.snap.phase === 'paused') {
      this.update({ phase: 'running' });
      this.startActiveClock();
      void this.runPass();
    }
  }

  /** Called when the robot reports that it finished the sequence. */
  onRobotDone(): void {
    if (this.snap.phase !== 'running') return;
    const s = this.settings;
    const lastTestPass = this.snap.test && this.testPasses > 0 && this.passesStarted >= this.testPasses;
    if (lastTestPass || (!this.snap.test && s?.mode === 'reps' && this.passesStarted >= this.snap.total)) {
      this.stop('completed');
      return;
    }
    const pauseMs = (s ? s.pauseSeconds : this.testPauseSeconds) * 1000;
    // A repeated "done" notification must not schedule a second pass.
    this.clear('pause');
    this.pauseTimer = setTimeout(() => {
      this.pauseTimer = null;
      if (this.snap.phase === 'running') void this.runPass();
    }, pauseMs);
  }

  stop(reason: EndReason = 'user'): void {
    if (!this.isActive) return;
    this.stopActiveClock();
    for (const t of ['countdown', 'go', 'clock', 'pause'] as const) this.clear(t);
    const wasTest = this.snap.test;
    const record = this.begun && !wasTest ? this.buildRecord(reason) : null;
    this.update({ ...IDLE });
    if (reason !== 'disconnect') void this.deps.stop();
    if (record) this.deps.onFinished?.(record);
  }

  private begin() {
    const s = this.settings!;
    this.goTimer = null;
    this.begun = true;
    this.startedAt = this.now();
    this.update({ phase: 'running', countdown: null });
    this.startActiveClock();
    if (s.mode === 'time') {
      const total = Math.max(1, Math.floor(s.timeSeconds));
      this.update({ remaining: total, total });
      this.clockTimer = setInterval(() => {
        if (this.snap.phase !== 'running') return;
        const remaining = this.snap.remaining - 1;
        this.update({ remaining });
        if (remaining <= 0) this.stop('completed');
      }, 1000);
    } else {
      const total = Math.max(1, Math.floor(s.reps) || 1);
      this.update({ remaining: total, total });
    }
    void this.runPass();
  }

  private async runPass() {
    if (this.snap.phase !== 'running') return;
    if (!this.snap.test && this.settings?.mode === 'reps') {
      this.update({ remaining: this.snap.total - this.passesStarted });
      this.passesStarted++;
    } else {
      this.passesStarted++;
    }
    const adjust = this.deps.getAdjust?.();
    const { balls, played, ballsThrown } = buildSequence(
      this.steps,
      this.shuffle,
      this.deps.random ?? Math.random,
      // The progression starts from the second pass; the editor's test loop is never ramped.
      adjust && forPass(adjust, this.snap.test ? 0 : this.passesStarted - 1),
    );
    this.update({
      pass: this.passesStarted,
      played,
      ballsThrown: this.snap.test ? this.snap.ballsThrown : this.snap.ballsThrown + ballsThrown,
    });
    try {
      await this.deps.send(encodeSequence(balls));
    } catch (e) {
      this.deps.log?.('Send failed: ' + (e instanceof Error ? e.message : String(e)));
    }
  }

  private buildRecord(endReason: EndReason): RunRecord {
    const s = this.settings!;
    return {
      drillId: this.snap.drillId ?? '',
      drillName: this.snap.drillName,
      level: this.level,
      mode: s.mode,
      startedAt: new Date(this.startedAt).toISOString(),
      endedAt: new Date(this.now()).toISOString(),
      activeSeconds: Math.round(this.activeMs / 100) / 10,
      balls: this.snap.ballsThrown,
      passes: this.passesStarted,
      endReason,
    };
  }

  private resetCounters() {
    this.passesStarted = 0;
    this.activeMs = 0;
    this.activeSince = 0;
    this.begun = false;
  }

  private startActiveClock() {
    if (!this.snap.test && !this.activeSince) this.activeSince = this.now();
  }

  private stopActiveClock() {
    if (!this.activeSince) return;
    this.activeMs += this.now() - this.activeSince;
    this.activeSince = 0;
  }

  private now() {
    return (this.deps.now ?? Date.now)();
  }

  private clear(which: 'countdown' | 'go' | 'clock' | 'pause') {
    switch (which) {
      case 'countdown':
        if (this.countdownTimer) clearInterval(this.countdownTimer);
        this.countdownTimer = null;
        break;
      case 'go':
        if (this.goTimer) clearTimeout(this.goTimer);
        this.goTimer = null;
        break;
      case 'clock':
        if (this.clockTimer) clearInterval(this.clockTimer);
        this.clockTimer = null;
        break;
      case 'pause':
        if (this.pauseTimer) clearTimeout(this.pauseTimer);
        this.pauseTimer = null;
        break;
    }
  }

  private update(patch: Partial<RunSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    this.deps.onChange(this.snap);
  }
}
