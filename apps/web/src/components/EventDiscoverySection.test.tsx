import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EventDiscoverySection from './EventDiscoverySection.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const event = {
  id: 'event-1',
  title: 'Summer Music Festival',
  slug: 'summer-music-festival',
  description: 'An evening of live music.',
  posterUrl: 'https://example.com/festival.jpg',
  venueName: 'Gachibowli Stadium',
  startTime: '2027-01-15T18:30:00.000Z',
  category: { name: 'Concerts', slug: 'concerts' },
  city: { name: 'Hyderabad', slug: 'hyderabad' },
  tickets: [{ id: 'ticket-1', name: 'General Admission', price: 499 }],
};

describe('EventDiscoverySection', () => {
  it('loads and displays upcoming events for the selected city', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: [event], pagination: { page: 1, limit: 8, hasMore: false } }),
    }));
    render(<EventDiscoverySection city="Hyderabad" authToken="" onRequestSignIn={vi.fn()} />);
    expect(await screen.findByRole('heading', { name: 'Summer Music Festival' })).toBeInTheDocument();
    expect(screen.getByText('From ₹499')).toBeInTheDocument();
    await waitFor(() => expect(fetch).toHaveBeenCalledWith(expect.stringContaining('citySlug=hyderabad'), expect.anything()));
  });

  it('sends search and category filters to the events API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: [event], pagination: { page: 1, limit: 8, hasMore: false } }),
    }));
    const user = userEvent.setup();
    render(<EventDiscoverySection city="Guntur" authToken="" onRequestSignIn={vi.fn()} />);
    await user.type(screen.getByRole('textbox', { name: /search events/i }), 'music');
    await user.click(screen.getByRole('button', { name: 'Concerts' }));
    await waitFor(() => expect(fetch).toHaveBeenLastCalledWith(expect.stringContaining('citySlug=guntur'), expect.anything()));
    await waitFor(() => expect(fetch).toHaveBeenLastCalledWith(expect.stringContaining('search=music'), expect.anything()));
    expect(screen.getByRole('button', { name: 'Concerts' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows a useful empty state when no events match', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: [], pagination: { page: 1, limit: 8, hasMore: false } }),
    }));
    render(<EventDiscoverySection city="Vijayawada" authToken="" onRequestSignIn={vi.fn()} />);
    expect(await screen.findByText(/no upcoming events found/i)).toBeInTheDocument();
  });

  it('handles an unavailable events API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<EventDiscoverySection city="Hyderabad" authToken="" onRequestSignIn={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/temporarily unavailable/i);
  });
});
