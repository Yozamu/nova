import { describe, expect, it } from 'vitest';
import { factoryDrill } from '../../domain/defaults';
import { matchesSearch } from './search';

const s = (query: string, filters: Parameters<typeof matchesSearch>[1]['filters'] = []) => ({
  query,
  filters,
});

describe('drill search', () => {
  it('finds by French or original name, ignoring accents and case', () => {
    const d = factoryDrill('push(b)')!;
    expect(matchesSearch(d, s('poussette'), 1, 'fr')).toBe(true);
    expect(matchesSearch(d, s('PUSH'), 1, 'fr')).toBe(true);
    expect(matchesSearch(d, s('drive'), 1, 'fr')).toBe(false);
  });

  it('filters by spin type, side and randomness', () => {
    const pushB = factoryDrill('push(b)')!; // backspin, left
    const driveF = factoryDrill('drive(f)')!; // topspin, right
    const random = factoryDrill('all-random')!;
    expect(matchesSearch(pushB, s('', ['back', 'left']), 1, 'fr')).toBe(true);
    expect(matchesSearch(pushB, s('', ['top']), 1, 'fr')).toBe(false);
    expect(matchesSearch(driveF, s('', ['top', 'right']), 1, 'fr')).toBe(true);
    expect(matchesSearch(driveF, s('', ['random']), 1, 'fr')).toBe(false);
    expect(matchesSearch(random, s('', ['random']), 1, 'fr')).toBe(true);
  });
});
