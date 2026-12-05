import { ballFromWire } from './ball';
import type { Drill, Folder, Step } from './types';

/** Factory presets, in raw robot values, copied from the original app (legacy/js/constants.js). */
type Raw = readonly [top: number, bottom: number, height: number, drop: number, freq: number, reps: number];

const PUSH_B: Raw = [1547, 2915, 50, -5, 10, 1];
const PUSH_F: Raw = [1547, 2915, 50, 5, 10, 1];
const DRIVE_B: Raw = [3545, 2177, 50, -5, 40, 1];
const DRIVE_F: Raw = [3545, 2177, 50, 5, 40, 1];
const LOOP_B: Raw = [1520, 3572, 50, -5, 10, 1];
const LOOP_F: Raw = [1520, 3572, 50, 5, 10, 1];

type RawDrill = { levels: [Raw[], Raw[], Raw[]]; random?: boolean };

function same(balls: Raw[], random = false): RawDrill {
  return { levels: [balls, balls, balls], random };
}

/** Factory drills: id → one raw ball list per level, plus the random flag. */
export const FACTORY_RAW: Record<string, RawDrill> = {
  'push(b)': { levels: [[PUSH_B], [[1205, 3257, 50, -5, 20, 1]], [[863, 3599, 50, -5, 30, 1]]] },
  'push(f)': { levels: [[PUSH_F], [[1205, 3257, 50, 5, 20, 1]], [[863, 3599, 50, 5, 30, 1]]] },
  'drive(b)': { levels: [[DRIVE_B], [[3545, 2177, 50, -5, 50, 1]], [[3545, 2177, 50, -5, 70, 1]]] },
  'drive(f)': { levels: [[DRIVE_F], [[3545, 2177, 50, 5, 50, 1]], [[3545, 2177, 50, 5, 70, 1]]] },
  'loop(f)': { levels: [[LOOP_F], [[1178, 3914, 50, 5, 20, 1]], [[836, 4256, 50, 5, 30, 1]]] },
  'loop(b)': { levels: [[LOOP_B], [[1178, 3914, 50, -5, 20, 1]], [[836, 4256, 50, -5, 30, 1]]] },

  'loop(b)-drive(b)': same([LOOP_B, DRIVE_B]),
  'loop(f)-drive(f)': same([LOOP_F, DRIVE_F]),
  'drive(f)-drive(b)': same([DRIVE_F, DRIVE_B]),
  'push(f)-drive(f)': same([PUSH_F, DRIVE_F]),
  'push(b)-loop(b)': same([PUSH_B, LOOP_B]),
  'loop(f)-drive(b)': same([LOOP_F, DRIVE_B]),
  'push(f)-loop(b)': same([PUSH_F, LOOP_B]),
  'drive(f)-drive(f)': same([DRIVE_F, DRIVE_F]),
  'push(b)-loop(f)': same([PUSH_B, LOOP_F]),
  'push(f)-loop(f)': same([PUSH_F, LOOP_F]),
  'loop(f)-loop(f)': same([LOOP_F, LOOP_F]),
  'loop(b)-drive(f)': same([LOOP_B, DRIVE_F]),

  'push(b)-loop(f)-drive(b)': same([PUSH_B, LOOP_F, DRIVE_B]),
  'push(f)-loop(b)-drive(f)': same([PUSH_F, LOOP_B, DRIVE_F]),
  'loop(f)-drive(f)-drive(b)': same([LOOP_F, DRIVE_F, DRIVE_B]),
  'loop(b)-drive(f)-drive(b)': same([LOOP_B, DRIVE_F, DRIVE_B]),
  'drive(f)-drive(f)-drive(f)': same([DRIVE_F, DRIVE_F, DRIVE_F]),
  'push(f)-loop(f)-drive(f)': same([PUSH_F, LOOP_F, DRIVE_F]),
  'push(b)-loop(b)-drive(b)': same([PUSH_B, LOOP_B, DRIVE_B]),
  'push(f)-loop(b)-drive(b)': same([PUSH_F, LOOP_B, DRIVE_B]),
  'loop(f)-drive(b)-drive(f)': same([LOOP_F, DRIVE_B, DRIVE_F]),
  'loop(b)-drive(b)-drive(f)': same([LOOP_B, DRIVE_B, DRIVE_F]),
  'push(b)-loop(f)-drive(f)': same([PUSH_B, LOOP_F, DRIVE_F]),
  'push(b)-loop(b)-drive(f)': same([PUSH_B, LOOP_B, DRIVE_F]),
  'drive(b)-drive(f)-drive(f)': same([DRIVE_B, DRIVE_F, DRIVE_F]),

  'random-drive': same([DRIVE_F, DRIVE_B], true),
  '23-random-drive': same([DRIVE_F, DRIVE_B, DRIVE_F], true),
  'all-random': same([PUSH_F, PUSH_B, DRIVE_F, DRIVE_B], true),
};

