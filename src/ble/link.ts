/** Low-level link to a robot: a real Bluetooth device or the built-in simulator. */
export interface RobotLink {
  /**
   * Opens the link. With `deviceId`, reconnects to a known robot without the device picker
   * (only possible where `canReconnect` is true).
   */
  open(handlers: LinkHandlers, options?: { deviceId?: string }): Promise<LinkInfo>;
  write(bytes: Uint8Array): Promise<void>;
  close(): Promise<void>;
  /** True when a known device can be reconnected without the picker (Android app). */
  readonly canReconnect: boolean;
}

export interface LinkHandlers {
  onNotify(bytes: Uint8Array): void;
  onDisconnect(): void;
  log(message: string): void;
}

export interface LinkInfo {
  deviceId: string;
  name?: string;
}

export function dataViewToBytes(dv: DataView): Uint8Array {
  // Copy only the bytes the view covers (its buffer can be larger on some platforms).
  return new Uint8Array(dv.buffer.slice(dv.byteOffset, dv.byteOffset + dv.byteLength));
}
