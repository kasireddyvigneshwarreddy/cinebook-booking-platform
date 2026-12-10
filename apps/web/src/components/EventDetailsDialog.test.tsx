import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EventDetailsDialog from './EventDetailsDialog.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const detail = {
  id: 'event-1',
  title: 'Summer Music Festival',
  slug: 'summer-music-festival',
  description: 'An evening of live music with local and international artists.',
  posterUrl: 'https://example.com/festival.jpg',
  bannerUrl: null,
  venueName: 'Gachibowli Stadium',
  venueAddress: 'Stadium Road',
  startTime: '2027-01-15T18:30:00.000Z',
  endTime: null,
  organizer: 'CineBook Live',
  category: { name: 'Concerts' },
  city: { name: 'Hyderabad', state: 'Telangana' },
  tickets: [
    { id: 'ticket-1', name: 'General Admission', description: 'Standard entry', price: 499, totalQty: 500, soldQty: 120 },
    { id: 'ticket-2', name: 'VIP', description: null, price: 1499, totalQty: 50, soldQty: 50 },
  ],
};

describe('EventDetailsDialog', () => {
  it('loads event details and shows ticket availability', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, data: detail }) }));
    render(<EventDetailsDialog slug="summer-music-festival" onClose={vi.fn()} authToken="" onRequestSignIn={vi.fn()} />);
    expect(await screen.findByRole('heading', { name: 'Summer Music Festival' })).toBeInTheDocument();
    expect(screen.getByText('380 tickets available')).toBeInTheDocument();
    expect(screen.getByText('Sold out')).toBeInTheDocument();
    expect(screen.getByText('₹1,499')).toBeInTheDocument();
  });


  it('lets customers choose ticket quantity and prompts sign-in before checkout', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, data: detail }) }));
    const onRequestSignIn = vi.fn();
    const user = userEvent.setup();
    render(<EventDetailsDialog slug="summer-music-festival" onClose={vi.fn()} authToken="" onRequestSignIn={onRequestSignIn} />);
    await screen.findByRole('heading', { name: 'Summer Music Festival' });
    await user.click(screen.getByRole('button', { name: /increase ticket quantity/i }));
    expect(screen.getByText('₹998')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /sign in to book tickets/i }));
    expect(onRequestSignIn).toHaveBeenCalledOnce();
  });

  it('shows an error state when the event endpoint fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    render(<EventDetailsDialog slug="missing-event" onClose={vi.fn()} authToken="" onRequestSignIn={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn't load this event/i);
  });

  it('closes when the close button is clicked', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, data: detail }) }));
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<EventDetailsDialog slug="summer-music-festival" onClose={onClose} authToken="" onRequestSignIn={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: /close event details/i }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('moves focus into the dialog and traps focus at both keyboard boundaries', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, data: detail }) }));
    const user = userEvent.setup();
    render(<EventDetailsDialog slug="summer-music-festival" onClose={vi.fn()} authToken="" onRequestSignIn={vi.fn()} />);
    await screen.findByRole('heading', { name: 'Summer Music Festival' });

    const closeButton = screen.getByRole('button', { name: /close event details/i });
    const signInButton = screen.getByRole('button', { name: /sign in to book tickets/i });

    expect(closeButton).toHaveFocus();
    await user.keyboard('{Shift>}{Tab}{/Shift}');
    expect(signInButton).toHaveFocus();

    await user.keyboard('{Tab}');
    expect(closeButton).toHaveFocus();
  });

  it('restores focus to the previously focused element when closed', () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, data: detail }) }));
    const view = render(<><button type="button">Open event details</button></>);
    const opener = screen.getByRole('button', { name: 'Open event details' });
    opener.focus();
    view.rerender(
      <>
        <button type="button">Open event details</button>
        <EventDetailsDialog slug="summer-music-festival" onClose={vi.fn()} authToken="" onRequestSignIn={vi.fn()} />
      </>
    );
    view.rerender(<><button type="button">Open event details</button></>);
    expect(opener).toHaveFocus();
  });

  it('closes when Escape is pressed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, data: detail }) }));
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<EventDetailsDialog slug="summer-music-festival" onClose={onClose} authToken="" onRequestSignIn={vi.fn()} />);
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledOnce();
  });

});
