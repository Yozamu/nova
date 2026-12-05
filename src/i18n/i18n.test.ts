import { describe, expect, it } from 'vitest';
import { translate } from './index';

describe('translations', () => {
  it('handle plural endings', () => {
    const fr = translate('fr');
    const en = translate('en');
    expect(fr('ballsCount', { n: 1 })).toBe('1 balle');
    expect(fr('ballsCount', { n: 0 })).toBe('0 balle');
    expect(fr('ballsCount', { n: '1 200' })).toBe('1 200 balles');
    expect(en('ballsCount', { n: 0 })).toBe('0 balls');
    expect(en('timesPlayed', { n: 1 })).toBe('1 time');
    expect(fr('streakDays', { n: 3 })).toBe('3 jours d’affilée');
  });
});