export const FACTORY_FOLDERS: Record<'basic' | 'combined' | 'complex', string[]> = {
  basic: ['push(b)', 'push(f)', 'drive(b)', 'drive(f)', 'loop(b)', 'loop(f)'],
  combined: [
    'loop(b)-drive(b)',
    'loop(f)-drive(f)',
    'drive(f)-drive(b)',
    'push(f)-drive(f)',
    'push(b)-loop(b)',
    'loop(f)-drive(b)',
    'push(f)-loop(b)',
    'drive(f)-drive(f)',
    'push(b)-loop(f)',
    'push(f)-loop(f)',
    'loop(f)-loop(f)',
    'loop(b)-drive(f)',
  ],
  complex: [
    'push(b)-loop(f)-drive(b)',
    'push(f)-loop(b)-drive(f)',
    'loop(f)-drive(f)-drive(b)',
    'loop(b)-drive(f)-drive(b)',
    'drive(f)-drive(f)-drive(f)',
    'push(f)-loop(f)-drive(f)',
    'push(b)-loop(b)-drive(b)',
    'push(f)-loop(b)-drive(b)',
    'loop(f)-drive(b)-drive(f)',
    'loop(b)-drive(b)-drive(f)',
    'push(b)-loop(f)-drive(f)',
    'push(b)-loop(b)-drive(f)',
    'drive(b)-drive(f)-drive(f)',
    'random-drive',
    '23-random-drive',
    'all-random',
  ],
};

/** "push(b)-loop(f)" → "Push(B) Loop(F)", like the original app. */
export const factoryName = (id: string) => id.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());

const rawToStep = ([top, bottom, height, drop, freq, reps]: Raw): Step => ({
  active: true,
  scatter: 0,
  variants: [ballFromWire({ top, bottom, height, drop, freq, reps })],
});

export function factoryDrill(id: string): Drill | null {
  const raw = FACTORY_RAW[id];
  if (!raw) return null;
  return {
    id,
    name: factoryName(id),
    builtIn: true,
    shuffle: !!raw.random,
    levels: raw.levels.map((balls) => balls.map(rawToStep)),
    updatedAt: new Date(0).toISOString(),
  };
}

export function factoryDrills(): Drill[] {
  return Object.keys(FACTORY_RAW).map((id) => factoryDrill(id)!);
}

/**
 * The original app had three fixed custom sets (A, B, C). Only the first one is created now (shown as
 * "Mine"); B and C come back when a CSV of the original app uses them, and the user can add folders.
 */
export const CUSTOM_FOLDER_IDS = ['custom-a', 'custom-b', 'custom-c'] as const;
export const LEGACY_EMPTY_SETS: Record<string, string> = { 'custom-b': 'Custom B', 'custom-c': 'Custom C' };

export function defaultFolders(): Folder[] {
  return [
    { id: 'basic', name: 'Basic', builtIn: true, drillIds: [...FACTORY_FOLDERS.basic] },
    { id: 'combined', name: 'Combined', builtIn: true, drillIds: [...FACTORY_FOLDERS.combined] },
    { id: 'complex', name: 'Complex', builtIn: true, drillIds: [...FACTORY_FOLDERS.complex] },
    { id: 'custom-a', name: 'Custom A', builtIn: false, drillIds: [] },
  ];
}
