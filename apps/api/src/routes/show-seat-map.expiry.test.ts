import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../lib/prisma.js', () => ({ prisma: { show: { findUnique: vi.fn() }, showSeat: { updateMany: vi.fn(), findMany: vi.fn() } } }));
vi.mock('../middleware/auth.js', () => ({ requireAuth: (_req: unknown, _res: unknown, next: () => void) => next(), optionalAuth: (_req: unknown, _res: unknown, next: () => void) => next(), signAuthToken: vi.fn(() => 'token') }));
vi.mock('../services/seatLock.service.js', () => ({ lockShowSeats: vi.fn(), unlockShowSeats: vi.fn() }));
vi.mock('../socket/index.js', () => ({ emitSeatUpdate: vi.fn() }));
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';
describe('show seat map expiry handling', () => {
  beforeEach(() => vi.clearAllMocks());
  it('releases expired locks before reading and returning the seat map', async () => {
    vi.mocked(prisma.show.findUnique).mockResolvedValueOnce({ id: 'show-1', movie: {}, screen: {} } as never);
    vi.mocked(prisma.showSeat.updateMany).mockResolvedValueOnce({ count: 1 } as never);
    vi.mocked(prisma.showSeat.findMany).mockResolvedValueOnce([{ id: 'show-seat-1', seatId: 'seat-1', price: 200, status: 'AVAILABLE', lockedUntil: null, seat: { rowLabel: 'A', seatNumber: 1, code: 'A1', category: 'GOLD' } }] as never);
    const response = await request(createApp()).get('/api/shows/show-1/seats');
    expect(response.status).toBe(200);
    expect(response.body.data.seats[0]).toMatchObject({ showSeatId: 'show-seat-1', code: 'A1', status: 'AVAILABLE' });
    expect(prisma.showSeat.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { showId: 'show-1', status: 'LOCKED', lockedUntil: { lte: expect.any(Date) } }, data: { status: 'AVAILABLE', lockedByUserId: null, lockedUntil: null } }));
    expect(prisma.showSeat.findMany).toHaveBeenCalledOnce();
  });
});