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
  optionalAuth: (_req: unknown, _res: unknown, next: () => void) => next(),
  signAuthToken: vi.fn(() => 'test-token'),
}));

import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

describe('Reviews and wishlist routes', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.$transaction).mockImplementation(async (callback) =>
      (callback as unknown as (transaction: typeof tx) => Promise<unknown>)(tx) as never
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

  it('creates or updates a review and refreshes the movie rating aggregate atomically', async () => {
    const savedReview = { id: 'review-1', rating: 5, comment: 'Excellent film' };
    vi.mocked(prisma.movie.findUnique).mockResolvedValueOnce({ id: 'movie-1' } as never);
    tx.review.upsert.mockResolvedValueOnce(savedReview);
    tx.review.aggregate.mockResolvedValueOnce({ _avg: { rating: 4.55 }, _count: { _all: 12 } });
    tx.movie.update.mockResolvedValueOnce({ id: 'movie-1', ratingAvg: 4.6, ratingCount: 12 });

    const response = await request(app).post('/api/movies/movie-1/reviews').send({
      rating: 5,
      title: 'Worth watching',
      comment: 'Excellent film',
    });

    expect(response.status).toBe(201);
    expect(response.body.data).toEqual(savedReview);
    expect(tx.review.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId_movieId: { userId: 'customer-1', movieId: 'movie-1' } },
      update: { rating: 5, title: 'Worth watching', comment: 'Excellent film' },
      create: expect.objectContaining({ userId: 'customer-1', movieId: 'movie-1' }),
    }));
    expect(tx.review.aggregate).toHaveBeenCalledWith({
      where: { movieId: 'movie-1' },
      _avg: { rating: true },
      _count: { _all: true },
    });
    expect(tx.movie.update).toHaveBeenCalledWith({
      where: { id: 'movie-1' },
      data: { ratingAvg: 4.6, ratingCount: 12 },
    });
  });

  it('adds a movie to the signed-in customer wishlist without duplicating entries', async () => {
    const item = { id: 'wishlist-1', userId: 'customer-1', movieId: 'movie-1' };
    vi.mocked(prisma.movie.findUnique).mockResolvedValueOnce({ id: 'movie-1' } as never);
    vi.mocked(prisma.wishlist.upsert).mockResolvedValueOnce(item as never);

    const response = await request(app).post('/api/wishlist/movie-1');

    expect(response.status).toBe(201);
    expect(response.body.data).toEqual(item);
    expect(prisma.wishlist.upsert).toHaveBeenCalledWith({
      where: { userId_movieId: { userId: 'customer-1', movieId: 'movie-1' } },
      update: {},
      create: { userId: 'customer-1', movieId: 'movie-1' },
    });
  });

  it('removes only the requested movie from the signed-in customer wishlist', async () => {
    vi.mocked(prisma.wishlist.deleteMany).mockResolvedValueOnce({ count: 1 } as never);

    const response = await request(app).delete('/api/wishlist/movie-1');

    expect(response.status).toBe(200);
    expect(response.body.message).toMatch(/removed from wishlist/i);
    expect(prisma.wishlist.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'customer-1', movieId: 'movie-1' },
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
