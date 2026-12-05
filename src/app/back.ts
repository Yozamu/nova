import { useEffect, useRef } from 'react';
import { isNative } from '../platform';

/**
 * Back navigation: the Android back button and the browser's back close the topmost screen, sheet or
 * dialog instead of leaving the app. Components register a handler while they are open.
 */
type Entry = { id: number; run: () => void };
const stack: Entry[] = [];
let seq = 0;
let webEntryPushed = false;

/**
 * Browser: one extra history entry catches "back" while something is open. It is never removed by
 * code (history.back() races with the next screen opening); at worst one later "back" does nothing.
 */
function syncWebHistory() {
  if (isNative()) return;
  if (stack.length > 0 && !webEntryPushed) {
    history.pushState({ novaBack: true }, '');
    webEntryPushed = true;
  }
}

/** Runs the topmost handler. Returns false when nothing was open. */
export function goBack(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.run();
  return true;
}

let installed = false;

/** Installs the listeners once (Android back button, browser back). */
export async function installBackHandling(): Promise<void> {
  if (installed) return;
  installed = true;
  if (isNative()) {
    const { App } = await import('@capacitor/app');
    await App.addListener('backButton', () => {
      // On the home screen, go to the background instead of quitting: the robot stays connected.
      if (!goBack()) void App.minimizeApp();
    });
    return;
  }
  window.addEventListener('popstate', () => {
    webEntryPushed = false;
    goBack();
    // Still something open: keep an entry so the next "back" is caught too.
    queueMicrotask(syncWebHistory);
  });
}

/** While `active`, the back button calls `onBack` (the latest one registered wins). */
export function useBack(active: boolean, onBack: () => void): void {
  const fn = useRef(onBack);
  fn.current = onBack;
  useEffect(() => {
    if (!active) return;
    const entry: Entry = { id: ++seq, run: () => fn.current() };
    stack.push(entry);
    syncWebHistory();
    return () => {
      const i = stack.findIndex((e) => e.id === entry.id);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [active]);
}
