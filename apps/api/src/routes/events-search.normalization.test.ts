import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../lib/prisma.js', () => ({ prisma: { event: { findMany: vi.fn(), findFirst: vi.fn() } } }));
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';
describe('event search normalization', () => {
  beforeEach(() => vi.clearAllMocks());
  it('trims surrounding whitespace before building text filters', async () => {
    vi.mocked(prisma.event.findMany).mockResolvedValueOnce([] as never);
    const response = await request(createApp()).get('/api/events?search=%20%20jazz%20night%20%20');
    expect(response.status).toBe(200);
    expect(prisma.event.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ OR: [
      { title: { contains: 'jazz night', mode: 'insensitive' } },
      { description: { contains: 'jazz night', mode: 'insensitive' } },
      { venueName: { contains: 'jazz night', mode: 'insensitive' } },
    ] }) }));
  });
});