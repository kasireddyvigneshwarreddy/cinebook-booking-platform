import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    city: { findMany: vi.fn() },
    movie: { findMany: vi.fn(), findFirst: vi.fn() },
    event: { findMany: vi.fn() },
    review: { findMany: vi.fn() },
  },
}));

import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

describe('Movies and cities routes', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /api/cities returns active cities', async () => {
    vi.mocked(prisma.city.findMany).mockResolvedValueOnce([
      { id: 'c1', name: 'Hyderabad', state: 'Telangana', slug: 'hyderabad', isActive: true, createdAt: new Date(), updatedAt: new Date() },
    ]);

    const res = await request(app).get('/api/cities');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe('Hyderabad');
  });

  it('GET /api/movies applies filters and returns movie list', async () => {
    vi.mocked(prisma.movie.findMany).mockResolvedValueOnce([
      { id: 'm1', title: 'Crimson Horizon', slug: 'crimson-horizon', genres: [] } as never,
    ]);

    const res = await request(app).get('/api/movies?language=English&trending=true');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data[0].title).toBe('Crimson Horizon');
  });

  it('GET /api/movies/suggestions returns movie and event suggestions', async () => {
    vi.mocked(prisma.movie.findMany).mockResolvedValueOnce([{ id: 'm1', title: 'Crimson Horizon' } as never]);
    vi.mocked(prisma.event.findMany).mockResolvedValueOnce([]);

    const res = await request(app).get('/api/movies/suggestions?q=Crimson');
    expect(res.status).toBe(200);
    expect(res.body.data.movies).toHaveLength(1);
    expect(res.body.data.events).toHaveLength(0);
  });

  it('POST /api/movies/m1/reviews requires authentication', async () => {
    const res = await request(app).post('/api/movies/m1/reviews').send({
      rating: 5,
      comment: 'Incredible visuals!',
    });
    expect(res.status).toBe(401);
  });
});
