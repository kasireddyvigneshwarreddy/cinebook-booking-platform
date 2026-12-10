import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    event: { findMany: vi.fn(), findFirst: vi.fn() },
  },
}));

import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

describe('Events routes', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists upcoming events with filters and bounded pagination', async () => {
    vi.mocked(prisma.event.findMany).mockResolvedValueOnce(
      Array.from({ length: 6 }, (_, index) => ({ id: `event-${index}` })) as never
    );

    const response = await request(app).get(
      '/api/events?search=music&category=concerts&citySlug=hyderabad&featured=true&page=2&limit=5'
    );

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(5);
    expect(response.body.pagination).toEqual({ page: 2, limit: 5, hasMore: true });
    expect(prisma.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isActive: true,
          isFeatured: true,
          category: { slug: 'concerts' },
          city: { slug: 'hyderabad', isActive: true },
          OR: expect.arrayContaining([
            { title: { contains: 'music', mode: 'insensitive' } },
            { description: { contains: 'music', mode: 'insensitive' } },
            { venueName: { contains: 'music', mode: 'insensitive' } },
          ]),
        }),
        skip: 5,
        take: 6,
      })
    );
  });

  it('rejects invalid pagination and date filters', async () => {
    const invalidPage = await request(app).get('/api/events?page=0');
    expect(invalidPage.status).toBe(400);

    const invalidDate = await request(app).get('/api/events?from=not-a-date');
    expect(invalidDate.status).toBe(400);
  });

  it('returns event details by slug with ticket options', async () => {
    vi.mocked(prisma.event.findFirst).mockResolvedValueOnce({
      id: 'event-1',
      slug: 'summer-music-fest',
      tickets: [{ id: 'ticket-1', name: 'General Admission', price: 499 }],
    } as never);

    const response = await request(app).get('/api/events/summer-music-fest');

    expect(response.status).toBe(200);
    expect(response.body.data.slug).toBe('summer-music-fest');
    expect(response.body.data.tickets).toHaveLength(1);
    expect(prisma.event.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { OR: [{ id: 'summer-music-fest' }, { slug: 'summer-music-fest' }], isActive: true },
      })
    );
  });

  it('returns 404 when an active event cannot be found', async () => {
    vi.mocked(prisma.event.findFirst).mockResolvedValueOnce(null);

    const response = await request(app).get('/api/events/missing-event');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
