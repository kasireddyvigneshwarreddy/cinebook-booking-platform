import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import ShowtimeBookingPanel from './ShowtimeBookingPanel.js';

vi.mock('socket.io-client', () => ({ io: vi.fn(() => ({ emit: vi.fn(), on: vi.fn(), off: vi.fn(), disconnect: vi.fn() })) }));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ShowtimeBookingPanel error state', () => {
  it('announces an unavailable showtime service through an alert', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    render(<ShowtimeBookingPanel movieId="movie-1" authToken="" onRequestSignIn={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/showtimes are temporarily unavailable/i);
  });
});