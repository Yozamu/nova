import type { Rotation } from '../protocol/physics';

/** One ball as the user edits it. */
export interface Ball {
  speed: number; // 0..10, 0.5 steps
  spin: number; // 0..maxSpinFor(speed), 0.5 steps
  rotation: Rotation;
  height: number; // -50..100
  drop: number; // -10 (left) .. 10 (right)
  bpm: number; // 30..90 balls per minute
  reps: number; // 1..200 balls of this kind in a row
  /**
   * Exact robot values, only for factory presets or old CSV files whose values do not round-trip
   * through speed/spin/BPM. Dropped when the drill is saved from the editor (as the original app does).
   */
  exact?: { top: number; bottom: number; freq: number };
}

/** One position in the sequence: one ball, or several variants of which one is drawn at random. */
export interface Step {
  active: boolean;
  /** Random spread of the drop point (± value, 0.5 steps). */
  scatter: number;
  /** Random spread of the other settings, drawn on each pass (absent = no variation). */
  vary?: Vary;
  variants: Ball[];
}

/**
 * ± spread of a ball's settings. Every drawn value stays inside the editor's limits (speed 0–10,
 * spin up to the maximum for the drawn speed, height -50..100, 30–90 balls/min).
 */
export interface Vary {
  /** Length: ± height points (steps of 1). */
  height: number;
  /** ± speed (0.5 steps). */
  speed: number;
  /** ± spin (0.5 steps). */
  spin: number;
  /** Rhythm: ± balls per minute (steps of 1). */
  bpm: number;
}

export const NO_VARY: Vary = { height: 0, speed: 0, spin: 0, bpm: 0 };
export const VARY_MAX: Vary = { height: 20, speed: 2, spin: 2, bpm: 15 };

export type Level = 1 | 2 | 3;
export const LEVELS: readonly Level[] = [1, 2, 3];

export interface Drill {
  id: string;
  name: string;
  /** Factory drills keep their original key as id and can be restored. */
  builtIn: boolean;
  /** Play the steps in random order. */
  shuffle: boolean;
  /** One entry = same sequence for every level; three entries = one sequence per level. */
  levels: Step[][];
  updatedAt: string;
}

export interface Folder {
  id: string;
  name: string;
  builtIn: boolean;
  drillIds: string[];
}

export const FOLDER_IDS = {
  basic: 'basic',
  combined: 'combined',
  complex: 'complex',
} as const;

export const MAX_NAME_LENGTH = 40;
