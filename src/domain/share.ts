import { z } from 'zod';
import { stepSchema } from '../storage/schemas';
import type { Step } from './types';

/**
 * Self-contained share links: the drill is compressed into the URL fragment (after "#"), which browsers
 * never send to a server. No sharing server is involved.
 */
export interface SharedDrill {
  name: string;
  shuffle: boolean;
  levels: Step[][];
}

const PREFIX = 'drill=';

const payloadSchema = z.object({
  v: z.literal(1),
  name: z.string().min(1).max(80),
  shuffle: z.boolean(),
  levels: z.array(z.array(stepSchema).min(1)).min(1).max(3),
});

export const PUBLIC_URL: string = import.meta.env.VITE_PUBLIC_URL ?? 'https://yozamu.github.io/nova/';

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const source = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(data);
      controller.close();
    },
  });
  const reader = source.pipeThrough(stream as TransformStream<Uint8Array, Uint8Array>).getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    chunks.push(value);
    length += value.length;
  }
  const out = new Uint8Array(length);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** Drops values that do not need to travel (exact factory values are kept: they change the bytes). */
export async function encodeShareLink(drill: SharedDrill, baseUrl = PUBLIC_URL): Promise<string> {
  const json = JSON.stringify({ v: 1, name: drill.name, shuffle: drill.shuffle, levels: drill.levels });
  const packed = await pipe(new TextEncoder().encode(json), new CompressionStream('deflate-raw'));
  return `${baseUrl}#${PREFIX}${toBase64Url(packed)}`;
}

/** Accepts a full link, a fragment ("#drill=…") or the bare code. Returns null when it is not a drill. */
export async function decodeShareLink(text: string): Promise<SharedDrill | null> {
  const trimmed = text.trim();
  const idx = trimmed.indexOf(PREFIX);
  const code = idx >= 0 ? trimmed.slice(idx + PREFIX.length) : trimmed;
  if (!/^[A-Za-z0-9_-]+$/.test(code)) return null;
  try {
    const raw = await pipe(fromBase64Url(code), new DecompressionStream('deflate-raw'));
    const parsed = payloadSchema.safeParse(JSON.parse(new TextDecoder().decode(raw)));
    if (!parsed.success) return null;
    return { name: parsed.data.name, shuffle: parsed.data.shuffle, levels: parsed.data.levels };
  } catch {
    return null;
  }
}

export const isShareLink = (text: string) => text.includes('#' + PREFIX);
