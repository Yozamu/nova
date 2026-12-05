import { BleClient } from '@capacitor-community/bluetooth-le';
import { Capacitor } from '@capacitor/core';
import { ADVERTISED_SERVICE, CONTROL_SERVICE, NOTIFY_CHAR, WRITE_CHAR } from '../protocol/constants';
import { dataViewToBytes, type LinkHandlers, type LinkInfo, type RobotLink } from './link';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Bluetooth link through @capacitor-community/bluetooth-le: native Bluetooth in the Android app,
 * Web Bluetooth in the browser. Mirrors the connection steps of the original app.
 */
export class CapacitorBleLink implements RobotLink {
  private deviceId: string | null = null;
  private writeMode: 'withResponse' | 'withoutResponse' = 'withResponse';
  private initialized = false;
  private writeQueue: Promise<void> = Promise.resolve();
  private log: ((m: string) => void) | null = null;

  readonly canReconnect = Capacitor.isNativePlatform();

  async open(handlers: LinkHandlers, options?: { deviceId?: string }): Promise<LinkInfo> {
    if (!this.initialized) {
      await BleClient.initialize({ androidNeverForLocation: true });
      this.initialized = true;
    }
    if (Capacitor.isNativePlatform() && !(await BleClient.isEnabled())) {
      handlers.log('Bluetooth is off, asking to enable it');
      await BleClient.requestEnable();
    }

    let deviceId = options?.deviceId;
    let name: string | undefined;
    if (!deviceId) {
      handlers.log('Scanning...');
      const device = await BleClient.requestDevice({
        services: [ADVERTISED_SERVICE],
        optionalServices: [CONTROL_SERVICE],
      });
      deviceId = device.deviceId;
      name = device.name;
      handlers.log('Device selected');
    } else {
      handlers.log('Reconnecting to the last robot...');
    }

    await BleClient.connect(deviceId, () => {
      this.deviceId = null;
      handlers.onDisconnect();
    });
    this.deviceId = deviceId;
    handlers.log('GATT connected');

    // Same preference as the original app: write with response when the robot offers it.
    try {
      const services = await BleClient.getServices(deviceId);
      const control = services.find((s) => s.uuid.toLowerCase() === CONTROL_SERVICE);
      if (!control) throw new Error('Robot control service not found');
      handlers.log('Service found');
      const writeChar = control.characteristics.find((c) => c.uuid.toLowerCase() === WRITE_CHAR);
      this.writeMode =
        writeChar?.properties.write || !writeChar?.properties.writeWithoutResponse
          ? 'withResponse'
          : 'withoutResponse';
    } catch (e) {
      if (e instanceof Error && e.message.includes('not found')) throw e;
      // Listing services can fail on some browsers; writes then fall back on their own (see write()).
      handlers.log('Could not read the characteristics, assuming write with response');
      this.writeMode = 'withResponse';
    }
    this.log = handlers.log;
    handlers.log(`Write mode: ${this.writeMode}`);

    await BleClient.startNotifications(deviceId, CONTROL_SERVICE, NOTIFY_CHAR, (value) =>
      handlers.onNotify(dataViewToBytes(value)),
    );
    handlers.log('Notifications on');
    // Like the original: give the stack a moment to finish subscribing before the handshake.
    await sleep(300);
    return { deviceId, name };
  }

  write(bytes: Uint8Array): Promise<void> {
    const run = async () => {
      if (!this.deviceId) throw new Error('Not connected');
      const view = new DataView(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
      if (this.writeMode === 'withoutResponse') {
        await BleClient.writeWithoutResponse(this.deviceId, CONTROL_SERVICE, WRITE_CHAR, view);
        return;
      }
      try {
        await BleClient.write(this.deviceId, CONTROL_SERVICE, WRITE_CHAR, view);
      } catch (e) {
        // The characteristic may only accept writes without response: switch once and retry.
        if (!this.deviceId || !/not ?supported|not permitted/i.test(String(e))) throw e;
        this.writeMode = 'withoutResponse';
        this.log?.('Switching to write without response');
        await BleClient.writeWithoutResponse(this.deviceId, CONTROL_SERVICE, WRITE_CHAR, view);
      }
    };
    // Writes are serialized: the robot must receive packets one after the other.
    const p = this.writeQueue.then(run);
    this.writeQueue = p.catch(() => {});
    return p;
  }

  async close(): Promise<void> {
    if (this.deviceId) {
      const id = this.deviceId;
      await BleClient.disconnect(id).catch(() => {});
    }
  }
}
