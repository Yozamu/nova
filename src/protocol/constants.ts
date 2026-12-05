/** Bluetooth identifiers and fixed commands of the Nova S Pro robot (from the original app). */

/** 16-bit advertised service 0xFEFF, as a full 128-bit UUID. */
export const ADVERTISED_SERVICE = '0000feff-0000-1000-8000-00805f9b34fb';
export const CONTROL_SERVICE = '02f00000-0000-0000-0000-00000000fe00';
export const NOTIFY_CHAR = '02f00000-0000-0000-0000-00000000ff02';
export const WRITE_CHAR = '02f00000-0000-0000-0000-00000000ff01';

export const SALT = 'Mjgx1jAwXDBaMFcxCz3JBgNVBAYT4kJF7Rkw';

/** Hex fragment the robot sends when it has finished playing a ball sequence. */
export const MSG_DONE_HEX = '00020300050100';

export const CMD_HANDSHAKE_START = Uint8Array.of(0x07, 0, 0, 0);
export const CMD_AUTH_STEP_1 = Uint8Array.of(1, 0, 0);
export const CMD_AUTH_STEP_2 = Uint8Array.of(2, 0, 0);
export const CMD_READY = Uint8Array.of(0x80, 1, 0, 0);
/** Stops the current sequence. The original app also uses it to pause. */
export const CMD_STOP = Uint8Array.of(0x80, 1, 0, 1);

export const RPM_MIN = 400;
export const RPM_MAX = 7500;
