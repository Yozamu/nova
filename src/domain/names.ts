import type { Language } from './settings';
import type { Drill } from './types';

/** French names of the factory strokes: (b) backhand = revers, (f) forehand = coup droit. */
const STROKES_FR: Record<string, string> = {
  'push(b)': 'Poussette R',
  'push(f)': 'Poussette CD',
  'drive(b)': 'Drive R',
  'drive(f)': 'Drive CD',
  'loop(b)': 'Topspin R',
  'loop(f)': 'Topspin CD',
};

const SPECIAL_FR: Record<string, string> = {
  'random-drive': 'Drive aléatoire',
  '23-random-drive': 'Drive aléatoire 2-3',
  'all-random': 'Tout aléatoire',
};

/** Name shown to the user. Factory drills get a French name; the id and the CSV keep the original. */
export function displayName(drill: Pick<Drill, 'id' | 'name' | 'builtIn'>, lang: Language): string {
  if (!drill.builtIn || lang !== 'fr') return drill.name;
  if (SPECIAL_FR[drill.id]) return SPECIAL_FR[drill.id]!;
  const parts = drill.id.split('-');
  if (parts.every((p) => STROKES_FR[p])) return parts.map((p) => STROKES_FR[p]).join(' → ');
  return drill.name;
}
