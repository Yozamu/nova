import type { RunMode } from './runner';
import type { Level } from './types';

/** A training program: drills played one after the other, with a rest in between. */
export interface ProgramItem {
  id: string;
  drillId: string;
  level: Level;
  mode: RunMode;
  reps: number;
  timeSeconds: number;
  pauseSeconds: number;
  /** Rest after this drill, before the next one. */
  restSeconds: number;
}

export interface Program {
  id: string;
  name: string;
  items: ProgramItem[];
  updatedAt: string;
  favorite?: boolean;
}

export const PROGRAM_SORTS = ['manual', 'name', 'duration'] as const;
export type ProgramSort = (typeof PROGRAM_SORTS)[number];

/**
 * Programs as listed: favorites first, then in the chosen order ("manual" keeps the creation order).
 * `duration` gives the estimated length of a program, in seconds.
 */
export function sortPrograms(
  programs: Program[],
  sort: ProgramSort,
  duration: (p: Program) => number,
  favoritesOnly = false,
): Program[] {
  const list = programs.filter((p) => !favoritesOnly || p.favorite);
  const order = new Map(programs.map((p, i) => [p.id, i]));
  return [...list].sort((a, b) => {
    if (!!a.favorite !== !!b.favorite) return a.favorite ? -1 : 1;
    if (sort === 'name') return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    if (sort === 'duration') return duration(a) - duration(b);
    return order.get(a.id)! - order.get(b.id)!;
  });
}

export type ProgramPhase = 'idle' | 'drill' | 'rest';

export interface ProgramState {
  phase: ProgramPhase;
  programId: string | null;
  programName: string;
  index: number;
  count: number;
  /** Rest countdown, in seconds. */
  restRemaining: number;
  restTotal: number;
}

export const IDLE_PROGRAM: ProgramState = {
  phase: 'idle',
  programId: null,
  programName: '',
  index: 0,
  count: 0,
  restRemaining: 0,
  restTotal: 0,
};

export interface ProgramDeps {
  /** Starts one drill of the program; false if it cannot be played (deleted, no active ball…). */
  startDrill(item: ProgramItem): boolean;
  onChange(state: ProgramState): void;
  /** The whole program went to the end. */
  onCompleted?(program: Program): void;
}

/**
 * Plays a program by driving the drill runner: start a drill, wait for it to complete, rest, next.
 * A drill stopped by the user or by a disconnection ends the program.
 */
export class ProgramPlayer {
  private state: ProgramState = { ...IDLE_PROGRAM };
  private program: Program | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly deps: ProgramDeps) {}

  get snapshot() {
    return this.state;
  }

  get isActive() {
    return this.state.phase !== 'idle';
  }

  start(program: Program): boolean {
    this.stop();
    if (program.items.length === 0) return false;
    this.program = program;
    this.update({
      ...IDLE_PROGRAM,
      programId: program.id,
      programName: program.name,
      count: program.items.length,
    });
    return this.play(0);
  }

  /** Called when the drill runner records the end of a drill. */
  onDrillFinished(endReason: 'completed' | 'user' | 'disconnect'): void {
    if (this.state.phase !== 'drill' || !this.program) return;
    if (endReason !== 'completed') return this.stop();
    const item = this.program.items[this.state.index]!;
    const next = this.state.index + 1;
    if (next >= this.program.items.length) {
      const done = this.program;
      this.stop();
      this.deps.onCompleted?.(done);
      return;
    }
    if (item.restSeconds <= 0) {
      this.play(next);
      return;
    }
    this.update({ phase: 'rest', restRemaining: item.restSeconds, restTotal: item.restSeconds, index: next });
    this.timer = setInterval(() => {
      const remaining = this.state.restRemaining - 1;
      if (remaining > 0) this.update({ restRemaining: remaining });
      else this.skipRest();
    }, 1000);
  }

  /** Ends the rest now and starts the next drill. */
  skipRest(): void {
    if (this.state.phase !== 'rest') return;
    this.clearTimer();
    this.play(this.state.index);
  }

  stop(): void {
    this.clearTimer();
    this.program = null;
    if (this.state.phase !== 'idle') this.update({ ...IDLE_PROGRAM });
  }

  /** The item currently played, or the next one during a rest. */
  get currentItem(): ProgramItem | null {
    return this.program?.items[this.state.index] ?? null;
  }

  private play(index: number): boolean {
    const item = this.program?.items[index];
    if (!item) {
      this.stop();
      return false;
    }
    this.update({ phase: 'drill', index, restRemaining: 0, restTotal: 0 });
    if (!this.deps.startDrill(item)) {
      this.stop();
      return false;
    }
    return true;
  }

  private clearTimer() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private update(patch: Partial<ProgramState>) {
    this.state = { ...this.state, ...patch };
    this.deps.onChange(this.state);
  }
}

export const programDuration = (p: Program, secondsPerPass = 4) =>
  p.items.reduce(
    (n, it) => n + (it.mode === 'time' ? it.timeSeconds : it.reps * secondsPerPass) + it.restSeconds,
    0,
  );
