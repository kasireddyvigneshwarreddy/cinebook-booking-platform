import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../lib/prisma.js', () => ({ prisma: { movie: { findMany: vi.fn() }, event: { findMany: vi.fn() } } }));
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';
describe('empty movie suggestions', () => {
  beforeEach(() => vi.clearAllMocks());
  it('returns empty movie and event arrays without querying the database', async () => {
    const response = await request(createApp()).get('/api/movies/suggestions?q=%20%20%20');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, data: { movies: [], events: [] } });
    expect(prisma.movie.findMany).not.toHaveBeenCalled();
    expect(prisma.event.findMany).not.toHaveBeenCalled();
  });
});