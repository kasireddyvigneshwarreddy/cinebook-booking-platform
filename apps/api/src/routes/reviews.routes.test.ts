import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const tx = {
  review: { upsert: vi.fn(), aggregate: vi.fn() },
  movie: { update: vi.fn() },
};

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    movie: { findUnique: vi.fn() },
    review: { findMany: vi.fn() },
    wishlist: { findMany: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));
vi.mock('../middleware/auth.js', () => ({
  requireAuth: (req: { user?: unknown }, _res: unknown, next: () => void) => {
    req.user = { id: 'customer-1', email: 'customer@example.com', name: 'Customer', role: 'CUSTOMER' };
    next();
  },
}));

import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

describe('Reviews and wishlist routes', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.$transaction).mockImplementation(async (callback) =>
      (callback as (transaction: typeof tx) => Promise<unknown>)(tx) as never
    );
  });

  it('lists movie reviews with public reviewer details in newest-first order', async () => {
    const reviews = [{ id: 'review-1', rating: 5, user: { id: 'user-1', name: 'Alex' } }];
    vi.mocked(prisma.review.findMany).mockResolvedValueOnce(reviews as never);

    const response = await request(app).get('/api/movies/movie-1/reviews');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual(reviews);
    expect(prisma.review.findMany).toHaveBeenCalledWith({
      where: { movieId: 'movie-1' },
      include: { user: { select: { id: true, name: true, avatarUrl: true } } },
      orderBy: { createdAt: 'desc' },
    });
  });

  it('returns not found when a review targets a missing movie', async () => {
    vi.mocked(prisma.movie.findUnique).mockResolvedValueOnce(null);

    const response = await request(app).post('/api/movies/missing-movie/reviews').send({
      rating: 4,
      comment: 'A thoughtful review',
    });

    expect(response.status).toBe(404);
    expect(response.body.error.message).toMatch(/movie not found/i);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects invalid review ratings and comments before querying the movie', async () => {
    const response = await request(app).post('/api/movies/movie-1/reviews').send({
      rating: 6,
      comment: 'bad',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(prisma.movie.findUnique).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
