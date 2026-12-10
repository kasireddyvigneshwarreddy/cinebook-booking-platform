import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/prisma.js', () => ({
  prisma: { movie: { findFirst: vi.fn(), findMany: vi.fn() }, event: { findMany: vi.fn() }, review: { findMany: vi.fn() } },
}));

import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

describe('Movie detail endpoint', () => {
  const app = createApp();
  beforeEach(() => vi.clearAllMocks());

  it('resolves a movie by slug and includes ordered cast and recent reviews', async () => {
    vi.mocked(prisma.movie.findFirst).mockResolvedValueOnce({
      id: 'movie-1', slug: 'crimson-horizon', title: 'Crimson Horizon',
      cast: [{ id: 'cast-1', sortOrder: 1 }],
      reviews: [{ id: 'review-1', rating: 5 }],
    } as never);

    const response = await request(app).get('/api/movies/crimson-horizon');

    expect(response.status).toBe(200);
    expect(response.body.data.title).toBe('Crimson Horizon');
    expect(prisma.movie.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { OR: [{ id: 'crimson-horizon' }, { slug: 'crimson-horizon' }] },
      include: expect.objectContaining({
        cast: { orderBy: { sortOrder: 'asc' } },
        reviews: expect.objectContaining({ orderBy: { createdAt: 'desc' }, take: 20 }),
      }),
    }));
  });

  it('returns a not-found response for an unknown movie slug', async () => {
    vi.mocked(prisma.movie.findFirst).mockResolvedValueOnce(null as never);

    const response = await request(app).get('/api/movies/no-such-movie');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});