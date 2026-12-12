import { z } from 'zod';
import { THEMES, isQuickSlider } from '../domain/settings';
import { PROGRAM_SORTS } from '../domain/program';

const num = z.number().finite();

export const ballSchema = z.object({
  speed: num,
  spin: num,
  rotation: z.enum(['top', 'back']),
  height: num,
  drop: num,
  bpm: num,
  reps: num,
  exact: z.object({ top: num, bottom: num, freq: num }).optional(),
});

export const stepSchema = z.object({
  active: z.boolean(),
  scatter: num,
  vary: z.object({ height: num, speed: num, spin: num, bpm: num }).optional(),
  variants: z.array(ballSchema).min(1),
});

export const drillSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  builtIn: z.boolean(),
  shuffle: z.boolean(),
  levels: z.array(z.array(stepSchema)).min(1).max(3),
  updatedAt: z.string(),
});

export const folderSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  builtIn: z.boolean(),
  drillIds: z.array(z.string()),
});

export const settingsSchema = z.object({
  theme: z.enum(THEMES),
  language: z.enum(['fr', 'en']),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  mode: z.enum(['reps', 'time']),
  reps: num,
  timeSeconds: num,
  pauseSeconds: num,
  countdownSeconds: num,
  sound: z.boolean(),
  voice: z.boolean(),
  vibration: z.boolean(),
  autoReconnect: z.boolean(),
  activeFolderId: z.string(),
  lastPlayedDrillId: z.string().nullable(),
  lastDeviceId: z.string().nullable(),
  lastDeviceName: z.string().nullable(),
  statsSince: z.string().nullable(),
  showDebugLog: z.boolean(),
  demoMode: z.boolean(),
  speedPct: num,
  bpmPct: num,
  spinPct: num,
  rampPct: num,
  heightOffset: num,
  dropOffset: num,
  leftHanded: z.boolean(),
  programSort: z.enum(PROGRAM_SORTS),
  favoriteIds: z.array(z.string()),
  weeklyGoal: num,
  seenTips: z.boolean(),
  installedPacks: z.array(z.string()),
  // Unknown names (from a newer version) are dropped rather than failing the whole settings.
  quickSliders: z.array(z.string()).transform((a) => a.filter(isQuickSlider)),
});

export const programItemSchema = z.object({
  id: z.string().min(1),
  drillId: z.string().min(1),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  mode: z.enum(['reps', 'time']),
  reps: num,
  timeSeconds: num,
  pauseSeconds: num,
  restSeconds: num,
});

export const programSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  items: z.array(programItemSchema),
  updatedAt: z.string(),
  favorite: z.boolean().optional(),
});

export const dayNotesSchema = z.record(
  z.string(),
  z.object({ text: z.string().max(2000), rating: z.number().int().min(1).max(5).nullable() }),
);

export const historyEntrySchema = z.object({
  id: z.string().min(1),
  drillId: z.string(),
  drillName: z.string(),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  mode: z.enum(['reps', 'time']),
  startedAt: z.string(),
  endedAt: z.string(),
  activeSeconds: num,
  balls: num,
  passes: num,
  endReason: z.enum(['completed', 'user', 'disconnect']),
});
