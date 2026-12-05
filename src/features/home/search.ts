import { isMultiLevel, stepsForLevel } from '../../domain/ball';
import { displayName } from '../../domain/names';
import type { Language } from '../../domain/settings';
import type { Drill, Level } from '../../domain/types';

export type SearchFilter = 'top' | 'back' | 'left' | 'right' | 'random';
export const SEARCH_FILTERS: SearchFilter[] = ['top', 'back', 'left', 'right', 'random'];

export interface Search {
  query: string;
  filters: SearchFilter[];
}

/** Lower case without accents, so "coupe" finds "Coupé". */
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/**
 * Text in the name (French and original names) and every filter chosen:
 * spin type, side (left = backhand side for a right-hander), random (shuffle, variants or scatter).
 */
export function matchesSearch(drill: Drill, search: Search, level: Level, lang: Language): boolean {
  const q = fold(search.query.trim());
  if (q && !fold(displayName(drill, lang)).includes(q) && !fold(drill.name).includes(q)) return false;
  const steps = stepsForLevel(drill, isMultiLevel(drill) ? level : 1).filter((s) => s.active);
  const balls = steps.flatMap((s) => s.variants);
  for (const f of search.filters) {
    if (f === 'top' && !balls.some((b) => b.rotation === 'top')) return false;
    if (f === 'back' && !balls.some((b) => b.rotation === 'back')) return false;
    if (f === 'left' && !balls.some((b) => b.drop < -2)) return false;
    if (f === 'right' && !balls.some((b) => b.drop > 2)) return false;
    if (
      f === 'random' &&
      !(drill.shuffle || steps.some((s) => s.variants.length > 1 || s.scatter > 0 || !!s.vary))
    )
      return false;
  }
  return true;
}
