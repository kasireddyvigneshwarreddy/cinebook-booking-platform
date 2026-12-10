import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BookingHistoryPanel from './BookingHistoryPanel.js';

afterEach(() => vi.restoreAllMocks());

describe('BookingHistoryPanel', () => {
  it('loads and displays the signed-in customer booking history', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      success: true,
      data: [{
        id: 'booking-1',
        bookingCode: 'CBABC123',
        status: 'CONFIRMED',
        createdAt: '2026-12-09T08:00:00.000Z',
        totalAmount: 420,
        bookingSeats: [{ seatCode: 'A1' }, { seatCode: 'A2' }],
        show: {
          startTime: '2026-12-10T18:30:00.000Z',
          movie: { title: 'Crimson Horizon' },
          screen: { theatre: { name: 'Cineplex Central' } },
        },
      }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const onClose = vi.fn();

    render(<BookingHistoryPanel authToken="customer-token" onClose={onClose} />);

    expect(await screen.findByText('Crimson Horizon')).toBeInTheDocument();
    expect(screen.getByText('CBABC123')).toBeInTheDocument();
    expect(screen.getByText(/Seats: A1, A2/)).toBeInTheDocument();
    expect(screen.getByText('Cineplex Central')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/bookings/mine?limit=20', expect.objectContaining({
      headers: { Authorization: 'Bearer customer-token' },
    }));

    fireEvent.click(screen.getByRole('button', { name: /close booking history/i }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('shows an empty state when the customer has no bookings', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      success: true,
      data: [],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })));

    render(<BookingHistoryPanel authToken="customer-token" onClose={vi.fn()} />);

    expect(await screen.findByText(/haven’t booked anything yet/i)).toBeInTheDocument();
  });

  it('shows an API error without hiding the panel', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      success: false,
      error: { message: 'Session expired.' },
    }), { status: 401, headers: { 'Content-Type': 'application/json' } })));

    render(<BookingHistoryPanel authToken="expired-token" onClose={vi.fn()} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Session expired.');
  });
});
