import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    city: { findMany: vi.fn() },
    promotionalBanner: { findMany: vi.fn() },
    genre: { findMany: vi.fn() },
  },
}));

import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

describe('Public metadata routes', () => {
  const app = createApp();

  beforeEach(() => vi.clearAllMocks());

  it('returns only active cities ordered alphabetically', async () => {
    const cities = [
      { id: 'city-1', name: 'Bengaluru', slug: 'bengaluru', isActive: true },
      { id: 'city-2', name: 'Hyderabad', slug: 'hyderabad', isActive: true },
    ];
    vi.mocked(prisma.city.findMany).mockResolvedValueOnce(cities as never);

    const response = await request(app).get('/api/cities');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, data: cities });
    expect(prisma.city.findMany).toHaveBeenCalledWith({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  });

  it('returns active promotional banners in configured display order', async () => {
    const banners = [
      { id: 'banner-1', title: 'Weekend offer', sortOrder: 1, isActive: true },
      { id: 'banner-2', title: 'New releases', sortOrder: 2, isActive: true },
    ];
    vi.mocked(prisma.promotionalBanner.findMany).mockResolvedValueOnce(banners as never);

    const response = await request(app).get('/api/banners');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual(banners);
    expect(prisma.promotionalBanner.findMany).toHaveBeenCalledWith({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
  });

  it('returns an empty list when no active promotional banners exist', async () => {
    vi.mocked(prisma.promotionalBanner.findMany).mockResolvedValueOnce([]);

    const response = await request(app).get('/api/banners');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, data: [] });
  });

  it('returns a safe server error when the city metadata query fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(prisma.city.findMany).mockRejectedValueOnce(new Error('database unavailable'));

    const response = await request(app).get('/api/cities');

    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL_SERVER_ERROR');
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it('returns genres alphabetically for movie discovery filters', async () => {
    const genres = [
      { id: 'genre-1', name: 'Action', slug: 'action' },
      { id: 'genre-2', name: 'Drama', slug: 'drama' },
    ];
    vi.mocked(prisma.genre.findMany).mockResolvedValueOnce(genres as never);

    const response = await request(app).get('/api/genres');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, data: genres });
    expect(prisma.genre.findMany).toHaveBeenCalledWith({
      orderBy: { name: 'asc' },
    });
  });
});
