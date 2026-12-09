import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockTx = {
  show: { findUnique: vi.fn() },
  showSeat: {
    updateMany: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
  },
};

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
    showSeat: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

import { lockShowSeats } from './seatLock.service.js';
import { BadRequestError, ConflictError } from '../utils/errors.js';

describe('seatLock.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects locking more than maximum allowed seats', async () => {
    const elevenIds = Array.from({ length: 11 }, (_, i) => `seat-${i}`);
    await expect(lockShowSeats('show-1', elevenIds, 'user-1')).rejects.toBeInstanceOf(
      BadRequestError
    );
  });

  it('throws ConflictError when a requested seat is already booked or locked by another user', async () => {
    mockTx.show.findUnique.mockResolvedValueOnce({ id: 'show-1', isActive: true });
    mockTx.showSeat.updateMany.mockResolvedValueOnce({ count: 0 });
    mockTx.showSeat.findMany.mockResolvedValueOnce([
      {
        id: 'ss-1',
        status: 'LOCKED',
        lockedByUserId: 'user-other',
        seat: { code: 'D5' },
      },
    ]);
    mockTx.showSeat.count.mockResolvedValueOnce(0);

    await expect(lockShowSeats('show-1', ['ss-1'], 'user-1')).rejects.toBeInstanceOf(
      ConflictError
    );
  });

  it('locks available seats atomically and returns expiry timestamp', async () => {
    mockTx.show.findUnique.mockResolvedValueOnce({ id: 'show-1', isActive: true });
    mockTx.showSeat.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 2 });
    mockTx.showSeat.findMany.mockResolvedValueOnce([
      { id: 'ss-1', status: 'AVAILABLE', lockedByUserId: null, seat: { code: 'D1' } },
      { id: 'ss-2', status: 'AVAILABLE', lockedByUserId: null, seat: { code: 'D2' } },
    ]);
    mockTx.showSeat.count.mockResolvedValueOnce(0);

    const res = await lockShowSeats('show-1', ['ss-1', 'ss-2'], 'user-1');
    expect(res.lockedSeatIds).toEqual(['ss-1', 'ss-2']);
    expect(res.userId).toBe('user-1');
    expect(new Date(res.lockedUntil).getTime()).toBeGreaterThan(Date.now());
  });
});
