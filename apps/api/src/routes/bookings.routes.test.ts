import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    payment: { findUnique: vi.fn() },
    eventTicket: { findFirst: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
    showSeat: { findMany: vi.fn() },
    booking: { findFirst: vi.fn(), findMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));
vi.mock('../middleware/auth.js', () => ({
  requireAuth: (req: { user?: unknown }, _res: unknown, next: () => void) => {
    req.user = { id: 'customer-1', email: 'customer@example.com', name: 'Customer', role: 'CUSTOMER' };
    next();
  },
  optionalAuth: (_req: unknown, _res: unknown, next: () => void) => next(),
}));

import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

describe('Booking checkout routes', () => {
  const app = createApp();

  beforeEach(() => vi.clearAllMocks());


  it('rejects event checkout when the event ticket is unavailable', async () => {
    vi.mocked(prisma.eventTicket.findFirst).mockResolvedValueOnce(null as never);

    const response = await request(app).post('/api/bookings/event').send({
      eventId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
      eventTicketId: 'a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11',
      quantity: 2,
      idempotencyKey: 'event-checkout-0001',
    });

    expect(response.status).toBe(404);
    expect(response.body.error.message).toMatch(/ticket option was not found/i);
    expect(prisma.payment.findUnique).toHaveBeenCalledWith({
      where: { idempotencyKey: 'event-checkout-0001' },
      include: { booking: true },
    });
  });

  it('validates event checkout quantity and idempotency key', async () => {
    const response = await request(app).post('/api/bookings/event').send({
      eventId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
      eventTicketId: 'a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11',
      quantity: 0,
      idempotencyKey: 'short',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(prisma.eventTicket.findFirst).not.toHaveBeenCalled();
  });

  it('rejects duplicate seat IDs before creating a payment order', async () => {
    const response = await request(app).post('/api/bookings').send({
      showId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
      showSeatIds: [
        'a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11',
        'a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11',
      ],
      idempotencyKey: 'checkout-attempt-0001',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/duplicate seats/i);
    expect(prisma.showSeat.findMany).not.toHaveBeenCalled();
  });

  it('validates the checkout request shape', async () => {
    const response = await request(app).post('/api/bookings').send({
      showId: 'not-a-uuid',
      showSeatIds: [],
      idempotencyKey: 'short',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(prisma.payment.findUnique).not.toHaveBeenCalled();
  });

  it('rejects a repeated confirmation with a different payment reference', async () => {
    vi.mocked(prisma.booking.findFirst).mockResolvedValueOnce({
      id: 'booking-1',
      userId: 'customer-1',
      bookingCode: 'CB123ABC',
      status: 'CONFIRMED',
      payment: { providerOrderId: 'order-original', providerPaymentId: 'payment-original' },
      bookingSeats: [],
    } as never);

    const response = await request(app).post('/api/bookings/booking-1/verify').send({
      razorpay_order_id: 'order-other',
      razorpay_payment_id: 'payment-other',
      razorpay_signature: 'invalid-signature',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.message).toMatch(/already been confirmed/i);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns the same booking for a matching repeated payment confirmation', async () => {
    vi.mocked(prisma.booking.findFirst).mockResolvedValueOnce({
      id: 'booking-1',
      userId: 'customer-1',
      bookingCode: 'CB123ABC',
      status: 'CONFIRMED',
      payment: { providerOrderId: 'order-original', providerPaymentId: 'payment-original' },
      bookingSeats: [],
    } as never);

    const response = await request(app).post('/api/bookings/booking-1/verify').send({
      razorpay_order_id: 'order-original',
      razorpay_payment_id: 'payment-original',
      razorpay_signature: 'already-verified',
    });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ bookingCode: 'CB123ABC', status: 'CONFIRMED' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects invalid booking history pagination values', async () => {
    const response = await request(app).get('/api/bookings/mine?page=0&limit=500');

    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/limit must be between 1 and 100/i);
    expect(prisma.booking.findMany).not.toHaveBeenCalled();
  });

  it('applies the requested page and limit to booking history', async () => {
    vi.mocked(prisma.booking.findMany).mockResolvedValueOnce([] as never);

    const response = await request(app).get('/api/bookings/mine?page=3&limit=5');

    expect(response.status).toBe(200);
    expect(response.body.meta).toEqual({ page: 3, limit: 5, hasMore: false });
    expect(prisma.booking.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'customer-1' },
      skip: 10,
      take: 5,
    }));
  });

  it('returns the signed-in customer booking history', async () => {
    vi.mocked(prisma.booking.findMany).mockResolvedValueOnce([] as never);

    const response = await request(app).get('/api/bookings/mine');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toEqual([]);
    expect(prisma.booking.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'customer-1' },
      orderBy: { createdAt: 'desc' },
      include: expect.objectContaining({
        event: { include: { city: true, category: true } },
        eventTicket: true,
      }),
    }));
  });
});
