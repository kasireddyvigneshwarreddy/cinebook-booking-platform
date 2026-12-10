import { beforeEach, describe, expect, it, vi } from 'vitest';
const tx = { show: { findUnique: vi.fn() }, showSeat: { updateMany: vi.fn(), findMany: vi.fn(), count: vi.fn() } };
vi.mock('../lib/prisma.js', () => ({ prisma: { $transaction: vi.fn(async (callback: (value: typeof tx) => unknown) => callback(tx)) } }));
import { lockShowSeats } from './seatLock.service.js';
import { NotFoundError } from '../utils/errors.js';
describe('inactive show seat locking', () => {
  beforeEach(() => vi.clearAllMocks());
  it('rejects an inactive show before reading or changing seat rows', async () => {
    tx.show.findUnique.mockResolvedValueOnce({ id: 'show-1', isActive: false });
    await expect(lockShowSeats('show-1', ['seat-1'], 'user-1')).rejects.toBeInstanceOf(NotFoundError);
    expect(tx.showSeat.updateMany).not.toHaveBeenCalled();
    expect(tx.showSeat.findMany).not.toHaveBeenCalled();
  });
});