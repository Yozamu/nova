import { create } from 'zustand';
import { CapacitorBleLink } from '../ble/capacitorLink';
import { RobotConnection, type ConnectionStatus } from '../ble/connection';
import type { RobotLink } from '../ble/link';
import { SimulatedLink } from '../ble/simulatedLink';
import { ballToWire, isMultiLevel, stepsForLevel } from '../domain/ball';
import { localDay, newId, type DayNote, type HistoryEntry } from '../domain/history';
import { IDLE_PROGRAM, ProgramPlayer, type Program, type ProgramState } from '../domain/program';
import { applyAdjust, type Adjust } from '../domain/adjust';
import { buildLibrary, isModifiedFactory, storedDrills, type Library } from '../domain/library';
import { DrillRunner, type RunSnapshot } from '../domain/runner';
import { defaultSettings, type Settings } from '../domain/settings';
import type { Ball, Level, Step } from '../domain/types';
import { encodeTestBall } from '../protocol/packets';
import { requestPersistentStorage, Storage } from '../storage/db';
import { isNative } from '../platform';
import { translate, type MessageKey } from '../i18n';
import type { SharePayload } from '../domain/share';
import { displayName } from '../domain/names';
import { installSparring, resetSparring, SPARRING_PACK, SPARRING_V2, upgradeSparring } from '../domain/packs';

export interface SessionSummary {
  drills: number;
  balls: number;
  activeSeconds: number;
  connectedSeconds: number;
}

export interface ConnectionState {
  status: ConnectionStatus;
  deviceName: string | null;
  /** When the robot became ready (start of the training session). */
  since: number | null;
  error: string | null;
}

interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

export interface AppState {
  ready: boolean;
  settings: Settings;
  lib: Library;
  history: HistoryEntry[];
  programs: Program[];
  /** Note and feeling per training day (YYYY-MM-DD). */
  notes: Record<string, DayNote>;
  program: ProgramState;
  connection: ConnectionState;
  run: RunSnapshot;
  logs: string[];
  toast: Toast | null;
  summary: SessionSummary | null;
  /** Drill open in the editor. */
  editing: string | null;
  /** Content shared through a link, waiting for the user to import it. */
  pendingImport: SharePayload | null;
  /** The simulated robot is used instead of Bluetooth. */
  demo: boolean;
}

const IDLE_RUN: RunSnapshot = {
  phase: 'idle',
  test: false,
  drillId: null,
  drillName: '',
  mode: 'reps',
  countdown: null,
  remaining: 0,
  total: 0,
  ballsThrown: 0,
  pass: 0,
  played: [],
};

export const useApp = create<AppState>(() => ({
  ready: false,
  settings: defaultSettings(),
  lib: buildLibrary([], null),
  history: [],
  programs: [],
  notes: {},
  program: IDLE_PROGRAM,
  connection: { status: 'disconnected', deviceName: null, since: null, error: null },
  run: IDLE_RUN,
  logs: [],
  toast: null,
  summary: null,
  editing: null,
  pendingImport: null,
  demo: false,
}));

const set = useApp.setState;
const get = useApp.getState;

// ---------------------------------------------------------------------------------------------
// Services
// ---------------------------------------------------------------------------------------------

let storage: Storage | null = null;
let link: RobotLink | null = null;
let connection: RobotConnection | null = null;

export function log(message: string) {
  const t = new Date().toLocaleTimeString();
  set((s) => ({ logs: [...s.logs.slice(-99), `[${t}] ${message}`] }));
  if (import.meta.env.DEV) console.log(message);
}

let toastSeq = 0;
export function toast(text: string, action?: Toast['action']) {
  set({ toast: { id: ++toastSeq, text, action } });
}

/** Intensity and table calibration of the session, read before each pass. */
export function currentAdjust(): Adjust {
  const s = get().settings;
  return {
    speedPct: s.speedPct,
    bpmPct: s.bpmPct,
    spinPct: s.spinPct,
    rampPct: s.rampPct,
    heightOffset: s.heightOffset,
    dropOffset: s.dropOffset,
    mirror: s.leftHanded,
  };
}

