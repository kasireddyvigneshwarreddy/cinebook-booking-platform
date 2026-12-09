import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('CineBook customer discovery', () => {
  it('renders the main navigation and cinematic hero', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<App />);
    expect(screen.getByRole('navigation', { name: /main navigation/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /stories worth stepping out for/i })).toBeInTheDocument();
    expect(await screen.findByText(/your cinema lineup is getting ready/i)).toBeInTheDocument();
  });

  it('allows visitors to change their selected city', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByRole('combobox', { name: /choose city/i }), 'Guntur');
    expect(screen.getByRole('combobox', { name: /choose city/i })).toHaveValue('Guntur');
  });

  it('opens a movie details page from a discovery card', async () => {
    const movieSummary = {
      id: 'movie-1', title: 'The Last Horizon', slug: 'the-last-horizon', posterUrl: '',
      durationMins: 142, language: 'English', certificate: 'U/A', ratingAvg: 8.4,
      genres: [{ name: 'Adventure' }],
    };
    const movieDetails = {
      ...movieSummary, synopsis: 'A pilot discovers a new world beyond the stars.',
      bannerUrl: null, trailerUrl: null, formats: ['2D'], releaseDate: '2026-11-20T00:00:00.000Z',
      status: 'NOW_SHOWING', ratingCount: 125, genres: [{ id: 'genre-1', name: 'Adventure' }],
      cast: [], reviews: [],
    };
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: [movieSummary] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: movieDetails }) }));
    const user = userEvent.setup();
    render(<App />);
    const viewMovieActions = await screen.findAllByRole('button', { name: /view movie/i });
    await user.click(viewMovieActions[viewMovieActions.length - 1]);
    expect(await screen.findByRole('heading', { name: 'The Last Horizon' })).toBeInTheDocument();
    expect(screen.getByText(/pilot discovers a new world/i)).toBeInTheDocument();
  });
});
