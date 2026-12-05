import { ballFromWire } from './ball';
import { FACTORY_RAW } from './defaults';
import { maxSpinFor, type Rotation } from '../protocol/physics';
import { cleanName, type Library } from './library';
import { newId } from './history';
import type { Ball, Drill, Folder, Step } from './types';

/**
 * CSV import/export, compatible with the original app:
 *   Set;Ball;Name;Speed;Spin;Type;Height;Drop;BPM;Reps[;Scatter;Active;Shuffle]
 * The three last columns are additions of this version (ignored by the original app).
 * The very first format (Set;Ball;Name;Top;Bottom;Height;Drop;Freq;Reps, raw robot values) is also read.
 *
 * Set: Basic / Combined / Complex (factory drills, name ends with "(Lvl n)"), A / B / C (Custom A–C),
 * or the name of another folder.
 */
export const CSV_HEADER = 'Set;Ball;Name;Speed;Spin;Type;Height;Drop;BPM;Reps;Scatter;Active;Shuffle';

const CUSTOM_LETTERS: Record<string, string> = { 'custom-a': 'A', 'custom-b': 'B', 'custom-c': 'C' };
const FACTORY_SETS: Record<string, string> = { basic: 'Basic', combined: 'Combined', complex: 'Complex' };

export function exportCsv(lib: Library): string {
  const rows = [CSV_HEADER];
  const push = (set: string, name: string, steps: Step[], shuffle: boolean) => {
    steps.forEach((step, i) => {
      for (const b of step.variants) {
        rows.push(
          [
            set,
            i + 1,
            name,
            b.speed,
            b.spin,
            b.rotation,
            b.height,
            b.drop,
            b.bpm,
            b.reps,
            step.scatter,
            step.active ? 1 : 0,
            shuffle ? 1 : 0,
          ].join(';'),
        );
      }
    });
  };
  for (const folder of lib.folders) {
    const set = FACTORY_SETS[folder.id] ?? CUSTOM_LETTERS[folder.id] ?? folder.name;
    for (const id of folder.drillIds) {
      const d = lib.drills[id];
      if (!d) continue;
      if (d.levels.length > 1) {
        d.levels.forEach(
          (steps, li) => steps.length && push(set, `${d.name} (Lvl ${li + 1})`, steps, d.shuffle),
        );
      } else {
        push(set, d.name, d.levels[0] ?? [], d.shuffle);
      }
    }
  }
  return rows.join('\n') + '\n';
}

export interface CsvImportResult {
  lib: Library;
  added: number;
  replaced: number;
  skippedLines: number;
}

interface Row {
  set: string;
  ballNum: number;
  name: string;
  ball: Ball;
  scatter: number;
  active: boolean;
  shuffle: boolean | null;
}

function parseRows(text: string): { rows: Row[]; skipped: number } {
  const lines = (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text).split(/\r?\n/);
  let rawFormat = false;
  const rows: Row[] = [];
  let skipped = 0;
  lines.forEach((line, index) => {
    if (!line.trim()) return;
    const parts = line.split(line.includes(';') ? ';' : ',').map((p) => p.trim());
    if (index === 0 && /^set$/i.test(parts[0] ?? '')) {
      rawFormat = parts.some((p) => /^top$/i.test(p));
      return;
    }
    const num = (i: number) => parseFloat(parts[i] ?? '');
    const set = parts[0] ?? '';
    const name = parts[2] ?? '';
    const ballNum = num(1);
    let ball: Ball;
    let extra = 10;
    if (rawFormat || parts.length === 9) {
      // Oldest format: raw RPMs and frequency.
      const [top, bottom, height, drop, freq, reps] = [3, 4, 5, 6, 7, 8].map(num) as number[];
      if ([top, bottom, height, drop, freq, reps].some((v) => !Number.isFinite(v))) return void skipped++;
      ball = ballFromWire({
        top: top!,
        bottom: bottom!,
        height: height!,
        drop: drop!,
        freq: freq!,
        reps: Math.round(reps!),
      });
      extra = 9;
    } else {
      if (parts.length < 10) return void skipped++;
      const speed = num(3);
      const rotation = (parts[5] ?? '').toLowerCase() as Rotation;
      const values = [
        speed,
        num(4),
        parseInt(parts[6] ?? ''),
        num(7),
        parseInt(parts[8] ?? ''),
        parseInt(parts[9] ?? ''),
      ];
      if (values.some((v) => !Number.isFinite(v)) || (rotation !== 'top' && rotation !== 'back'))
        return void skipped++;
      ball = {
        speed,
        spin: Math.min(values[1]!, maxSpinFor(speed)),
        rotation,
        height: values[2]!,
        drop: values[3]!,
        bpm: values[4]!,
        reps: values[5]!,
      };
    }
    if (!set || !name || !Number.isFinite(ballNum)) return void skipped++;
    const flag = (i: number) => (parts[i] === undefined || parts[i] === '' ? null : parts[i] !== '0');
    rows.push({
      set,
      ballNum,
      name,
      ball,
      scatter: Number.isFinite(num(extra)) ? num(extra) : 0,
      active: flag(extra + 1) ?? true,
      shuffle: flag(extra + 2),
    });
  });
  return { rows, skipped };
}

