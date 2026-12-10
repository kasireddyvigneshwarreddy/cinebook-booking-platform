import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../lib/prisma.js', () => ({ prisma: { event: { findMany: vi.fn(), findFirst: vi.fn() } } }));
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';
describe('event date range boundary', () => {
  beforeEach(() => vi.clearAllMocks());
  it('passes an equal from and to timestamp as a valid single-instant range', async () => {
    vi.mocked(prisma.event.findMany).mockResolvedValueOnce([] as never);
    const timestamp = '2099-12-31T12:00:00.000Z';
    const response = await request(createApp()).get('/api/events?from=2099-12-31T12%3A00%3A00.000Z&to=2099-12-31T12%3A00%3A00.000Z');
    expect(response.status).toBe(200);
    expect(prisma.event.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ startTime: { gte: new Date(timestamp), lte: new Date(timestamp) } }) }));
  });
});