import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../lib/prisma.js', () => ({ prisma: { payment: { findUnique: vi.fn() } } }));
vi.mock('../middleware/auth.js', () => ({ requireAuth: (req: { user?: unknown }, _res: unknown, next: () => void) => { req.user = { id: 'customer-1', email: 'c@example.com', name: 'Customer', role: 'CUSTOMER' }; next(); }, optionalAuth: (_req: unknown, _res: unknown, next: () => void) => next(), signAuthToken: vi.fn(() => 'token') }));
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';
describe('event booking quantity validation', () => {
  beforeEach(() => vi.clearAllMocks());
  it.each([0, -1, 1.5, 11])('rejects quantity %s before looking up payment idempotency', async (quantity) => {
    const response = await request(createApp()).post('/api/bookings/event').send({
      eventId: '11111111-1111-4111-8111-111111111111',
      eventTicketId: '22222222-2222-4222-8222-222222222222',
      quantity,
      idempotencyKey: 'event-checkout-key-123',
    });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(prisma.payment.findUnique).not.toHaveBeenCalled();
  });
});