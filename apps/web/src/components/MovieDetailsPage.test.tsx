import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MovieDetailsPage from './MovieDetailsPage.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const movie = {
  id: 'movie-1', title: 'The Last Horizon', slug: 'the-last-horizon',
  synopsis: 'A pilot discovers a new world beyond the stars.',
  posterUrl: 'https://example.com/poster.jpg', bannerUrl: null, trailerUrl: 'https://example.com/trailer',
  durationMins: 142, language: 'English', formats: ['2D', 'IMAX'], certificate: 'U/A',
  releaseDate: '2026-11-20T00:00:00.000Z', status: 'NOW_SHOWING', ratingAvg: 8.4, ratingCount: 125,
  genres: [{ id: 'genre-1', name: 'Adventure' }],
  cast: [{ id: 'cast-1', name: 'Alex Morgan', roleType: 'ACTOR', characterName: 'Captain Ray', imageUrl: null }],
  reviews: [{ id: 'review-1', rating: 5, title: 'A brilliant journey', comment: 'Beautiful visuals and a moving story.', createdAt: '2026-12-01T00:00:00.000Z', user: { name: 'Sam' } }],
};

describe('MovieDetailsPage', () => {
  it('loads movie synopsis, cast, reviews and trailer link', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith('/api/movies/')) {
        return {
          ok: true,
          json: async () => ({ success: true, data: movie }),
        };
      }
      if (url.startsWith('/api/shows?')) {
        return {
          ok: true,
          json: async () => ({ success: true, data: [] }),
        };
      }
      return { ok: true, json: async () => ({ success: true, data: { seats: [] } }) };
    }));
    render(<MovieDetailsPage slug="the-last-horizon" onBack={vi.fn()} authToken="" onRequestSignIn={vi.fn()} />);
    expect(await screen.findByRole('heading', { name: 'The Last Horizon' })).toBeInTheDocument();
    expect(screen.getByText(/pilot discovers a new world/i)).toBeInTheDocument();
    expect(screen.getByText('Alex Morgan')).toBeInTheDocument();
    expect(screen.getByText('A brilliant journey')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /watch trailer/i })).toHaveAttribute('href', movie.trailerUrl);
  });

  it('shows a useful not-found message and returns to discovery', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    const onBack = vi.fn();
    const user = userEvent.setup();
    render(<MovieDetailsPage slug="missing-movie" onBack={onBack} authToken="" onRequestSignIn={vi.fn()} />);
    expect(await screen.findByText(/could not find this movie/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /back to movies/i }));
    expect(onBack).toHaveBeenCalledOnce();
  });
});
