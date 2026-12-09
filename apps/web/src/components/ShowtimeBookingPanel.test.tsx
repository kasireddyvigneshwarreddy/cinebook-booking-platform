import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ShowtimeBookingPanel from './ShowtimeBookingPanel.js';

vi.mock('socket.io-client', () => ({ io: vi.fn(() => ({ emit: vi.fn(), on: vi.fn(), off: vi.fn(), disconnect: vi.fn() })) }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const show = {
  id: 'show-1', startTime: '2026-12-10T18:30:00.000Z', endTime: '2026-12-10T21:00:00.000Z',
  language: 'English', format: '2D', silverPrice: 160, goldPrice: 240, premiumPrice: 360,
  screen: { name: 'Screen 1', theatre: { id: 'theatre-1', name: 'Cineplex Central', address: 'Main Road', city: { name: 'Guntur', slug: 'guntur' } } },
};
const seats = [
  { showSeatId: 'seat-a1', seatId: 'a1', rowLabel: 'A', seatNumber: 1, code: 'A1', category: 'SILVER', price: 160, status: 'AVAILABLE' },
  { showSeatId: 'seat-a2', seatId: 'a2', rowLabel: 'A', seatNumber: 2, code: 'A2', category: 'GOLD', price: 240, status: 'BOOKED' },
];

describe('ShowtimeBookingPanel', () => {
  it('loads showtimes and displays an interactive seat map with a running total', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: [show] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: { seats } }) }));
    const user = userEvent.setup();
    render(<ShowtimeBookingPanel movieId="movie-1" authToken="" onRequestSignIn={vi.fn()} />);
    await user.click(await screen.findByRole('button', { name: /cineplex central/i }));
    const availableSeat = await screen.findByRole('button', { name: /seat a1/i });
    expect(screen.getByRole('button', { name: /seat a2/i })).toBeDisabled();
    await user.click(availableSeat);
    expect(availableSeat).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('₹160', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByText(/1 seat selected/i)).toBeInTheDocument();
  });

  it('shows an empty state when there are no upcoming showtimes', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, data: [] }) }));
    render(<ShowtimeBookingPanel movieId="movie-2" authToken="" onRequestSignIn={vi.fn()} />);
    expect(await screen.findByText(/no upcoming showtimes/i)).toBeInTheDocument();
  });
  it('requires sign-in before attempting to lock selected seats', async () => {
    const onRequestSignIn = vi.fn();
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: [show] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: { seats } }) }));
    const user = userEvent.setup();
    render(<ShowtimeBookingPanel movieId="movie-1" authToken="" onRequestSignIn={onRequestSignIn} />);
    await user.click(await screen.findByRole('button', { name: /cineplex central/i }));
    await user.click(await screen.findByRole('button', { name: /seat a1/i }));
    await user.click(screen.getByRole('button', { name: /sign in to lock seats/i }));
    expect(onRequestSignIn).toHaveBeenCalledOnce();
  });

  it('posts selected seats with the bearer token and displays the hold countdown', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: [show] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: { seats } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: { lockedSeatIds: ['seat-a1'], lockedUntil: new Date(Date.now() + 600000).toISOString() } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: { seats: [{ ...seats[0], status: 'LOCKED' }, seats[1]] } }) });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<ShowtimeBookingPanel movieId="movie-1" authToken="test-token" onRequestSignIn={vi.fn()} />);
    await user.click(await screen.findByRole('button', { name: /cineplex central/i }));
    await user.click(await screen.findByRole('button', { name: /seat a1/i }));
    await user.click(screen.getByRole('button', { name: /lock seats & continue/i }));
    expect(await screen.findByText(/1 seats held/i)).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent(/time left/i);
    const lockCall = fetchMock.mock.calls.find(([url, options]) => String(url).endsWith('/lock') && options?.method === 'POST');
    expect(lockCall?.[1]?.headers).toMatchObject({ Authorization: 'Bearer test-token' });
    expect(JSON.parse(String(lockCall?.[1]?.body))).toEqual({ showSeatIds: ['seat-a1'] });
  });

});
