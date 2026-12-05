import { z } from 'zod';
import { stepSchema } from '../storage/schemas';
import type { ProgramItem } from './program';
import type { Step } from './types';

/**
 * Self-contained share links: the content (a drill, a folder or a program) is compressed into the URL
 * fragment (after "#"), which browsers never send to a server. No sharing server is involved.
 */
export interface SharedDrill {
  name: string;
  shuffle: boolean;
  levels: Step[][];
}

/** A program item points to an unchanged factory drill, or carries its drill. */
export type SharedProgramItem = Omit<ProgramItem, 'id' | 'drillId'> &
  ({ factoryId: string; drill?: undefined } | { drill: SharedDrill; factoryId?: undefined });

export type SharePayload =
  | { kind: 'drill'; drill: SharedDrill }
  | { kind: 'folder'; name: string; drills: SharedDrill[] }
  | { kind: 'program'; name: string; items: SharedProgramItem[] };

const PREFIX = 'drill=';

const drillSchema = z.object({
  name: z.string().min(1).max(80),
  shuffle: z.boolean(),
  levels: z.array(z.array(stepSchema).min(1)).min(1).max(3),
});
const level = z.union([z.literal(1), z.literal(2), z.literal(3)]);
const itemSchema = z.object({
  level,
  mode: z.enum(['reps', 'time']),
  reps: z.number().finite(),
  timeSeconds: z.number().finite(),
  pauseSeconds: z.number().finite(),
  restSeconds: z.number().finite(),
  factoryId: z.string().optional(),
  drill: drillSchema.optional(),
});
// "kind" is absent in drill links made by the first version: they stay valid.
const payloadSchema = z.union([
  drillSchema.extend({ v: z.literal(1), kind: z.literal('drill').optional() }),
  z.object({
    v: z.literal(1),
    kind: z.literal('folder'),
    name: z.string().min(1).max(80),
    drills: z.array(drillSchema).min(1),
  }),
  z.object({
    v: z.literal(1),
    kind: z.literal('program'),
    name: z.string().min(1).max(80),
    items: z.array(itemSchema).min(1),
  }),
]);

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

function toJson(p: SharePayload): unknown {
  if (p.kind === 'drill') return { v: 1, ...p.drill };
  if (p.kind === 'folder') return { v: 1, kind: 'folder', name: p.name, drills: p.drills };
  return { v: 1, kind: 'program', name: p.name, items: p.items };
}

export async function encodeShare(payload: SharePayload, baseUrl = PUBLIC_URL): Promise<string> {
  const packed = await pipe(
    new TextEncoder().encode(JSON.stringify(toJson(payload))),
    new CompressionStream('deflate-raw'),
  );
  return `${baseUrl}#${PREFIX}${toBase64Url(packed)}`;
}

/** Accepts a full link, a fragment ("#drill=…") or the bare code. Returns null when it is not valid. */
export async function decodeShare(text: string): Promise<SharePayload | null> {
  const trimmed = text.trim();
  const idx = trimmed.indexOf(PREFIX);
  const code = idx >= 0 ? trimmed.slice(idx + PREFIX.length) : trimmed;
  if (!/^[A-Za-z0-9_-]+$/.test(code)) return null;
  try {
    const raw = await pipe(fromBase64Url(code), new DecompressionStream('deflate-raw'));
    const parsed = payloadSchema.safeParse(JSON.parse(new TextDecoder().decode(raw)));
    if (!parsed.success) return null;
    const d = parsed.data;
    if (d.kind === 'folder') return { kind: 'folder', name: d.name, drills: d.drills };
    if (d.kind === 'program') {
      const items: SharedProgramItem[] = [];
      for (const it of d.items) {
        const base = {
          level: it.level,
          mode: it.mode,
          reps: it.reps,
          timeSeconds: it.timeSeconds,
          pauseSeconds: it.pauseSeconds,
          restSeconds: it.restSeconds,
        };
        if (it.factoryId) items.push({ ...base, factoryId: it.factoryId });
        else if (it.drill) items.push({ ...base, drill: it.drill });
        else return null;
      }
      return { kind: 'program', name: d.name, items };
    }
    return { kind: 'drill', drill: { name: d.name, shuffle: d.shuffle, levels: d.levels } };
  } catch {
    return null;
  }
}

/** Shortcuts for a single drill. */
export const encodeShareLink = (drill: SharedDrill, baseUrl = PUBLIC_URL) =>
  encodeShare({ kind: 'drill', drill }, baseUrl);

export async function decodeShareLink(text: string): Promise<SharedDrill | null> {
  const p = await decodeShare(text);
  return p?.kind === 'drill' ? p.drill : null;
}

export const isShareLink = (text: string) => text.includes('#' + PREFIX);
