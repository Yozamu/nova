import { MSG_DONE_HEX } from '../protocol/constants';
import type { LinkHandlers, LinkInfo, RobotLink } from './link';

const hexToBytes = (hex: string) => Uint8Array.from(hex.match(/../g)!.map((h) => parseInt(h, 16)));

/**
 * Fake robot for development and demos: answers the handshake and reports each sequence as done
 * after the time the real robot would take. `speed` divides that time (tests use a large value).
 */
export class SimulatedLink implements RobotLink {
  readonly canReconnect = true;
  private handlers: LinkHandlers | null = null;
  private doneTimer: ReturnType<typeof setTimeout> | null = null;
  readonly written: Uint8Array[] = [];

  constructor(private readonly speed = 1) {}

  async open(handlers: LinkHandlers): Promise<LinkInfo> {
    this.handlers = handlers;
    handlers.log('Simulated robot connected');
    return { deviceId: 'simulator', name: 'Simulated Nova' };
  }

  async write(bytes: Uint8Array): Promise<void> {
    if (!this.handlers) throw new Error('Not connected');
    this.written.push(bytes);
    const h = this.handlers;
    const reply = (b: Uint8Array, delay = 20) =>
      setTimeout(() => this.handlers === h && h.onNotify(b), delay);
    const first = bytes[0];
    if (first === 0x07) {
      // Challenge: 6 header chars, 12-char serial, then a code.
      reply(new TextEncoder().encode('NOVA00SIMULATOR0001A1B2C3'));
    } else if (first === 0x08 || first === 1 || first === 2) {
      reply(Uint8Array.of(0x01, 0x00));
    } else if (first === 0x81) {
      const count = (bytes.length - 7) / 24;
      const view = new DataView(bytes.buffer, bytes.byteOffset);
      let ms = 0;
      for (let i = 0; i < count; i++) {
        const freq = view.getFloat32(7 + i * 24 + 16, true) - 0.5; // 0..1
        const reps = view.getUint32(7 + i * 24 + 20, true);
        const bpm = 30 + freq * 60;
        ms += (reps * 60000) / Math.max(bpm, 1);
      }
      if (this.doneTimer) clearTimeout(this.doneTimer);
      this.doneTimer = setTimeout(() => {
        this.doneTimer = null;
        if (this.handlers === h) h.onNotify(hexToBytes('aa' + MSG_DONE_HEX));
      }, ms / this.speed);
    } else if (first === 0x80 && bytes[3] === 1) {
      // Stop / pause
      if (this.doneTimer) clearTimeout(this.doneTimer);
      this.doneTimer = null;
    }
  }

  async close(): Promise<void> {
    if (this.doneTimer) clearTimeout(this.doneTimer);
    const h = this.handlers;
    this.handlers = null;
    h?.onDisconnect();
  }

  /** Simulates the robot being switched off or going out of range. */
  dropConnection(): void {
    void this.close();
  }
}
