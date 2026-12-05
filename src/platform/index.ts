/**
 * Everything that differs between the browser (PWA) and the Android app lives here, so the rest of
 * the code does not care where it runs.
 */
import { Capacitor } from '@capacitor/core';

export const isNative = () => Capacitor.isNativePlatform();

// ---------- Screen kept on while a drill runs ----------

let webLock: WakeLockSentinel | null = null;
let wantAwake = false;

export async function keepAwake(on: boolean): Promise<void> {
  wantAwake = on;
  try {
    if (isNative()) {
      const { KeepAwake } = await import('@capacitor-community/keep-awake');
      await (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep());
      return;
    }
    if (on && 'wakeLock' in navigator && (!webLock || webLock.released)) {
      webLock = await navigator.wakeLock.request('screen');
    } else if (!on && webLock) {
      await webLock.release();
      webLock = null;
    }
  } catch {
    // Not supported or refused: the drill still runs.
  }
}

// The browser drops the wake lock when the page is hidden: take it again when it comes back.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && wantAwake) void keepAwake(true);
  });
}

// ---------- Vibration ----------

export async function vibrate(ms = 50): Promise<void> {
  try {
    if (isNative()) {
      const { Haptics } = await import('@capacitor/haptics');
      await Haptics.vibrate({ duration: ms });
    } else navigator.vibrate?.(ms);
  } catch {
    // ignore
  }
}

// ---------- Files ----------

/** Saves a text file: download in the browser, share sheet in the Android app. */
export async function saveTextFile(fileName: string, content: string, mime: string): Promise<void> {
  if (isNative()) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const written = await Filesystem.writeFile({
      path: fileName,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({ title: fileName, files: [written.uri] });
    return;
  }
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Lets the user pick a file and returns its text (null if cancelled). */
export function pickTextFile(accept: string): Promise<{ name: string; text: string } | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = async () => {
      const file = input.files?.[0];
      resolve(file ? { name: file.name, text: await file.text() } : null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

// ---------- Sharing ----------

export async function shareText(title: string, text: string, url?: string): Promise<boolean> {
  try {
    if (isNative()) {
      const { Share } = await import('@capacitor/share');
      await Share.share({ title, text, url });
      return true;
    }
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return true;
    }
  } catch {
    // Dismissing the share sheet is not an error.
    return true;
  }
  return false;
}

export const canShare = () => isNative() || typeof navigator.share === 'function';

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// ---------- QR code scanning ----------

export const canScanQr = () => isNative() || 'BarcodeDetector' in window;

/** Scans one QR code with the camera. Returns its text, or null if cancelled. */
export async function scanQr(): Promise<string | null> {
  if (isNative()) {
    const { BarcodeScanner, BarcodeFormat } = await import('@capacitor-mlkit/barcode-scanning');
    const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
    if (!available) {
      // The install only starts here (Google Play downloads the scanner); the user retries a bit later.
      await BarcodeScanner.installGoogleBarcodeScannerModule();
      throw new Error('scanner-installing');
    }
    const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode] });
    return barcodes[0]?.rawValue ?? null;
  }
  const { scanWithBarcodeDetector } = await import('./webQrScanner');
  return scanWithBarcodeDetector();
}

// ---------- Speech ----------

export async function speak(text: string, lang: string): Promise<void> {
  try {
    if (isNative()) {
      const { TextToSpeech } = await import('@capacitor-community/text-to-speech');
      await TextToSpeech.speak({ text, lang, rate: 1.1 });
      return;
    }
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      u.rate = 1.1;
      speechSynthesis.speak(u);
    }
  } catch {
    // ignore
  }
}

export const canSpeak = () => isNative() || (typeof window !== 'undefined' && 'speechSynthesis' in window);

// ---------- Beeps ----------

let audio: AudioContext | null = null;

/** Short beep; `high` for the "go" and the end of a drill. */
export function beep(high = false, durationMs = 120): void {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = high ? 1320 : 880;
    gain.gain.setValueAtTime(0.25, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + durationMs / 1000);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + durationMs / 1000);
  } catch {
    // No audio: ignore.
  }
}