/** Groups rows by ball number (rows with the same number are variants), sorted like the original. */
function rowsToSteps(rows: Row[]): Step[] {
  const byBall = new Map<number, Row[]>();
  for (const r of rows) byBall.set(r.ballNum, [...(byBall.get(r.ballNum) ?? []), r]);
  return [...byBall.keys()]
    .sort((a, b) => a - b)
    .map((k) => {
      const group = byBall.get(k)!;
      return { active: group[0]!.active, scatter: group[0]!.scatter, variants: group.map((r) => r.ball) };
    });
}

/**
 * Imports a CSV. Factory rows replace the matching factory drill level; custom drills replace a drill
 * of the same name in the same folder, or are added. Unknown sets become new folders.
 */
export function importCsv(lib: Library, text: string): CsvImportResult {
  const { rows, skipped } = parseRows(text);
  const drills = { ...lib.drills };
  const folders: Folder[] = lib.folders.map((f) => ({ ...f, drillIds: [...f.drillIds] }));
  let added = 0;
  let replaced = 0;
  let skippedLines = skipped;

  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const key = `${r.set.toLowerCase()}\u0000${r.name}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }

  for (const group of groups.values()) {
    const { set, name } = group[0]!;
    const setKey = set.toLowerCase();
    const shuffleFlag = group.find((r) => r.shuffle !== null)?.shuffle ?? null;

    if (FACTORY_SETS[setKey]) {
      const m = name.match(/\(Lvl (\d)\)$/i);
      const level = m ? parseInt(m[1]!) : 1;
      const id = name
        .replace(/\(Lvl \d\)$/i, '')
        .trim()
        .toLowerCase()
        .replace(/ /g, '-');
      const drill = drills[id];
      if (!drill || !FACTORY_RAW[id] || level < 1 || level > 3) {
        skippedLines += group.length;
        continue;
      }
      const levels =
        drill.levels.length === 3
          ? [...drill.levels]
          : [drill.levels[0]!, drill.levels[0]!, drill.levels[0]!];
      levels[level - 1] = rowsToSteps(group);
      drills[id] = {
        ...drill,
        levels,
        shuffle: shuffleFlag ?? drill.shuffle,
        updatedAt: new Date().toISOString(),
      };
      replaced++;
      continue;
    }

    const letter = Object.entries(CUSTOM_LETTERS).find(([, l]) => l.toLowerCase() === setKey)?.[0];
    let folder = folders.find((f) => (letter ? f.id === letter : f.name.toLowerCase() === setKey));
    if (!folder) {
      folder = {
        id: letter ?? newId(),
        name: letter ? `Custom ${set.toUpperCase()}` : (cleanName(set) ?? 'Import'),
        builtIn: false,
        drillIds: [],
      };
      folders.push(folder);
    }
    const cleaned = cleanName(name) ?? 'Drill';
    const steps = rowsToSteps(group);
    const existingId = folder.drillIds.find((id) => drills[id]?.name === cleaned);
    if (existingId) {
      drills[existingId] = {
        ...drills[existingId]!,
        levels: [steps],
        shuffle: shuffleFlag ?? false,
        updatedAt: new Date().toISOString(),
      };
      replaced++;
    } else {
      const drill: Drill = {
        id: newId(),
        name: cleaned,
        builtIn: false,
        shuffle: shuffleFlag ?? false,
        levels: [steps],
        updatedAt: new Date().toISOString(),
      };
      drills[drill.id] = drill;
      folder.drillIds.push(drill.id);
      added++;
    }
  }
  return { lib: { drills, folders }, added, replaced, skippedLines };
}
