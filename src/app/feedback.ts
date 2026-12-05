import { beep, keepAwake, speak, vibrate } from '../platform';
import { translate } from '../i18n';
import { useApp } from './store';
import type { RunSnapshot } from '../domain/runner';

/**
 * Side effects of a running drill: screen kept on, countdown beeps / voice, vibration at the end.
 * Driven by the run state, so the runner itself stays free of platform code.
 */
export function startFeedback(): () => void {
  let prev: RunSnapshot = useApp.getState().run;
  return useApp.subscribe((state) => {
    const run = state.run;
    if (run === prev) return;
    const before = prev;
    prev = run;
    const { sound, voice, vibration, language } = state.settings;
    const t = translate(language);
    const lang = language === 'fr' ? 'fr-FR' : 'en-US';

    const wasActive = before.phase !== 'idle';
    const isActive = run.phase !== 'idle';
    if (isActive !== wasActive) void keepAwake(isActive);

    if (run.phase === 'countdown' && run.countdown !== before.countdown) {
      if (run.countdown === 'GO') {
        if (sound) beep(true, 250);
        if (voice) void speak(t('go').replace('!', ''), lang);
      } else if (typeof run.countdown === 'number') {
        if (sound) beep(false);
        if (voice) void speak(String(run.countdown), lang);
      }
    }

    // End of a drill (not a test): long beep + vibration when it completed on its own.
    if (wasActive && !isActive && !before.test) {
      const completed = before.mode === 'reps' ? before.remaining <= 1 : before.remaining <= 1;
      if (completed) {
        if (sound) {
          beep(true, 180);
          setTimeout(() => beep(true, 400), 250);
        }
        if (vibration) void vibrate(300);
        if (voice) void speak(t('drillDone'), lang);
      }
    }
  });
}
