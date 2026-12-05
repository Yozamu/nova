import { describe, expect, it, vi } from 'vitest';
import { RobotConnection, type ConnectionStatus } from './connection';
import { SimulatedLink } from './simulatedLink';
import { encodeSequence, toHex } from '../protocol/packets';

function setup() {
  const link = new SimulatedLink(1000);
  const statuses: ConnectionStatus[] = [];
  const events = {
    onStatus: (s: ConnectionStatus) => statuses.push(s),
    onDone: vi.fn(),
    onUnexpectedDisconnect: vi.fn(),
    log: () => {},
  };
  return { link, statuses, events, conn: new RobotConnection(link, events) };
}

describe('RobotConnection', () => {
  it('authenticates with the robot and reports ready', async () => {
    const t = setup();
    await t.conn.connect();
    expect(t.statuses).toEqual(['connecting', 'authenticating', 'ready']);
    expect(t.link.written.map((b) => toHex(b).slice(0, 2))).toEqual(['07', '08', '01', '02', '80']);
  });

  it('relays done notifications once ready', async () => {
    const t = setup();
    await t.conn.connect();
    await t.conn.send(encodeSequence([{ top: 2000, bottom: 2000, height: 0, drop: 0, freq: 50, reps: 1 }]));
    await vi.waitFor(() => expect(t.events.onDone).toHaveBeenCalledTimes(1));
  });

  it('tells apart a user disconnect from a dropped robot', async () => {
    const t = setup();
    await t.conn.connect();
    await t.conn.disconnect();
    expect(t.events.onUnexpectedDisconnect).not.toHaveBeenCalled();
    await t.conn.connect();
    t.link.dropConnection();
    expect(t.events.onUnexpectedDisconnect).toHaveBeenCalledTimes(1);
    expect(t.statuses.at(-1)).toBe('disconnected');
  });

  it('refuses to send when not connected', async () => {
    const t = setup();
    await expect(t.conn.send(Uint8Array.of(1))).rejects.toThrow();
  });

  it('a drop during the connection is reported as a failed connect, not as a lost robot', async () => {
    const t = setup();
    const pending = t.conn.connect();
    t.link.dropConnection();
    await expect(pending).rejects.toThrow();
    expect(t.events.onUnexpectedDisconnect).not.toHaveBeenCalled();
    expect(t.statuses.at(-1)).toBe('disconnected');
  });
});
