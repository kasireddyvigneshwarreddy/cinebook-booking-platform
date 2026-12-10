import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    theatre: { findMany: vi.fn(), findFirst: vi.fn() },
    show: { findMany: vi.fn(), findUnique: vi.fn() },
    showSeat: { updateMany: vi.fn(), findMany: vi.fn() },
  },
}));

vi.mock('../middleware/auth.js', () => ({
  requireAuth: (_req: unknown, _res: unknown, next: (error?: unknown) => void) => next(),
  optionalAuth: (_req: unknown, _res: unknown, next: (error?: unknown) => void) => next(),
  signAuthToken: vi.fn(() => 'test-token'),
}));

vi.mock('../services/seatLock.service.js', () => ({
  lockShowSeats: vi.fn(),
  unlockShowSeats: vi.fn(),
}));

vi.mock('../socket/index.js', () => ({
  emitSeatUpdate: vi.fn(),
}));

import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

describe('Theatres and shows routes', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists active theatres with an optional city filter and ordered screens', async () => {
    vi.mocked(prisma.theatre.findMany).mockResolvedValueOnce([
      { id: 'theatre-1', name: 'Central Cinemas', screens: [{ id: 'screen-1', screenNumber: 1 }] },
    ] as never);

    const response = await request(app).get('/api/theatres?citySlug=guntur');

    expect(response.status).toBe(200);
    expect(response.body.data[0].name).toBe('Central Cinemas');
    expect(prisma.theatre.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { isActive: true, city: { slug: 'guntur' } },
      orderBy: { name: 'asc' },
      include: expect.objectContaining({
        screens: expect.objectContaining({ orderBy: { screenNumber: 'asc' } }),
      }),
    }));
  });

  it('returns theatre details by id or slug with upcoming active shows', async () => {
    vi.mocked(prisma.theatre.findFirst).mockResolvedValueOnce({
      id: 'theatre-1',
      slug: 'central-cinemas',
      screens: [{ id: 'screen-1', shows: [{ id: 'show-1' }] }],
    } as never);

    const response = await request(app).get('/api/theatres/central-cinemas');

    expect(response.status).toBe(200);
    expect(response.body.data.slug).toBe('central-cinemas');
    expect(prisma.theatre.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { OR: [{ id: 'central-cinemas' }, { slug: 'central-cinemas' }] },
      include: expect.objectContaining({
        screens: expect.objectContaining({
          include: expect.objectContaining({
            shows: expect.objectContaining({
              where: { isActive: true, startTime: { gte: expect.any(Date) } },
              orderBy: { startTime: 'asc' },
            }),
          }),
        }),
      }),
    }));
  });

  it('returns 404 for a missing theatre', async () => {
    vi.mocked(prisma.theatre.findFirst).mockResolvedValueOnce(null);

    const response = await request(app).get('/api/theatres/not-found');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('filters upcoming shows by movie, city, theatre, and date', async () => {
    vi.mocked(prisma.show.findMany).mockResolvedValueOnce([{ id: 'show-1' }] as never);

    const response = await request(app).get(
      '/api/shows?movieId=movie-1&citySlug=guntur&theatreId=theatre-1&date=2026-12-20'
    );

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(prisma.show.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        isActive: true,
        movieId: 'movie-1',
        startTime: {
          gte: expect.any(Date),
          lte: new Date('2026-12-20T23:59:59.999Z'),
        },
        screen: {
          theatre: {
            id: 'theatre-1',
            city: { slug: 'guntur' },
          },
        },
      }),
      orderBy: { startTime: 'asc' },
    }));
  });

  it('returns show details and reports missing shows as 404', async () => {
    vi.mocked(prisma.show.findUnique)
      .mockResolvedValueOnce({ id: 'show-1', movie: { title: 'A New Dawn' } } as never)
      .mockResolvedValueOnce(null);

    const found = await request(app).get('/api/shows/show-1');
    const missing = await request(app).get('/api/shows/missing');

    expect(found.status).toBe(200);
    expect(found.body.data.movie.title).toBe('A New Dawn');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
  });

  it('releases expired seat locks and returns a normalized seat map', async () => {
    vi.mocked(prisma.show.findUnique).mockResolvedValueOnce({
      id: 'show-1',
      movie: { title: 'A New Dawn' },
      screen: { theatre: { name: 'Central Cinemas' } },
    } as never);
    vi.mocked(prisma.showSeat.updateMany).mockResolvedValueOnce({ count: 2 } as never);
    vi.mocked(prisma.showSeat.findMany).mockResolvedValueOnce([
      {
        id: 'show-seat-1',
        seatId: 'seat-1',
        price: 250,
        status: 'AVAILABLE',
        lockedByUserId: null,
        lockedUntil: null,
        seat: {
          rowLabel: 'A',
          seatNumber: 1,
          code: 'A1',
          category: 'PREMIUM',
        },
      },
    ] as never);

    const response = await request(app).get('/api/shows/show-1/seats');

    expect(response.status).toBe(200);
    expect(response.body.data.show.id).toBe('show-1');
    expect(response.body.data.seats).toEqual([{
      showSeatId: 'show-seat-1',
      seatId: 'seat-1',
      rowLabel: 'A',
      seatNumber: 1,
      code: 'A1',
      category: 'PREMIUM',
      price: 250,
      status: 'AVAILABLE',
      lockedByUserId: null,
      lockedUntil: null,
    }]);
    expect(prisma.showSeat.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        showId: 'show-1',
        status: 'LOCKED',
        lockedUntil: { lte: expect.any(Date) },
      },
      data: {
        status: 'AVAILABLE',
        lockedByUserId: null,
        lockedUntil: null,
      },
    }));
    expect(prisma.showSeat.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { showId: 'show-1' },
      orderBy: [{ seat: { rowLabel: 'asc' } }, { seat: { seatNumber: 'asc' } }],
    }));
  });

  it('returns 404 instead of querying seats when the show does not exist', async () => {
    vi.mocked(prisma.show.findUnique).mockResolvedValueOnce(null);

    const response = await request(app).get('/api/shows/missing/seats');

    expect(response.status).toBe(404);
    expect(prisma.showSeat.updateMany).not.toHaveBeenCalled();
    expect(prisma.showSeat.findMany).not.toHaveBeenCalled();
  });


  it('ignores malformed show dates without producing an invalid date range', async () => {
    vi.mocked(prisma.show.findMany).mockResolvedValueOnce([] as never);

    const response = await request(app).get('/api/shows?date=not-a-date');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    const query = vi.mocked(prisma.show.findMany).mock.calls[0]?.[0];
    expect(query).toBeDefined();
    if (!query) throw new Error('Expected the show list query to be captured');
    expect(query.where).toEqual(expect.objectContaining({
      isActive: true,
      startTime: { gte: expect.any(Date) },
    }));
    expect(query.where).not.toHaveProperty('startTime.lte');
  });

  it('returns an ISO timestamp for a seat that is currently locked', async () => {
    const lockedUntil = new Date('2026-12-20T12:30:00.000Z');
    vi.mocked(prisma.show.findUnique).mockResolvedValueOnce({ id: 'show-2' } as never);
    vi.mocked(prisma.showSeat.updateMany).mockResolvedValueOnce({ count: 0 } as never);
    vi.mocked(prisma.showSeat.findMany).mockResolvedValueOnce([
      {
        id: 'show-seat-2',
        seatId: 'seat-2',
        price: 300,
        status: 'LOCKED',
        lockedByUserId: 'user-1',
        lockedUntil,
        seat: { rowLabel: 'B', seatNumber: 4, code: 'B4', category: 'STANDARD' },
      },
    ] as never);

    const response = await request(app).get('/api/shows/show-2/seats');

    expect(response.status).toBe(200);
    expect(response.body.data.seats[0]).toMatchObject({
      showSeatId: 'show-seat-2',
      status: 'LOCKED',
      lockedByUserId: 'user-1',
      lockedUntil: lockedUntil.toISOString(),
    });
  });

});
