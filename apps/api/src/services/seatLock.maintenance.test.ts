import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../lib/prisma.js', () => ({ prisma: { showSeat: { findMany: vi.fn(), updateMany: vi.fn() } } }));
import { prisma } from '../lib/prisma.js';
import { releaseExpiredSeatLocks } from './seatLock.service.js';
describe('releaseExpiredSeatLocks', () => {
  beforeEach(() => vi.clearAllMocks());
  it('returns an empty result and skips updates when there are no expired locks', async () => {
    vi.mocked(prisma.showSeat.findMany).mockResolvedValueOnce([] as never);
    await expect(releaseExpiredSeatLocks()).resolves.toEqual([]);
    expect(prisma.showSeat.updateMany).not.toHaveBeenCalled();
  });
  it('releases expired rows once and groups seat IDs by show', async () => {
    vi.mocked(prisma.showSeat.findMany).mockResolvedValueOnce([{ id: 'seat-a', showId: 'show-1' }, { id: 'seat-b', showId: 'show-1' }, { id: 'seat-c', showId: 'show-2' }] as never);
    vi.mocked(prisma.showSeat.updateMany).mockResolvedValueOnce({ count: 3 } as never);
    const result = await releaseExpiredSeatLocks();
    expect(result).toEqual([{ showId: 'show-1', seatIds: ['seat-a', 'seat-b'] }, { showId: 'show-2', seatIds: ['seat-c'] }]);
    expect(prisma.showSeat.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: { in: ['seat-a', 'seat-b', 'seat-c'] }, status: 'LOCKED', lockedUntil: { lte: expect.any(Date) } },
      data: { status: 'AVAILABLE', lockedByUserId: null, lockedUntil: null, version: { increment: 1 } },
    }));
  });
});