import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    booking: { findMany: vi.fn() },
    wishlist: { findMany: vi.fn() },
    movie: { findMany: vi.fn(), findFirst: vi.fn() },
    event: { findMany: vi.fn() },
    review: { findMany: vi.fn() },
  },
}));
vi.mock('../middleware/auth.js', () => ({
  optionalAuth: (req: { headers?: Record<string, string>; user?: unknown }, _res: unknown, next: () => void) => {
    if (req.headers?.authorization) req.user = { id: 'customer-1', role: 'CUSTOMER' };
    next();
  },
  requireAuth: (_req: unknown, _res: unknown, next: () => void) => next(),
  signAuthToken: vi.fn(() => 'token'),
}));

import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

describe('Movie recommendations', () => {
  const app = createApp();
  beforeEach(() => vi.clearAllMocks());

  it('returns popular now-showing movies for an anonymous visitor', async () => {
    vi.mocked(prisma.movie.findMany).mockResolvedValueOnce([{ id: 'movie-1' }] as never);

    const response = await request(app).get('/api/movies/recommendations');

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(prisma.booking.findMany).not.toHaveBeenCalled();
    expect(prisma.wishlist.findMany).not.toHaveBeenCalled();
    expect(prisma.movie.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { status: 'NOW_SHOWING' },
      take: 6,
    }));
  });

  it('combines unique genres from confirmed bookings and wishlist for a customer', async () => {
    vi.mocked(prisma.booking.findMany).mockResolvedValueOnce([
      { show: { movie: { genres: [{ slug: 'drama' }, { slug: 'thriller' }] } } },
    ] as never);
    vi.mocked(prisma.wishlist.findMany).mockResolvedValueOnce([
      { movie: { genres: [{ slug: 'drama' }, { slug: 'comedy' }] } },
    ] as never);
    vi.mocked(prisma.movie.findMany).mockResolvedValueOnce([] as never);

    const response = await request(app).get('/api/movies/recommendations').set('Authorization', 'Bearer test');

    expect(response.status).toBe(200);
    expect(prisma.movie.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { status: 'NOW_SHOWING', genres: { some: { slug: { in: ['drama', 'thriller', 'comedy'] } } } },
      take: 6,
    }));
  });
});