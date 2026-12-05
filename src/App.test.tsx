import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';

describe('App (smoke test with the simulated robot)', () => {
  it('connects to the simulated robot and lists the factory drills', async () => {
    history.replaceState(null, '', '/?demo');
    render(<App />);
    await screen.findByText(/Push\(B\)|Poussette R/);
    expect(screen.getByText(/Drive\(F\)|Drive CD/)).toBeTruthy();
    const connect = screen.getByRole('button', { name: /Connect the robot|Connecter le robot/ });
    await userEvent.click(connect);
    await waitFor(
      () => expect(screen.getByRole('button', { name: /^(Disconnect|Déconnecter)$/ })).toBeTruthy(),
      {
        timeout: 3000,
      },
    );
  });
});
