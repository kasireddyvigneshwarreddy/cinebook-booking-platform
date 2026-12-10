import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../lib/prisma.js', () => ({ prisma: { payment: { findUnique: vi.fn() } } }));
vi.mock('../middleware/auth.js', () => ({ requireAuth: (req: { user?: unknown }, _res: unknown, next: () => void) => { req.user = { id: 'customer-1', email: 'c@example.com', name: 'Customer', role: 'CUSTOMER' }; next(); }, optionalAuth: (_req: unknown, _res: unknown, next: () => void) => next(), signAuthToken: vi.fn(() => 'token') }));
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';
describe('duplicate seat booking request validation', () => {
  beforeEach(() => vi.clearAllMocks());
  it('rejects duplicate seat IDs before querying payment idempotency', async () => {
    const showId = '11111111-1111-4111-8111-111111111111';
    const seatId = '22222222-2222-4222-8222-222222222222';
    const response = await request(createApp()).post('/api/bookings').send({
      showId,
      showSeatIds: [seatId, seatId],
      idempotencyKey: 'booking-idempotency-123',
    });
    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe('Duplicate seats are not allowed');
    expect(prisma.payment.findUnique).not.toHaveBeenCalled();
  });
});