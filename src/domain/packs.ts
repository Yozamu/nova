import { makeLevels, normalizeStep } from './ball';
import type { Library } from './library';
import type { Program, ProgramItem } from './program';
import type { Language } from './settings';
import type { Ball, Drill, Folder, Step, Vary } from './types';

/**
 * "Sparring" pack: drills that feel like playing a person rather than a machine (irregular rhythm,
 * unpredictable choices among variants, spin changes, points with a start). Installed once as ordinary
 * custom content in its own folder, so the factory folders and "Mine" stay as they are.
 * Drills are written for a right-hander (− = backhand); left-handed mode mirrors them.
 */
export const SPARRING_PACK = 'sparring';
export const SPARRING_FOLDER: Pick<Folder, 'id' | 'name'> = { id: 'sparring', name: 'Sparring' };

type Name = Record<Language, string>;

/** One ball: spin > 0 is topspin, < 0 backspin, 0 no spin. */
function b(speed: number, spin: number, height: number, drop: number, bpm: number): Ball {
  return { speed, spin: Math.abs(spin), rotation: spin > 0 ? 'top' : 'back', height, drop, bpm, reps: 1 };
}

/** One step (or `times` identical steps), each pass drawing one of the variants. */
function st(variants: Ball[], opts: { scatter?: number; vary?: Partial<Vary>; times?: number } = {}): Step[] {
  const step: Step = { active: true, scatter: opts.scatter ?? 0, variants };
  if (opts.vary) step.vary = { height: 0, speed: 0, spin: 0, bpm: 0, ...opts.vary };
  return Array.from({ length: opts.times ?? 1 }, () => structuredClone(step));
}

interface PackDrill {
  key: string;
  name: Name;
  steps: Step[];
  /** Three levels built from the steps (+15 % and +30 % cadence). */
  levels?: boolean;
}

// A short ball: slow with backspin (the factory presets never go below speed 2, to check on the robot).
const short = (drop: number, bpm: number) => b(1.5, -3, 50, drop, bpm);

