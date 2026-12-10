import { beforeEach, describe, expect, it, vi } from 'vitest';
const tx = { show: { findUnique: vi.fn() }, showSeat: { updateMany: vi.fn(), findMany: vi.fn(), count: vi.fn() } };
vi.mock('../lib/prisma.js', () => ({ prisma: { $transaction: vi.fn(async (callback: (value: typeof tx) => unknown) => callback(tx)) } }));
import { lockShowSeats } from './seatLock.service.js';
describe('seat lock duplicate selection', () => {
  beforeEach(() => vi.clearAllMocks());
  it('locks each unique seat once and returns unique IDs', async () => {
    tx.show.findUnique.mockResolvedValueOnce({ id: 'show-1', isActive: true });
    tx.showSeat.updateMany.mockResolvedValueOnce({ count: 0 }).mockResolvedValueOnce({ count: 2 });
    tx.showSeat.findMany.mockResolvedValueOnce([{ id: 'seat-a', status: 'AVAILABLE', seat: { code: 'A1' } }, { id: 'seat-b', status: 'AVAILABLE', seat: { code: 'A2' } }]);
    tx.showSeat.count.mockResolvedValueOnce(0);
    const result = await lockShowSeats('show-1', ['seat-a', 'seat-a', 'seat-b'], 'user-1');
    expect(result.lockedSeatIds).toEqual(['seat-a', 'seat-b']);
    expect(tx.showSeat.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: { in: ['seat-a', 'seat-b'] } }) }));
    expect(tx.showSeat.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: { in: ['seat-a', 'seat-b'] } }) }));
  });
});