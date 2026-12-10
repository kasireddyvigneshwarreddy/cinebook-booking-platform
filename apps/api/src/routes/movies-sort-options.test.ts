import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../lib/prisma.js', () => ({ prisma: { movie: { findMany: vi.fn() } } }));
vi.mock('../middleware/auth.js', () => ({ requireAuth: (_req: unknown, _res: unknown, next: () => void) => next(), optionalAuth: (_req: unknown, _res: unknown, next: () => void) => next(), signAuthToken: vi.fn(() => 'token') }));
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';
describe('movie catalogue sort options', () => {
  beforeEach(() => vi.clearAllMocks());
  it.each([['rating', { ratingAvg: 'desc' }], ['latest', { releaseDate: 'desc' }], ['popular', { ratingCount: 'desc' }]])('uses the selected sort order', async (sort, orderBy) => {
    vi.mocked(prisma.movie.findMany).mockResolvedValueOnce([] as never);
    const response = await request(createApp()).get('/api/movies?sort=' + sort);
    expect(response.status).toBe(200);
    expect(prisma.movie.findMany).toHaveBeenCalledWith(expect.objectContaining({ orderBy }));
  });
});