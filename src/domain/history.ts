import type { RunRecord } from './runner';

export interface HistoryEntry extends RunRecord {
  id: string;
}

export interface Totals {
  balls: number;
  drills: number;
  seconds: number;
}

export function totals(entries: readonly HistoryEntry[], since?: string | null): Totals {
  const t: Totals = { balls: 0, drills: 0, seconds: 0 };
  for (const e of entries) {
    if (since && e.startedAt < since) continue;
    t.balls += e.balls;
    t.drills += 1;
    t.seconds += e.activeSeconds;
  }
  return t;
}

export interface DaySummary extends Totals {
  /** Local date, YYYY-MM-DD. */
  day: string;
  entries: HistoryEntry[];
}

export function localDay(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Groups entries by local day, most recent first. */
export function byDay(entries: readonly HistoryEntry[]): DaySummary[] {
  const map = new Map<string, HistoryEntry[]>();
  for (const e of entries) {
    const day = localDay(e.startedAt);
    const list = map.get(day) ?? [];
    list.push(e);
    map.set(day, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([day, list]) => ({
      day,
      entries: list.sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1)),
      ...totals(list),
    }));
}

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface DrillStats extends Totals {
  drillId: string;
  drillName: string;
  lastPlayed: string;
}

/** Totals per drill, most played first. */
export function perDrill(entries: readonly HistoryEntry[]): DrillStats[] {
  const map = new Map<string, DrillStats>();
  for (const e of entries) {
    const s = map.get(e.drillId) ?? {
      drillId: e.drillId,
      drillName: e.drillName,
      lastPlayed: e.startedAt,
      balls: 0,
      drills: 0,
      seconds: 0,
    };
    s.balls += e.balls;
    s.drills += 1;
    s.seconds += e.activeSeconds;
    if (e.startedAt > s.lastPlayed) {
      s.lastPlayed = e.startedAt;
      s.drillName = e.drillName;
    }
    map.set(e.drillId, s);
  }
  return [...map.values()].sort((a, b) => b.drills - a.drills || b.balls - a.balls);
}

const addDays = (day: string, n: number) => {
  const d = new Date(day + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return localDay(d.toISOString());
};

/** Consecutive days with training, ending today (or yesterday if today has none yet). */
export function streak(entries: readonly HistoryEntry[], today = localDay(new Date().toISOString())): number {
  const days = new Set(entries.map((e) => localDay(e.startedAt)));
  let day = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

/** Monday 00:00 (local time) of the current week, as an ISO string. */
export function weekStart(now = new Date()): string {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toISOString();
}

/** Note and feeling (1–5) of a training day. */
export interface DayNote {
  text: string;
  rating: number | null;
}

export function historyCsv(entries: readonly HistoryEntry[]): string {
  const rows = ['Date;Time;Drill;Level;Mode;Balls;Passes;Seconds;End'];
  for (const e of [...entries].sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1))) {
    const d = new Date(e.startedAt);
    const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    rows.push(
      [
        localDay(e.startedAt),
        time,
        e.drillName.replace(/;/g, ','),
        e.level,
        e.mode,
        e.balls,
        e.passes,
        Math.round(e.activeSeconds),
        e.endReason,
      ].join(';'),
    );
  }
  return rows.join('\n') + '\n';
}

/** Longest run of consecutive training days ever. */
export function longestStreak(entries: readonly HistoryEntry[]): number {
  const days = [...new Set(entries.map((e) => localDay(e.startedAt)))].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/** Balls per day for the calendar: `weeks` full weeks (Monday first) ending with the current one. */
export function calendarDays(
  entries: readonly HistoryEntry[],
  weeks = 5,
  now = new Date(),
): { day: string; balls: number; future: boolean }[] {
  const perDay = new Map<string, number>();
  for (const e of entries)
    perDay.set(localDay(e.startedAt), (perDay.get(localDay(e.startedAt)) ?? 0) + e.balls);
  const today = localDay(now.toISOString());
  const monday = localDay(weekStart(now));
  const first = addDays(monday, -7 * (weeks - 1));
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const day = addDays(first, i);
    return { day, balls: perDay.get(day) ?? 0, future: day > today };
  });
}
