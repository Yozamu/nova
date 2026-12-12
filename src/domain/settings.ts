import type { RunMode } from './runner';
import type { ProgramSort } from './program';
import type { Level } from './types';

export const THEMES = ['auto', 'standard', 'ocean', 'forest', 'night'] as const;
export type Theme = (typeof THEMES)[number];
export type Language = 'fr' | 'en';

/** Session settings that can be pinned as sliders on the home card, under the passes / duration. */
export const QUICK_SLIDERS = ['pause', 'speed', 'bpm', 'spin', 'ramp'] as const;
export type QuickSlider = (typeof QUICK_SLIDERS)[number];
export const isQuickSlider = (v: string): v is QuickSlider =>
  (QUICK_SLIDERS as readonly string[]).includes(v);

export interface Settings {
  theme: Theme;
  language: Language;
  level: Level;
  mode: RunMode;
  reps: number;
  timeSeconds: number;
  pauseSeconds: number;
  countdownSeconds: number;
  /** Beeps during the countdown and at the end of a drill. */
  sound: boolean;
  /** Spoken countdown ("3, 2, 1, go"). */
  voice: boolean;
  vibration: boolean;
  /** Reconnect to the last robot automatically when the app opens (Android app). */
  autoReconnect: boolean;
  activeFolderId: string;
  lastPlayedDrillId: string | null;
  lastDeviceId: string | null;
  lastDeviceName: string | null;
  /** Statistics count history from this date (the "reset statistics" button moves it). */
  statsSince: string | null;
  showDebugLog: boolean;
  /** Use the built-in simulated robot instead of Bluetooth. */
  demoMode: boolean;
  /** Intensity of the session, in % of the drill's speed and rhythm (-30..+30). */
  speedPct: number;
  bpmPct: number;
  /** Spin of every ball, in % (-50..+30), capped by the maximum spin for the ball's speed. */
  spinPct: number;
  /** Progression: + this % of speed and rhythm at each pass (0..5), up to +30 %. */
  rampPct: number;
  /** Table calibration, added to every ball (height -20..20, drop -3..3). */
  heightOffset: number;
  dropOffset: number;
  /** Left-handed player: forehand and backhand swap sides (drills are stored for a right-hander). */
  leftHanded: boolean;
  /** Order of the program list. */
  programSort: ProgramSort;
  favoriteIds: string[];
  /** Balls per week to aim for (0 = no goal). */
  weeklyGoal: number;
  /** The first-launch tips were seen (the menu shows them again). */
  seenTips: boolean;
  /** Content packs already installed once (not installed again if the user deleted them). */
  installedPacks: string[];
  /** Sliders shown on the home card besides the passes / duration (in QUICK_SLIDERS order). */
  quickSliders: QuickSlider[];
}

export function defaultLanguage(): Language {
  const lang = typeof navigator !== 'undefined' ? navigator.language : 'fr';
  return lang?.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

export const defaultSettings = (): Settings => ({
  theme: 'auto',
  language: defaultLanguage(),
  level: 1,
  mode: 'reps',
  reps: 10,
  timeSeconds: 60,
  pauseSeconds: 0,
  countdownSeconds: 5,
  sound: true,
  voice: false,
  vibration: true,
  autoReconnect: true,
  activeFolderId: 'basic',
  lastPlayedDrillId: null,
  lastDeviceId: null,
  lastDeviceName: null,
  statsSince: null,
  showDebugLog: false,
  demoMode: false,
  speedPct: 0,
  bpmPct: 0,
  spinPct: 0,
  rampPct: 0,
  heightOffset: 0,
  dropOffset: 0,
  leftHanded: false,
  programSort: 'manual',
  favoriteIds: [],
  weeklyGoal: 0,
  seenTips: false,
  installedPacks: [],
  quickSliders: [],
});

export const COUNTDOWN_MAX = 5;
export const PAUSE_MAX = 5;
export const SPIN_PCT_MIN = -50;
export const SPIN_PCT_MAX = 30;
export const RAMP_PCT_MAX = 5;
