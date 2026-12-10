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
/**
 * Marker of the current values of the pack in `installedPacks`. Version 2 brought every ball back
 * close to the factory drills (version 1 sent many balls out): installs without it get the new values.
 */
export const SPARRING_V2 = 'sparring@2';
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

/*
 * Every ball stays close to the factory drills, which are known to land on the table:
 *   Push  = backspin 2-4, speed 2,   height 50, drop ±5, 36-48/min
 *   Loop  = backspin 3-5, speed 2.5, height 50, drop ±5, 36-48/min (a ball to loop against)
 *   Drive = topspin 2,    speed 3,   height 50, drop ±5, 54-72/min
 * So: speed 2-3 (3.5 at most with the random spread), spin up to 5, height 50 (only the smash balls
 * go a little higher), drop ±6 at most and small spreads. Higher speeds and heights send balls out.
 */

/** A short ball: the factory push of level 2 (slowest speed, more backspin). */
const short = (drop: number, bpm: number) => b(2, -3, 50, drop, bpm);
const push = (drop: number, bpm: number) => b(2, -2, 50, drop, bpm);
const drive = (drop: number, bpm: number, spin = 2) => b(3, spin, 50, drop, bpm);
const chop = (drop: number, bpm: number, spin = -4) => b(2.5, spin, 50, drop, bpm);

