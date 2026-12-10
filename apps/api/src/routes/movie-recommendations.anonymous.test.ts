import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../lib/prisma.js', () => ({ prisma: { movie: { findMany: vi.fn() } } }));
vi.mock('../middleware/auth.js', () => ({ requireAuth: (_req: unknown, _res: unknown, next: () => void) => next(), optionalAuth: (_req: unknown, _res: unknown, next: () => void) => next(), signAuthToken: vi.fn(() => 'token') }));
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';
describe('anonymous movie recommendations', () => {
  beforeEach(() => vi.clearAllMocks());
  it('returns public now-showing recommendations without personal history queries', async () => {
    vi.mocked(prisma.movie.findMany).mockResolvedValueOnce([{ id: 'movie-1', title: 'A New Dawn' }] as never);
    const response = await request(createApp()).get('/api/movies/recommendations');
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(prisma.movie.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { status: 'NOW_SHOWING' }, take: 6 }));
  });
});