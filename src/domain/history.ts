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
