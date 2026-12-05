import { describe, expect, it } from 'vitest';
import { historyCsv, perDrill, streak, weekStart, type HistoryEntry } from './history';

const e = (id: string, drillId: string, startedAt: string, balls = 10): HistoryEntry => ({
  id,
  drillId,
  drillName: drillId.toUpperCase(),
  level: 1,
  mode: 'reps',
  startedAt,
  endedAt: startedAt,
  activeSeconds: 30,
  balls,
  passes: 10,
  endReason: 'completed',
});

describe('history statistics', () => {
  it('sums per drill, most played first', () => {
    const stats = perDrill([
      e('1', 'a', '2026-12-01T10:00:00'),
      e('2', 'b', '2026-12-02T10:00:00'),
      e('3', 'b', '2026-12-03T10:00:00', 5),
    ]);
    expect(stats.map((s) => [s.drillId, s.drills, s.balls])).toEqual([
      ['b', 2, 15],
      ['a', 1, 10],
    ]);
    expect(stats[0]!.lastPlayed).toBe('2026-12-03T10:00:00');
  });

  it('counts consecutive training days', () => {
    const entries = [
      e('1', 'a', '2026-12-03T10:00:00'),
      e('2', 'a', '2026-12-04T10:00:00'),
      e('3', 'a', '2026-12-05T09:00:00'),
    ];
    expect(streak(entries, '2026-12-05')).toBe(3);
    expect(streak(entries, '2026-12-06')).toBe(3); // today not played yet
    expect(streak(entries, '2026-12-07')).toBe(0);
  });

  it('weeks start on Monday', () => {
    const start = new Date(weekStart(new Date('2026-12-05T15:00:00'))); // Saturday
    expect(start.getDay()).toBe(1);
    expect(start.getDate()).toBe(30);
  });

  it('exports a CSV', () => {
    const csv = historyCsv([e('1', 'a;b', '2026-12-01T10:05:00')]);
    expect(csv.split('\n')[1]).toBe('2026-12-01;10:05;A,B;1;reps;10;10;30;completed');
  });
});