const DRILLS: PackDrill[] = [
  {
    key: 'pusher',
    name: { fr: 'Le pousseur patient', en: 'The patient pusher' },
    steps: [
      ...st([b(2, -2.5, 50, -5, 40)], { scatter: 2, vary: { bpm: 5 } }),
      ...st([b(2, -2, 50, -5, 40), b(2, -2, 50, 4, 40)], { scatter: 2, vary: { bpm: 5 } }),
      // The attack comes on ball 3 (one time in three) or 4.
      ...st([b(2, -2, 50, -3, 42), b(2, -2, 50, 3, 42), b(4, 2, 45, 6, 42)], {
        scatter: 1,
        vary: { bpm: 5 },
      }),
      ...st([b(4.5, 2, 45, -7, 45), b(4.5, 2, 45, 7, 45), b(4, 2, 45, 1, 45)], {
        vary: { speed: 0.5, bpm: 5 },
      }),
    ],
  },
  {
    key: 'blocker',
    name: { fr: 'Le bloqueur', en: 'The blocker' },
    levels: true,
    steps: st([b(4.5, 1, 40, -7, 58), b(4.5, 1, 40, -3, 58), b(4.5, 1, 40, 2, 58), b(4.5, 1, 40, 7, 58)], {
      vary: { speed: 0.5, bpm: 8 },
      times: 6,
    }),
  },
  {
    key: 'chopper',
    name: { fr: 'Le défenseur', en: 'The chopper' },
    steps: [
      // Same chop, different spin, and now and then a ball with (almost) no spin.
      ...st([b(3, -6, 60, -5, 38), b(3, -6, 60, 5, 38), b(3, 0, 60, -2, 38)], {
        scatter: 2,
        vary: { spin: 2, height: 10 },
        times: 4,
      }),
      ...st([b(3, -6, 60, -5, 38), b(3, -6, 60, 5, 38), b(4, 3, 50, 6, 45)], {
        scatter: 2,
        vary: { spin: 2 },
      }),
    ],
  },
  {
    key: 'looper',
    name: { fr: 'Le lifteur', en: 'The looper' },
    levels: true,
    steps: st([b(4.5, 6, 65, -6, 48), b(4.5, 6, 65, 6, 48), b(4.5, 6, 65, 1, 48)], {
      scatter: 2,
      vary: { speed: 1, spin: 1.5, bpm: 6 },
      times: 5,
    }),
  },
  {
    key: 'sunday',
    name: { fr: 'Le partenaire du dimanche', en: 'The Sunday partner' },
    steps: st([b(2.5, 1, 70, 0, 45)], {
      scatter: 7,
      vary: { height: 15, speed: 1, spin: 1, bpm: 10 },
      times: 4,
    }),
  },
  {
    key: 'allrounder',
    name: { fr: 'Le joueur complet', en: 'The all-rounder' },
    levels: true,
    steps: [
      ...st([b(2, -2.5, 50, -5, 40), short(2, 40), b(3.5, 3, 50, -6, 40)], { scatter: 1 }),
      ...st(
        [
          b(3.5, 3, 50, -6, 50),
          b(3.5, 3, 50, 6, 50),
          b(4.5, 6, 65, 1, 50),
          b(4.5, 1, 40, -3, 50),
          b(3, -5, 60, 4, 50),
        ],
        { scatter: 2, vary: { speed: 1, spin: 1, bpm: 6 }, times: 4 },
      ),
    ],
  },
  {
    key: 'my-serve',
    name: { fr: 'Mon service, sa remise', en: 'My serve, their return' },
    steps: [
      ...st([b(2.5, -3, 50, -6, 40), short(3, 40), b(3, 2, 50, 5, 40)]),
      ...st([b(3.5, 3, 50, -5, 50), b(3.5, 3, 50, 5, 50)], {
        scatter: 3,
        vary: { speed: 0.5, bpm: 6 },
        times: 2,
      }),
    ],
  },
  {
    key: 'their-serve',
    name: { fr: 'Son service, ma remise', en: 'Their serve, my return' },
    steps: [
      ...st([short(-3, 40), short(0, 40), short(3, 40), b(3.5, 1, 45, -7, 40)]),
      ...st([b(2.5, -2.5, 50, -5, 45), b(4, 3, 50, 5, 45), b(4, 3, 50, -6, 45)]),
      ...st([b(3.5, 3, 50, -4, 50), b(3.5, 3, 50, 5, 50)], { scatter: 3, vary: { bpm: 6 } }),
    ],
  },
  {
    key: 'short-long',
    name: { fr: 'Court-long', en: 'Short-long' },
    levels: true,
    steps: st([short(-2, 40), short(2, 40), b(3.5, 3, 50, -6, 40), b(3.5, 3, 50, 6, 40)], {
      vary: { bpm: 6 },
      times: 4,
    }),
  },
  {
    key: 'elbow',
    name: { fr: 'Le coude', en: 'The elbow' },
    levels: true,
    steps: [
      ...st([b(4, 2, 45, -7, 52)]),
      ...st([b(4, 2, 45, 7, 52)]),
      // The elbow variant is there twice: one ball in two goes to the crossover point.
      ...st([b(4, 2, 45, -7, 52), b(4, 2, 45, 7, 52), b(4, 2, 45, 1, 52), b(4, 2, 45, 1, 52)], {
        vary: { bpm: 6 },
      }),
    ],
  },
  {
    key: 'chop-or-float',
    name: { fr: 'Coupé ou mou ?', en: 'Chop or float?' },
    steps: st([b(2, -4, 50, -3, 40), b(2, 0, 50, -3, 40), b(2, -4, 50, 4, 40), b(2, 0, 50, 4, 40)], {
      times: 4,
    }),
  },
  {
    key: 'smash',
    name: { fr: 'Fête du smash', en: 'Smash party' },
    steps: st([b(3, 3, 85, -5, 34), b(3, 3, 85, 0, 34), b(3, 3, 85, 5, 34)], {
      vary: { height: 5 },
      times: 6,
    }),
  },
  {
    key: 'chaos',
    name: { fr: 'Chaos 60 s', en: 'Chaos 60 s' },
    levels: true,
    steps: st(
      [
        b(2, -2, 50, -5, 48),
        b(2, -2, 50, 5, 48),
        b(3, 2, 50, -5, 48),
        b(3, 2, 50, 5, 48),
        short(0, 48),
        b(4.5, 5, 60, 1, 48),
      ],
      { scatter: 2, vary: { speed: 1, spin: 1, bpm: 8 }, times: 6 },
    ),
  },
];

