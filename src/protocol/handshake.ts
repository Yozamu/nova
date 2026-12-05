import { CMD_AUTH_STEP_1, CMD_AUTH_STEP_2, CMD_HANDSHAKE_START, CMD_READY, SALT } from './constants';
import { md5 } from './md5';

export type HandshakeState = 'idle' | 'handshake' | 'auth_1' | 'auth_2' | 'auth_3' | 'ready';

export interface HandshakeStep {
  state: HandshakeState;
  /** Bytes to write to the robot, if any. */
  send?: Uint8Array;
  /** True on the step that completes the authentication. */
  becameReady?: boolean;
}

export function startHandshake(): HandshakeStep {
  return { state: 'handshake', send: CMD_HANDSHAKE_START };
}

/** Answer to the robot's challenge: 0x08 0x20 0x00 + ascii md5(serial + salt chars + code). */
export function challengeResponse(challenge: string): Uint8Array | null {
  if (challenge.length <= 18) return null;
  const serial = challenge.slice(6, 18);
  const code = challenge.slice(18);
  let toHash = serial;
  for (let i = 0; i < serial.length; i++) toHash += SALT[serial.charCodeAt(i) % 0x24];
  toHash += code;
  const hash = new TextEncoder().encode(md5(toHash));
  const resp = new Uint8Array(3 + hash.length);
  resp.set([0x08, 0x20, 0x00], 0);
  resp.set(hash, 3);
  return resp;
}

/**
 * Advances the authentication on each notification from the robot.
 * Same sequence as the original app: challenge → md5 answer → step 1 → step 2 → ready command.
 */
export function onHandshakeNotification(state: HandshakeState, bytes: Uint8Array): HandshakeStep {
  switch (state) {
    case 'handshake': {
      const resp = challengeResponse(new TextDecoder().decode(bytes));
      return resp ? { state: 'auth_1', send: resp } : { state };
    }
    case 'auth_1':
      return { state: 'auth_2', send: CMD_AUTH_STEP_1 };
    case 'auth_2':
      return { state: 'auth_3', send: CMD_AUTH_STEP_2 };
    case 'auth_3':
      return { state: 'ready', send: CMD_READY, becameReady: true };
    default:
      return { state };
  }
}