const runner = new DrillRunner({
  send: (bytes) => (connection ? connection.send(bytes) : Promise.reject(new Error('not connected'))),
  stop: () => connection?.stop() ?? Promise.resolve(),
  getAdjust: currentAdjust,
  onChange: (run) => set({ run }),
  onFinished: (record) => {
    const entry: HistoryEntry = { ...record, id: newId() };
    set((s) => ({ history: [...s.history, entry] }));
    void storage?.addHistory(entry);
    player.onDrillFinished(record.endReason);
  },
  log,
});

const player = new ProgramPlayer({
  startDrill: (item) => {
    const drill = get().lib.drills[item.drillId];
    if (!drill || get().connection.status !== 'ready') return false;
    const level = isMultiLevel(drill) ? item.level : 1;
    const named = { ...drill, name: displayName(drill, get().settings.language) };
    return runner.start(named, stepsForLevel(drill, level), level, {
      mode: item.mode,
      reps: item.reps,
      timeSeconds: item.timeSeconds,
      pauseSeconds: item.pauseSeconds,
      countdownSeconds: get().settings.countdownSeconds,
    });
  },
  onChange: (program) => set({ program }),
  onCompleted: () => toast(tr('programDone')),
});

function makeConnection(demo: boolean): RobotConnection {
  set({ demo });
  link = demo ? new SimulatedLink() : new CapacitorBleLink();
  return new RobotConnection(link, {
    onStatus: (status, info) => {
      const prev = get().connection;
      if (status === 'ready') {
        set({
          connection: {
            status,
            deviceName: info?.name ?? prev.deviceName ?? get().settings.lastDeviceName,
            since: Date.now(),
            error: null,
          },
        });
        if (info && !demo && link?.canReconnect) {
          updateSettings({
            lastDeviceId: info.deviceId,
            lastDeviceName: info.name ?? get().settings.lastDeviceName,
          });
        }
      } else if (status === 'disconnected') {
        if (runner.isActive) runner.stop('disconnect');
        player.stop();
        const since = prev.since;
        set({ connection: { status, deviceName: prev.deviceName, since: null, error: prev.error } });
        if (since) showSessionSummary(since);
      } else {
        set({ connection: { ...prev, status, deviceName: info?.name ?? prev.deviceName } });
      }
    },
    onDone: () => runner.onRobotDone(),
    onUnexpectedDisconnect: () => {
      toast(tr('robotLost'));
      const s = get().settings;
      if (link?.canReconnect && !demo && s.autoReconnect && s.lastDeviceId)
        void autoReconnect(s.lastDeviceId);
    },
    log,
  });
}

const tr = (key: MessageKey, vars?: Record<string, string | number>) =>
  translate(get().settings.language)(key, vars);

function showSessionSummary(since: number) {
  const sinceIso = new Date(since).toISOString();
  const entries = get().history.filter((h) => h.startedAt >= sinceIso);
  set({
    summary: {
      drills: entries.length,
      balls: entries.reduce((n, e) => n + e.balls, 0),
      activeSeconds: entries.reduce((n, e) => n + e.activeSeconds, 0),
      connectedSeconds: (Date.now() - since) / 1000,
    },
  });
}

// ---------------------------------------------------------------------------------------------
// Startup
// ---------------------------------------------------------------------------------------------

export async function initApp(): Promise<void> {
  try {
    storage = await Storage.open();
    const data = await storage.load();
    set({
      settings: data.settings,
      lib: buildLibrary(data.drills, data.folders),
      history: data.history,
      programs: data.programs,
      notes: data.notes,
    });
    const packs = get().settings.installedPacks;
    if (!packs.includes(SPARRING_PACK)) installSparringPack();
    else if (!packs.includes(SPARRING_V2)) upgradeSparringPack();
  } catch (e) {
    log('Storage unavailable: ' + (e instanceof Error ? e.message : String(e)));
  }
  const demo = get().settings.demoMode || new URLSearchParams(location.search).has('demo');
  connection = makeConnection(demo);
  set({ ready: true });
  void requestPersistentStorage();

  const s = get().settings;
  if (isNative() && s.autoReconnect && s.lastDeviceId && !s.demoMode) {
    void connect({ deviceId: s.lastDeviceId });
  }
}