export const sparringDrillId = (key: string) => `sparring-${key}`;

type Item = [key: string, mode: 'reps' | 'time', amount: number, pauseSeconds: number, restSeconds: number];

const PROGRAMS: { key: string; name: Name; items: Item[] }[] = [
  {
    // 11 passes = 11 points = one set against each opponent.
    key: 'friendly-match',
    name: { fr: 'Match amical', en: 'Friendly match' },
    items: [
      ['sunday', 'time', 180, 0, 60],
      ['pusher', 'reps', 11, 3, 60],
      ['looper', 'reps', 11, 2, 60],
      ['chopper', 'reps', 11, 3, 60],
      ['allrounder', 'reps', 11, 3, 0],
    ],
  },
  {
    key: 'first-balls',
    name: { fr: 'Premières balles', en: 'First balls' },
    items: [
      ['my-serve', 'reps', 11, 5, 45],
      ['their-serve', 'reps', 11, 5, 45],
      ['short-long', 'time', 180, 2, 45],
      ['elbow', 'time', 180, 2, 0],
    ],
  },
  {
    key: 'easy',
    name: { fr: 'Détente', en: 'Easy session' },
    items: [
      ['sunday', 'time', 240, 0, 30],
      ['chop-or-float', 'time', 120, 0, 30],
      ['smash', 'time', 120, 2, 30],
      ['sunday', 'time', 120, 0, 0],
    ],
  },
];

export function sparringDrills(lang: Language): Drill[] {
  const updatedAt = new Date().toISOString();
  return DRILLS.map((d) => {
    const steps = d.steps.map(normalizeStep);
    return {
      id: sparringDrillId(d.key),
      name: d.name[lang],
      builtIn: false,
      shuffle: false,
      levels: d.levels ? makeLevels(steps) : [steps],
      updatedAt,
    };
  });
}

export function sparringPrograms(lang: Language): Program[] {
  const updatedAt = new Date().toISOString();
  return PROGRAMS.map((p) => ({
    id: `sparring-${p.key}`,
    name: p.name[lang],
    updatedAt,
    items: p.items.map(([key, mode, amount, pauseSeconds, restSeconds], i): ProgramItem => ({
      id: `sparring-${p.key}-${i + 1}`,
      drillId: sparringDrillId(key),
      level: 1,
      mode,
      reps: mode === 'reps' ? amount : 10,
      timeSeconds: mode === 'time' ? amount : 60,
      pauseSeconds,
      restSeconds,
    })),
  }));
}

/**
 * Adds what is missing of the pack: its folder (last), its drills and its programs. Drills and programs
 * still there, edited or not, are kept as they are. `added` counts the drills and programs put back.
 */
export function installSparring(
  lib: Library,
  programs: Program[],
  lang: Language,
): { lib: Library; programs: Program[]; added: number } {
  const missing = sparringDrills(lang).filter((d) => !lib.drills[d.id]);
  const newPrograms = sparringPrograms(lang).filter((p) => !programs.some((x) => x.id === p.id));
  if (!missing.length && !newPrograms.length) return { lib, programs, added: 0 };

  const drills = { ...lib.drills };
  for (const d of missing) drills[d.id] = d;
  const ids = missing.map((d) => d.id);
  const has = lib.folders.some((f) => f.id === SPARRING_FOLDER.id);
  const folders = has
    ? lib.folders.map((f) => (f.id === SPARRING_FOLDER.id ? { ...f, drillIds: [...f.drillIds, ...ids] } : f))
    : [...lib.folders, { ...SPARRING_FOLDER, builtIn: false, drillIds: ids }];
  return {
    lib: { drills, folders },
    programs: [...programs, ...newPrograms],
    added: missing.length + newPrograms.length,
  };
}
