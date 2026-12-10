import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/prisma.js', () => ({
  prisma: { event: { findMany: vi.fn(), findFirst: vi.fn() } },
}));

import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

describe('Event date range filters', () => {
  const app = createApp();
  beforeEach(() => vi.clearAllMocks());

  it('passes the requested future date range to the event query', async () => {
    vi.mocked(prisma.event.findMany).mockResolvedValueOnce([] as never);
    const response = await request(app).get('/api/events?from=2099-04-10T00:00:00.000Z&to=2099-04-20T23:59:59.000Z');

    expect(response.status).toBe(200);
    expect(prisma.event.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        startTime: {
          gte: new Date('2099-04-10T00:00:00.000Z'),
          lte: new Date('2099-04-20T23:59:59.000Z'),
        },
      }),
    }));
  });

  it('rejects a date range whose start is after its end without querying storage', async () => {
    const response = await request(app).get('/api/events?from=2099-04-21&to=2099-04-20');

    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/from date must be earlier/i);
    expect(prisma.event.findMany).not.toHaveBeenCalled();
  });

  it('rejects event page sizes above the supported maximum', async () => {
    const response = await request(app).get('/api/events?limit=51');

    expect(response.status).toBe(400);
    expect(prisma.event.findMany).not.toHaveBeenCalled();
  });
});