// ---------------------------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------------------------

export function updateSettings(patch: Partial<Settings>) {
  const settings = { ...get().settings, ...patch };
  set({ settings });
  void storage?.saveSettings(settings);
  if ('demoMode' in patch && get().connection.status === 'disconnected') {
    connection = makeConnection(settings.demoMode);
  }
}

// ---------------------------------------------------------------------------------------------
// Connection
// ---------------------------------------------------------------------------------------------

export const bluetoothAvailable = () =>
  isNative() || get().demo || (typeof navigator !== 'undefined' && 'bluetooth' in navigator);

export async function connect(options?: { deviceId?: string }) {
  if (!connection || get().connection.status !== 'disconnected') return;
  set((s) => ({ connection: { ...s.connection, error: null } }));
  try {
    await connection.connect(options?.deviceId);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // Closing the device picker is not an error worth showing.
    const cancelled = /cancel|chooser|user/i.test(msg);
    set((s) => ({ connection: { ...s.connection, error: cancelled ? null : msg } }));
  }
}

let reconnecting = false;

/** After the robot dropped out (Android app): a few reconnection attempts with growing delays. */
async function autoReconnect(deviceId: string) {
  if (reconnecting) return;
  reconnecting = true;
  for (const delay of [1500, 4000, 10000]) {
    await new Promise((r) => setTimeout(r, delay));
    if (!reconnecting || get().connection.status !== 'disconnected') break;
    toast(tr('reconnecting'));
    await connect({ deviceId });
    if (get().connection.status === 'ready') break;
  }
  reconnecting = false;
}

export async function disconnect() {
  reconnecting = false;
  player.stop();
  if (runner.isActive) runner.stop('user');
  await connection?.stop();
  await connection?.disconnect();
}

export const canReconnect = () => !!connection?.canReconnect;

// ---------------------------------------------------------------------------------------------
// Drills
// ---------------------------------------------------------------------------------------------

/** Steps played for a drill with the current level (single-level drills ignore the level). */
export function stepsToPlay(drillId: string, level?: Level): Step[] {
  const drill = get().lib.drills[drillId];
  if (!drill) return [];
  return stepsForLevel(drill, level ?? get().settings.level);
}

export function playDrill(drillId: string) {
  const { settings, lib, connection: c } = get();
  const drill = lib.drills[drillId];
  if (!drill) return;
  if (c.status !== 'ready') {
    toast(tr('notConnected'));
    return;
  }
  const level = isMultiLevel(drill) ? settings.level : 1;
  const named = { ...drill, name: displayName(drill, settings.language) };
  const ok = runner.start(named, stepsForLevel(drill, level), level, {
    mode: settings.mode,
    reps: settings.reps,
    timeSeconds: settings.timeSeconds,
    pauseSeconds: settings.pauseSeconds,
    countdownSeconds: settings.countdownSeconds,
  });
  if (!ok) toast(tr('noActiveBalls'));
  else updateSettings({ lastPlayedDrillId: drillId });
}

/** Editor test: `passes` passes of the sequence (1: each ball once), or until stopped when 0. */
export function testDrill(name: string, steps: Step[], shuffle: boolean, passes = 0) {
  if (get().connection.status !== 'ready') return toast(tr('notConnected'));
  if (!runner.startTest(name, steps, shuffle, get().settings.pauseSeconds, passes))
    toast(tr('noActiveBalls'));
}

export function playProgram(programId: string) {
  const program = get().programs.find((p) => p.id === programId);
  if (!program) return;
  if (get().connection.status !== 'ready') return toast(tr('notConnected'));
  if (runner.isActive) runner.stop('user');
  if (!player.start(program)) toast(tr('programCannotStart'));
}

export const skipRest = () => player.skipRest();

export function commitPrograms(programs: Program[]) {
  set({ programs });
  void storage?.savePrograms(programs);
}

export function saveDayNote(day: string, note: DayNote | null) {
  const notes = { ...get().notes };
  if (note && (note.text.trim() || note.rating)) notes[day] = note;
  else delete notes[day];
  set({ notes });
  void storage?.saveNotes(notes);
}

export const todayKey = () => localDay(new Date().toISOString());

