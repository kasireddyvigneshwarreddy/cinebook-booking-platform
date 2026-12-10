import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../lib/prisma.js', () => ({ prisma: { movie: { findUnique: vi.fn() }, review: { findMany: vi.fn() }, wishlist: { findMany: vi.fn() } } }));
vi.mock('../middleware/auth.js', () => ({ requireAuth: (req: { user?: unknown }, _res: unknown, next: () => void) => { req.user = { id: 'user-1', email: 'u@example.com', name: 'User', role: 'CUSTOMER' }; next(); }, optionalAuth: (_req: unknown, _res: unknown, next: () => void) => next(), signAuthToken: vi.fn(() => 'token') }));
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';
describe('review input boundaries', () => {
  beforeEach(() => vi.clearAllMocks());
  it.each([{ rating: 0, comment: 'Good movie' }, { rating: 6, comment: 'Good movie' }, { rating: 5, comment: 'bad' }, { rating: 2.5, comment: 'A thoughtful review' }])('rejects invalid review payloads', async (payload) => {
    const response = await request(createApp()).post('/api/movies/movie-1/reviews').send(payload);
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(prisma.movie.findUnique).not.toHaveBeenCalled();
  });
});