const DRILLS: PackDrill[] = [
  {
    key: 'pusher',
    name: { fr: 'Le pousseur patient', en: 'The patient pusher' },
    steps: [
      ...st([push(-5, 36)], { scatter: 1, vary: { bpm: 4 } }),
      ...st([push(-5, 36), push(5, 36)], { scatter: 1, vary: { bpm: 4 } }),
      // The attack comes on ball 3 (one time in three) or 4.
      ...st([push(-3, 40), push(3, 40), drive(5, 40)], { scatter: 1, vary: { bpm: 4 } }),
      ...st([drive(-5, 54), drive(5, 54), drive(1, 54)], { vary: { speed: 0.5, bpm: 4 } }),
    ],
  },
  {
    key: 'blocker',
    name: { fr: 'Le bloqueur', en: 'The blocker' },
    levels: true,
    steps: st([drive(-6, 54, 1.5), drive(-2, 54, 1.5), drive(2, 54, 1.5), drive(6, 54, 1.5)], {
      vary: { speed: 0.5, bpm: 4 },
      times: 6,
    }),
  },
  {
    key: 'chopper',
    name: { fr: 'Le défenseur', en: 'The chopper' },
    steps: [
      // Same chop, different spin, and now and then a ball with (almost) no spin.
      ...st([chop(-5, 36), chop(5, 36), chop(-2, 36, 0)], { scatter: 1, vary: { spin: 1 }, times: 4 }),
      ...st([chop(-5, 36), chop(5, 36), drive(5, 45)], { scatter: 1, vary: { spin: 1 } }),
    ],
  },
  {
    key: 'looper',
    name: { fr: 'Le lifteur', en: 'The looper' },
    levels: true,
    steps: st([drive(-5, 48, 3), drive(5, 48, 3), drive(1, 48, 3)], {
      scatter: 1,
      vary: { speed: 0.5, spin: 1, bpm: 4 },
      times: 5,
    }),
  },
  {
    key: 'sunday',
    name: { fr: 'Le partenaire du dimanche', en: 'The Sunday partner' },
    steps: st([b(2.5, 1, 50, 0, 45)], {
      scatter: 4,
      vary: { height: 5, speed: 0.5, spin: 1, bpm: 8 },
      times: 4,
    }),
  },
  {
    key: 'allrounder',
    name: { fr: 'Le joueur complet', en: 'The all-rounder' },
    levels: true,
    steps: [
      ...st([push(-5, 40), short(2, 40), drive(-5, 40)], { scatter: 1 }),
      ...st([drive(-5, 50), drive(5, 50), drive(1, 50, 3), drive(-3, 50, 1), chop(4, 50)], {
        scatter: 1,
        vary: { speed: 0.5, spin: 1, bpm: 4 },
        times: 4,
      }),
    ],
  },
  {
    key: 'my-serve',
    name: { fr: 'Mon service, sa remise', en: 'My serve, their return' },
    steps: [
      ...st([push(-5, 40), short(3, 40), drive(5, 40, 1)]),
      ...st([drive(-5, 50), drive(5, 50)], { scatter: 1.5, vary: { speed: 0.5, bpm: 4 }, times: 2 }),
    ],
  },
  {
    key: 'their-serve',
    name: { fr: 'Son service, ma remise', en: 'Their serve, my return' },
    steps: [
      ...st([short(-3, 40), short(0, 40), short(3, 40), drive(-5, 40, 1)]),
      ...st([push(-5, 45), drive(5, 45), drive(-5, 45)]),
      ...st([drive(-4, 50), drive(5, 50)], { scatter: 1.5, vary: { bpm: 4 } }),
    ],
  },
  {
    key: 'short-long',
    name: { fr: 'Court-long', en: 'Short-long' },
    levels: true,
    steps: st([short(-2, 40), short(2, 40), drive(-5, 40), drive(5, 40)], { vary: { bpm: 4 }, times: 4 }),
  },
  {
    key: 'elbow',
    name: { fr: 'Le coude', en: 'The elbow' },
    levels: true,
    steps: [
      ...st([drive(-5, 54)]),
      ...st([drive(5, 54)]),
      // The elbow variant is there twice: one ball in two goes to the crossover point.
      ...st([drive(-5, 54), drive(5, 54), drive(1, 54), drive(1, 54)], { vary: { bpm: 4 } }),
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
    // Higher than the factory balls, so slower: a soft lob to put away.
    steps: st([b(2, 1, 55, -4, 34), b(2, 1, 55, 0, 34), b(2, 1, 55, 4, 34)], {
      vary: { height: 5 },
      times: 6,
    }),
  },
  {
    key: 'chaos',
    name: { fr: 'Chaos 60 s', en: 'Chaos 60 s' },
    levels: true,
    steps: st([push(-5, 48), push(5, 48), drive(-5, 48), drive(5, 48), short(0, 48), drive(1, 48, 3)], {
      scatter: 1,
      vary: { speed: 0.5, spin: 1, bpm: 4 },
      times: 6,
    }),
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

const PACK_KEYS = new Set(DRILLS.map((d) => d.key));
const keyOf = (id: string) => (id.startsWith('sparring-') ? id.slice('sparring-'.length) : null);

/** True for a drill of the Sparring pack (by id), edited or not. */
export function isSparringDrill(id: string): boolean {
  const key = keyOf(id);
  return !!key && PACK_KEYS.has(key);
}

/** The original version of a pack drill, or null for any other drill. */
export function sparringDrill(id: string, lang: Language): Drill | null {
  if (!isSparringDrill(id)) return null;
  return sparringDrills(lang).find((d) => d.id === id) ?? null;
}

const content = (d: Drill) => JSON.stringify({ shuffle: d.shuffle, levels: d.levels });

/** True when a pack drill differs from its original (its name in either language counts as original). */
export function isModifiedSparring(drill: Drill): boolean {
  const fr = sparringDrill(drill.id, 'fr');
  if (!fr) return false;
  const en = sparringDrill(drill.id, 'en')!;
  return (drill.name !== fr.name && drill.name !== en.name) || content(drill) !== content(fr);
}

/**
 * Puts the whole pack back as shipped: deleted drills and programs come back, edited ones are reset.
 * `changed` counts the drills and programs that were missing or different.
 */
export function resetSparring(
  lib: Library,
  programs: Program[],
  lang: Language,
): { lib: Library; programs: Program[]; changed: number } {
  const installed = installSparring(lib, programs, lang);
  let changed = installed.added;
  const drills = { ...installed.lib.drills };
  for (const fresh of sparringDrills(lang)) {
    const d = drills[fresh.id];
    if (d && isModifiedSparring(d)) {
      drills[fresh.id] = fresh;
      changed++;
    }
  }
  const originals = sparringPrograms(lang);
  const nextPrograms = installed.programs.map((p) => {
    const fresh = originals.find((o) => o.id === p.id);
    if (!fresh || JSON.stringify(fresh.items) === JSON.stringify(p.items)) return p;
    changed++;
    return fresh;
  });
  if (!changed) return { lib, programs, changed };
  return { lib: { ...installed.lib, drills }, programs: nextPrograms, changed };
}

/**
 * Moves an install of version 1 to the current values: every pack drill still there gets its new
 * version (version 1 balls went out of the table, so edits made on top of them are dropped too).
 * Deleted drills stay deleted and programs are kept.
 */
export function upgradeSparring(lib: Library, lang: Language): { lib: Library; changed: number } {
  const drills = { ...lib.drills };
  let changed = 0;
  for (const fresh of sparringDrills(lang)) {
    const d = drills[fresh.id];
    if (d && content(d) !== content(fresh)) {
      drills[fresh.id] = { ...fresh, name: d.name };
      changed++;
    }
  }
  return changed ? { lib: { ...lib, drills }, changed } : { lib, changed };
}