export function toggleFavorite(drillId: string) {
  const fav = get().settings.favoriteIds;
  updateSettings({
    favoriteIds: fav.includes(drillId) ? fav.filter((id) => id !== drillId) : [...fav, drillId],
  });
}

/** Applies a change that removes something, with an "Undo" button in the toast. */
export function commitLibWithUndo(next: Library, message: string) {
  const prev = get().lib;
  commitLib(next);
  toast(message, { label: tr('undo'), run: () => commitLib(prev) });
}

export async function testBall(ball: Ball): Promise<boolean> {
  if (!connection?.isReady) {
    toast(tr('notConnected'));
    return false;
  }
  try {
    await connection.send(encodeTestBall(applyAdjust(ballToWire(ball), ball, currentAdjust())));
    return true;
  } catch {
    return false;
  }
}

export const stopRun = () => {
  player.stop();
  runner.stop('user');
};
export const togglePause = () => runner.togglePause();
export const skipCountdown = () => runner.skipCountdown();

/** Applies a library change and saves only what changed. */
export function commitLib(next: Library) {
  const prev = get().lib;
  set({ lib: next });
  if (!storage) return;
  for (const [id, d] of Object.entries(next.drills)) {
    if (prev.drills[id] === d) continue;
    if (d.builtIn && !isModifiedFactory(d)) void storage.deleteDrill(id);
    else void storage.saveDrill(d);
  }
  for (const id of Object.keys(prev.drills)) if (!next.drills[id]) void storage.deleteDrill(id);
  if (prev.folders !== next.folders) void storage.saveFolders(next.folders);
}

export function openEditor(drillId: string | null) {
  set({ editing: drillId });
}

// ---------------------------------------------------------------------------------------------
// Data management
// ---------------------------------------------------------------------------------------------

export async function replaceLibrary(lib: Library) {
  set({ lib });
  await storage?.replaceDrills(storedDrills(lib), lib.folders);
}

export async function replacePrograms(programs: Program[]) {
  commitPrograms(programs);
}

export async function replaceNotes(notes: Record<string, DayNote>) {
  set({ notes });
  await storage?.saveNotes(notes);
}

export async function replaceHistory(history: HistoryEntry[]) {
  const sorted = [...history].sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1));
  set({ history: sorted });
  await storage?.replaceHistory(sorted);
}

function markPackInstalled() {
  const installed = get().settings.installedPacks;
  const missing = [SPARRING_PACK, SPARRING_V2].filter((p) => !installed.includes(p));
  if (missing.length) updateSettings({ installedPacks: [...installed, ...missing] });
}

/** Installs the "Sparring" pack once, at startup, with its current values. */
function installSparringPack() {
  const { lib, programs, settings } = get();
  const res = installSparring(lib, programs, settings.language);
  if (res.added) {
    commitLib(res.lib);
    commitPrograms(res.programs);
  }
  markPackInstalled();
}

/** Gives the pack drills of an older install their current values (once, at startup). */
function upgradeSparringPack() {
  const { lib, settings } = get();
  const res = upgradeSparring(lib, settings.language);
  if (res.changed) {
    commitLib(res.lib);
    toast(tr('packUpgraded', { n: res.changed }));
  }
  markPackInstalled();
}

/**
 * Puts the "Sparring" pack back as shipped (from the settings): deleted drills and programs come
 * back and edited ones are reset, with an "Undo" button.
 */
export function resetSparringPack() {
  const { lib, programs, settings } = get();
  const res = resetSparring(lib, programs, settings.language);
  markPackInstalled();
  if (!res.changed) return toast(tr('packComplete'));
  commitLib(res.lib);
  commitPrograms(res.programs);
  toast(tr('packRestored', { n: res.changed }), {
    label: tr('undo'),
    run: () => {
      commitLib(lib);
      commitPrograms(programs);
    },
  });
}

export async function eraseAll() {
  await disconnect();
  await storage?.clearAll();
  location.reload();
}

export function dismissSummary() {
  set({ summary: null });
}

export function setPendingImport(p: AppState['pendingImport']) {
  set({ pendingImport: p });
}

export const isNativeApp = () => isNative();
