/** Minimal QR scanner for the browser, using the camera and the BarcodeDetector API (Chrome Android). */

interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}
declare const BarcodeDetector: { new (options: { formats: string[] }): BarcodeDetectorLike };

export async function scanWithBarcodeDetector(): Promise<string | null> {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
  const detector = new BarcodeDetector({ formats: ['qr_code'] });

  const overlay = document.createElement('div');
  overlay.className = 'qr-scan-overlay';
  const video = document.createElement('video');
  video.playsInline = true;
  video.muted = true;
  video.srcObject = stream;
  const cancel = document.createElement('button');
  cancel.className = 'btn btn-outline';
  cancel.textContent = '✕';
  overlay.append(video, cancel);
  document.body.appendChild(overlay);
  await video.play();

  return new Promise((resolve) => {
    let done = false;
    const finish = (value: string | null) => {
      if (done) return;
      done = true;
      stream.getTracks().forEach((t) => t.stop());
      overlay.remove();
      resolve(value);
    };
    cancel.onclick = () => finish(null);
    const tick = async () => {
      if (done) return;
      try {
        const codes = await detector.detect(video);
        if (codes[0]?.rawValue) return finish(codes[0].rawValue);
      } catch {
        // keep trying
      }
      setTimeout(tick, 250);
    };
    void tick();
  });
}
