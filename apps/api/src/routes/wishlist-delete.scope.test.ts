import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../lib/prisma.js', () => ({ prisma: { wishlist: { deleteMany: vi.fn() } } }));
vi.mock('../middleware/auth.js', () => ({ requireAuth: (req: { user?: unknown }, _res: unknown, next: () => void) => { req.user = { id: 'customer-7', email: 'c@example.com', name: 'Customer', role: 'CUSTOMER' }; next(); }, optionalAuth: (_req: unknown, _res: unknown, next: () => void) => next(), signAuthToken: vi.fn(() => 'token') }));
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';
describe('wishlist deletion ownership', () => {
  beforeEach(() => vi.clearAllMocks());
  it('deletes only the requested movie for the authenticated customer', async () => {
    vi.mocked(prisma.wishlist.deleteMany).mockResolvedValueOnce({ count: 1 } as never);
    const response = await request(createApp()).delete('/api/wishlist/movie-42');
    expect(response.status).toBe(200);
    expect(response.body.message).toBe('Removed from wishlist');
    expect(prisma.wishlist.deleteMany).toHaveBeenCalledWith({ where: { userId: 'customer-7', movieId: 'movie-42' } });
  });
});