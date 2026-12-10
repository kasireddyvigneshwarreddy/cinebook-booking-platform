import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../lib/prisma.js', () => ({ prisma: { showSeat: { updateMany: vi.fn() } } }));
import { prisma } from '../lib/prisma.js';
import { unlockShowSeats } from './seatLock.service.js';
describe('unlockShowSeats', () => {
  beforeEach(() => vi.clearAllMocks());
  it('returns an empty unlock result without touching the database', async () => {
    await expect(unlockShowSeats('show-1', [], 'user-1')).resolves.toEqual({ showId: 'show-1', unlockedSeatIds: [] });
    expect(prisma.showSeat.updateMany).not.toHaveBeenCalled();
  });
  it('releases only locks belonging to the requesting user and show', async () => {
    vi.mocked(prisma.showSeat.updateMany).mockResolvedValueOnce({ count: 1 } as never);
    const result = await unlockShowSeats('show-1', ['seat-1', 'seat-1', 'seat-2'], 'user-1');
    expect(result).toEqual({ showId: 'show-1', unlockedSeatIds: ['seat-1', 'seat-2'] });
    expect(prisma.showSeat.updateMany).toHaveBeenCalledWith({
      where: { showId: 'show-1', id: { in: ['seat-1', 'seat-2'] }, status: 'LOCKED', lockedByUserId: 'user-1' },
      data: { status: 'AVAILABLE', lockedByUserId: null, lockedUntil: null, version: { increment: 1 } },
    });
  });
});