import { CMD_STOP } from '../protocol/constants';
import { onHandshakeNotification, startHandshake, type HandshakeState } from '../protocol/handshake';
import { isDoneNotification, toHex } from '../protocol/packets';
import type { LinkInfo, RobotLink } from './link';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'authenticating' | 'ready';

export interface ConnectionEvents {
  onStatus(status: ConnectionStatus, info?: LinkInfo): void;
  /** The robot finished playing the last sequence. */
  onDone(): void;
  /** The link dropped without the user asking for it. */
  onUnexpectedDisconnect(): void;
  log(message: string): void;
}

const HANDSHAKE_TIMEOUT_MS = 15_000;

/** Connects to the robot, runs the authentication and relays "sequence done" notifications. */
export class RobotConnection {
  private handshake: HandshakeState = 'idle';
  private status: ConnectionStatus = 'disconnected';
  private closingOnPurpose = false;
  private readyWaiter: { resolve: () => void; reject: (e: Error) => void } | null = null;

  constructor(
    private readonly link: RobotLink,
    private readonly events: ConnectionEvents,
  ) {}

  get canReconnect() {
    return this.link.canReconnect;
  }

  get isReady() {
    return this.status === 'ready';
  }

  async connect(deviceId?: string): Promise<LinkInfo> {
    if (this.status !== 'disconnected') throw new Error('Already connected');
    this.closingOnPurpose = false;
    this.setStatus('connecting');
    try {
      const info = await this.link.open(
        {
          onNotify: (bytes) => this.onNotify(bytes),
          onDisconnect: () => this.onLinkDown(),
          log: (m) => this.events.log(m),
        },
        deviceId ? { deviceId } : undefined,
      );
      // The link may have dropped while it was opening.
      if ((this.status as ConnectionStatus) !== 'connecting') throw new Error('Disconnected');
      const ready = new Promise<void>((resolve, reject) => (this.readyWaiter = { resolve, reject }));
      ready.catch(() => {}); // handled through Promise.race below; avoids an unhandled rejection
      this.setStatus('authenticating', info);
      const step = startHandshake();
      this.handshake = step.state;
      await this.link.write(step.send!);
      this.events.log('Handshake started');
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('The robot did not answer the handshake')),
          HANDSHAKE_TIMEOUT_MS,
        );
      });
      try {
        await Promise.race([ready, timeout]);
      } finally {
        clearTimeout(timer);
      }
      this.setStatus('ready', info);
      this.events.log('Ready');
      return info;
    } catch (e) {
      this.events.log('Connect error: ' + (e instanceof Error ? e.message : String(e)));
      this.closingOnPurpose = true;
      await this.link.close().catch(() => {});
      this.reset();
      throw e;
    }
  }

  async disconnect(): Promise<void> {
    if (this.status === 'disconnected') return;
    this.closingOnPurpose = true;
    await this.link.close().catch(() => {});
    this.reset();
  }

  send(bytes: Uint8Array): Promise<void> {
    if (this.status !== 'ready') return Promise.reject(new Error('Robot not connected'));
    return this.link.write(bytes).catch((e) => {
      this.events.log('TX error: ' + (e instanceof Error ? e.message : String(e)));
      throw e;
    });
  }

  /** Stop command; never throws (the robot may already be gone). */
  stop(): Promise<void> {
    if (this.status !== 'ready') return Promise.resolve();
    return this.link.write(CMD_STOP).catch(() => {});
  }

  private onNotify(bytes: Uint8Array) {
    if (this.handshake !== 'ready') {
      this.events.log(`RX ${bytes.length}B (${this.handshake}) ${toHex(bytes).slice(0, 12)}`);
      const step = onHandshakeNotification(this.handshake, bytes);
      this.handshake = step.state;
      if (step.send) void this.link.write(step.send).catch((e) => this.events.log('TX error: ' + e));
      if (step.becameReady) this.readyWaiter?.resolve();
    }
    // Same as the original: the done marker is checked on every notification.
    if (isDoneNotification(bytes) && this.status === 'ready') this.events.onDone();
  }

  private onLinkDown() {
    // Only a drop after the robot was ready counts as "lost" (a failed connect reports its own error).
    const wasUp = this.status === 'ready';
    const unexpected = !this.closingOnPurpose;
    this.readyWaiter?.reject(new Error('Disconnected'));
    this.reset();
    this.events.log('Disconnected');
    if (wasUp && unexpected) this.events.onUnexpectedDisconnect();
  }

  private reset() {
    this.handshake = 'idle';
    this.readyWaiter = null;
    this.setStatus('disconnected');
  }

  private setStatus(s: ConnectionStatus, info?: LinkInfo) {
    if (this.status === s && s === 'disconnected') return;
    this.status = s;
    this.events.onStatus(s, info);
  }
}
