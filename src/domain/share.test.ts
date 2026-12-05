import { describe, expect, it } from 'vitest';
import { decodeShareLink, encodeShareLink } from './share';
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
});
