import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../lib/prisma.js', () => ({ prisma: { event: { findMany: vi.fn(), findFirst: vi.fn() } } }));
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';
describe('event pagination final page', () => {
  beforeEach(() => vi.clearAllMocks());
  it('reports hasMore false when the query returns fewer than the requested limit', async () => {
    vi.mocked(prisma.event.findMany).mockResolvedValueOnce([{ id: 'event-1' }] as never);
    const response = await request(createApp()).get('/api/events?page=3&limit=5');
    expect(response.status).toBe(200);
    expect(response.body.pagination).toEqual({ page: 3, limit: 5, hasMore: false });
    expect(prisma.event.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 10, take: 6 }));
  });
});