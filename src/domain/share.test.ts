import { describe, expect, it } from 'vitest';
import { decodeShare, decodeShareLink, encodeShare, encodeShareLink } from './share';
import { factoryDrill } from './defaults';
import { newStep } from './ball';

describe('share links', () => {
  it('round-trips a drill through a link', async () => {
    const d = factoryDrill('push(b)-loop(f)-drive(b)')!;
    const link = await encodeShareLink(
      { name: 'Mon exo', shuffle: true, levels: d.levels },
      'https://x.test/nova/',
    );
    expect(link.startsWith('https://x.test/nova/#drill=')).toBe(true);
    expect(link.length).toBeLessThan(1500);
    const back = await decodeShareLink(link);
    expect(back).toEqual({ name: 'Mon exo', shuffle: true, levels: d.levels });
  });

  it('accepts the bare code and rejects garbage', async () => {
    const link = await encodeShareLink({ name: 'A', shuffle: false, levels: [[newStep()]] });
    const code = link.split('#drill=')[1]!;
    expect((await decodeShareLink(code))?.name).toBe('A');
    expect(await decodeShareLink('hello world')).toBeNull();
    expect(await decodeShareLink('https://x.test/#drill=AAAA')).toBeNull();
  });

  it('shares folders and programs', async () => {
    const d = factoryDrill('push(b)')!;
    const folder = await decodeShare(
      await encodeShare({
        kind: 'folder',
        name: 'Mes exos',
        drills: [{ name: 'A', shuffle: false, levels: d.levels }],
      }),
    );
    expect(folder).toEqual({
      kind: 'folder',
      name: 'Mes exos',
      drills: [{ name: 'A', shuffle: false, levels: d.levels }],
    });
    const base = {
      level: 2 as const,
      mode: 'time' as const,
      reps: 10,
      timeSeconds: 90,
      pauseSeconds: 1,
      restSeconds: 30,
    };
    const program = await decodeShare(
      await encodeShare({
        kind: 'program',
        name: 'Prog',
        items: [
          { ...base, factoryId: 'push(b)' },
          { ...base, drill: { name: 'B', shuffle: true, levels: [[newStep()]] } },
        ],
      }),
    );
    expect(program?.kind).toBe('program');
    expect(program?.kind === 'program' && program.items.map((i) => i.factoryId ?? i.drill?.name)).toEqual([
      'push(b)',
      'B',
    ]);
  });
});
