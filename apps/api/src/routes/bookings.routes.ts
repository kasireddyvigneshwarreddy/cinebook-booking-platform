import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { emitSeatUpdate } from '../socket/index.js';
import { sendBookingConfirmationEmail } from '../services/email.service.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';
import { paramStr } from '../utils/params.js';

const router = Router();
const createBookingSchema = z.object({
  showId: z.string().uuid(),
  showSeatIds: z.array(z.string().uuid()).min(1).max(10),
  idempotencyKey: z.string().trim().min(12).max(100),
});
const createEventBookingSchema = z.object({
  eventId: z.string().uuid(),
  eventTicketId: z.string().uuid(),
  quantity: z.number().int().min(1).max(10),
  idempotencyKey: z.string().trim().min(12).max(100),
});
const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

function getRazorpay() {
  if (!env.razorpayKeyId || !env.razorpayKeySecret) {
    throw new BadRequestError('Online payments are not configured. Please contact support.');
  }
  return new Razorpay({ key_id: env.razorpayKeyId, key_secret: env.razorpayKeySecret });
}

function createBookingCode() {
  return `CB${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}


router.post('/event', requireAuth, validateBody(createEventBookingSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { eventId, eventTicketId, quantity, idempotencyKey } = req.body as z.infer<typeof createEventBookingSchema>;
    const existing = await prisma.payment.findUnique({ where: { idempotencyKey }, include: { booking: true } });
    if (existing) {
      if (existing.booking.userId !== req.user!.id) throw new ConflictError('Idempotency key is already in use');
      if (existing.booking.bookingType !== 'EVENT' || existing.booking.eventId !== eventId || existing.booking.eventTicketId !== eventTicketId || existing.booking.eventQuantity !== quantity) {
        throw new ConflictError('Idempotency key was already used for a different checkout');
      }
      return res.status(200).json({ success: true, data: {
        bookingId: existing.bookingId, bookingCode: existing.booking.bookingCode,
        orderId: existing.providerOrderId, amount: existing.amount, currency: existing.currency,
        keyId: env.razorpayKeyId, status: existing.status,
      } });
    }

    const now = new Date();
    const ticket = await prisma.eventTicket.findFirst({
      where: { id: eventTicketId, eventId, event: { isActive: true, startTime: { gt: now } } },
      include: { event: { include: { city: true } } },
    });
    if (!ticket) throw new NotFoundError('Available event ticket option was not found');
    if (ticket.price < 0 || !Number.isFinite(ticket.price)) throw new BadRequestError('This ticket has an invalid price');

    const ticketSubtotal = Math.round(ticket.price * quantity * 100) / 100;
    const convenienceFee = Math.round(ticketSubtotal * 0.025 * 100) / 100;
    const gstAmount = Math.round(convenienceFee * 0.18 * 100) / 100;
    const totalAmount = Math.round((ticketSubtotal + convenienceFee + gstAmount) * 100) / 100;
    const bookingCode = createBookingCode();
    const order = await getRazorpay().orders.create({
      amount: Math.round(totalAmount * 100), currency: 'INR', receipt: bookingCode.slice(0, 40),
      notes: { userId: req.user!.id, eventId, eventTicketId, quantity: String(quantity) },
    });

    const booking = await prisma.$transaction(async (tx) => {
      // Release inventory reserved by abandoned checkouts before allocating new tickets.
      const expiryCutoff = new Date(Date.now() - 15 * 60 * 1000);
      const expired = await tx.booking.findMany({
        where: { eventTicketId, status: 'PENDING_PAYMENT', createdAt: { lt: expiryCutoff } },
        select: { id: true, eventQuantity: true },
      });
      if (expired.length) {
        const expiredUpdate = await tx.booking.updateMany({
          where: { id: { in: expired.map((item) => item.id) }, status: 'PENDING_PAYMENT' },
          data: { status: 'EXPIRED' },
        });
        if (expiredUpdate.count !== expired.length) {
          throw new ConflictError('Event ticket reservations changed during checkout. Please try again.');
        }
        const released = expired.reduce((sum, item) => sum + item.eventQuantity, 0);
        if (released > 0) {
          await tx.eventTicket.update({ where: { id: eventTicketId }, data: { soldQty: { decrement: released } } });
        }
      }

      const inventory = await tx.eventTicket.updateMany({
        where: { id: eventTicketId, eventId, soldQty: { lte: ticket.totalQty - quantity } },
        data: { soldQty: { increment: quantity } },
      });
      if (inventory.count !== 1) throw new ConflictError('Not enough tickets are available. Please choose a smaller quantity.');

      return tx.booking.create({
        data: {
          bookingCode, userId: req.user!.id, bookingType: 'EVENT', eventId, eventTicketId,
          eventQuantity: quantity, ticketSubtotal, convenienceFee, gstAmount, totalAmount,
          status: 'PENDING_PAYMENT',
          payment: { create: {
            provider: 'RAZORPAY', providerOrderId: order.id, idempotencyKey,
            amount: totalAmount, currency: 'INR', status: 'CREATED',
          } },
        },
        include: { payment: true },
      });
    });

    return res.status(201).json({ success: true, data: {
      bookingId: booking.id, bookingCode: booking.bookingCode, orderId: order.id,
      amount: order.amount, currency: order.currency, keyId: env.razorpayKeyId,
      status: booking.status, checkoutExpiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      summary: { event: ticket.event.title, venue: ticket.event.venueName, city: ticket.event.city.name,
        ticket: ticket.name, quantity, ticketSubtotal, convenienceFee, gstAmount, totalAmount },
    } });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, validateBody(createBookingSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { showId, showSeatIds, idempotencyKey } = req.body as z.infer<typeof createBookingSchema>;
    const uniqueSeatIds = [...new Set(showSeatIds)];
    if (uniqueSeatIds.length !== showSeatIds.length) {
      throw new BadRequestError('Duplicate seats are not allowed');
    }

    const existing = await prisma.payment.findUnique({
      where: { idempotencyKey },
      include: { booking: true },
    });
    if (existing) {
      if (existing.booking.userId !== req.user!.id) throw new ConflictError('Idempotency key is already in use');
      return res.status(200).json({
        success: true,
        data: {
          bookingId: existing.bookingId,
          bookingCode: existing.booking.bookingCode,
          orderId: existing.providerOrderId,
          amount: existing.amount,
          currency: existing.currency,
          keyId: env.razorpayKeyId,
          status: existing.status,
        },
      });
    }

    const now = new Date();
    const seats = await prisma.showSeat.findMany({
      where: {
        showId,
        id: { in: uniqueSeatIds },
        status: 'LOCKED',
        lockedByUserId: req.user!.id,
        lockedUntil: { gt: now },
      },
      include: { seat: true, show: { include: { movie: true, screen: { include: { theatre: true } } } } },
    });
    if (seats.length !== uniqueSeatIds.length) {
      throw new ConflictError('Your seat hold has expired or changed. Please select the seats again.');
    }
    const show = seats[0]?.show;
    if (!show || show.startTime <= now || seats.some((seat) => seat.showId !== showId)) {
      throw new BadRequestError('This show is no longer available for booking');
    }

    const ticketSubtotal = seats.reduce((sum, seat) => sum + seat.price, 0);
    const convenienceFee = Math.round(ticketSubtotal * 0.025 * 100) / 100;
    const gstAmount = Math.round(convenienceFee * 0.18 * 100) / 100;
    const totalAmount = Math.round((ticketSubtotal + convenienceFee + gstAmount) * 100) / 100;
    const bookingCode = createBookingCode();
    const receipt = bookingCode.slice(0, 40);
    const order = await getRazorpay().orders.create({
      amount: Math.round(totalAmount * 100),
      currency: 'INR',
      receipt,
      notes: { userId: req.user!.id, showId },
    });

    const checkoutExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    const booking = await prisma.$transaction(async (tx) => {
      const stillHeld = await tx.showSeat.count({
        where: {
          showId,
          id: { in: uniqueSeatIds },
          status: 'LOCKED',
          lockedByUserId: req.user!.id,
          lockedUntil: { gt: new Date() },
        },
      });
      if (stillHeld !== uniqueSeatIds.length) {
        throw new ConflictError('Your seat hold expired while checkout was starting. Please try again.');
      }
      await tx.showSeat.updateMany({
        where: { showId, id: { in: uniqueSeatIds }, status: 'LOCKED', lockedByUserId: req.user!.id },
        data: { lockedUntil: checkoutExpiresAt },
      });

      return tx.booking.create({
        data: {
          bookingCode,
          userId: req.user!.id,
          bookingType: 'MOVIE',
          showId,
          ticketSubtotal,
          convenienceFee,
          gstAmount,
          totalAmount,
          status: 'PENDING_PAYMENT',
          bookingSeats: {
            create: seats.map((seat) => ({
              showSeatId: seat.id,
              seatCode: seat.seat.code,
              category: seat.seat.category,
              price: seat.price,
            })),
          },
          payment: {
            create: {
              provider: 'RAZORPAY',
              providerOrderId: order.id,
              idempotencyKey,
              amount: totalAmount,
              currency: 'INR',
              status: 'CREATED',
            },
          },
        },
        include: { bookingSeats: true, payment: true },
      });
    });

    return res.status(201).json({
      success: true,
      data: {
        bookingId: booking.id,
        bookingCode: booking.bookingCode,
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId: env.razorpayKeyId,
        status: booking.status,
        checkoutExpiresAt: checkoutExpiresAt.toISOString(),
        summary: {
          movie: show.movie.title,
          theatre: show.screen.theatre.name,
          showTime: show.startTime,
          seats: seats.map((seat) => seat.seat.code),
          ticketSubtotal,
          convenienceFee,
          gstAmount,
          totalAmount,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/verify', requireAuth, validateBody(verifyPaymentSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const bookingId = paramStr(req.params.id);
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body as z.infer<typeof verifyPaymentSchema>;
    const booking = await prisma.booking.findFirst({
      where: { id: bookingId, userId: req.user!.id },
      include: {
        payment: true,
        bookingSeats: true,
        user: { select: { name: true, email: true } },
        show: { include: { movie: true, screen: { include: { theatre: true } } } },
        event: true,
        eventTicket: true,
      },
    });
    if (!booking || !booking.payment) throw new NotFoundError('Booking checkout was not found');
    if (booking.status === 'CONFIRMED') {
      if (
        booking.payment.providerOrderId !== razorpay_order_id ||
        booking.payment.providerPaymentId !== razorpay_payment_id
      ) {
        throw new ConflictError('This booking has already been confirmed with a different payment reference');
      }
      return res.json({ success: true, data: { bookingCode: booking.bookingCode, status: booking.status } });
    }
    if (booking.status !== 'PENDING_PAYMENT' || booking.payment.providerOrderId !== razorpay_order_id) {
      throw new ConflictError('Payment order does not match this booking');
    }

    const expected = crypto.createHmac('sha256', env.razorpayKeySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');
    const expectedBuffer = Buffer.from(expected);
    const receivedBuffer = Buffer.from(razorpay_signature);
    if (expectedBuffer.length !== receivedBuffer.length || !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)) {
      throw new BadRequestError('Payment signature verification failed');
    }


    if (booking.bookingType === 'EVENT') {
      if (!booking.eventId || !booking.eventTicketId || booking.eventQuantity < 1) {
        throw new ConflictError('Event booking details are incomplete. Contact support.');
      }
      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { bookingId },
          data: { providerPaymentId: razorpay_payment_id, providerSignature: razorpay_signature, status: 'CAPTURED' },
        });
        await tx.booking.update({
          where: { id: bookingId },
          data: { status: 'CONFIRMED', qrPayload: `CINEBOOK:${booking.bookingCode}:${crypto.randomUUID()}` },
        });
      });

      if (booking.event && booking.eventTicket) {
        try {
          await sendBookingConfirmationEmail({
            to: booking.user.email,
            name: booking.user.name,
            bookingCode: booking.bookingCode,
            title: booking.event.title,
            venue: booking.event.venueName,
            showTime: booking.event.startTime.toISOString(),
            seatsLabel: `${booking.eventTicket.name} × ${booking.eventQuantity}`,
            totalAmount: booking.totalAmount,
          });
        } catch (emailError) {
          console.warn('[Email] Event booking confirmation could not be delivered:', emailError);
        }
      }
      return res.json({ success: true, data: { bookingCode: booking.bookingCode, status: 'CONFIRMED' } });
    }

    const seatIds = booking.bookingSeats.map((seat) => seat.showSeatId);
    await prisma.$transaction(async (tx) => {
      const updatedSeats = await tx.showSeat.updateMany({
        where: {
          id: { in: seatIds },
          showId: booking.showId!,
          status: 'LOCKED',
          lockedByUserId: req.user!.id,
          lockedUntil: { gt: new Date() },
        },
        data: { status: 'BOOKED', lockedByUserId: null, lockedUntil: null, version: { increment: 1 } },
      });
      if (updatedSeats.count !== seatIds.length) {
        throw new ConflictError('Seat hold expired before payment confirmation. Contact support with your payment reference.');
      }
      await tx.payment.update({
        where: { bookingId },
        data: { providerPaymentId: razorpay_payment_id, providerSignature: razorpay_signature, status: 'CAPTURED' },
      });
      await tx.booking.update({
        where: { id: bookingId },
        data: { status: 'CONFIRMED', qrPayload: `CINEBOOK:${booking.bookingCode}:${crypto.randomUUID()}` },
      });
    });

    emitSeatUpdate(booking.showId!, { action: 'BOOKED', seatIds });

    if (booking.show) {
      try {
        await sendBookingConfirmationEmail({
          to: booking.user.email,
          name: booking.user.name,
          bookingCode: booking.bookingCode,
          title: booking.show.movie.title,
          venue: booking.show.screen.theatre.name,
          showTime: booking.show.startTime.toISOString(),
          seatsLabel: booking.bookingSeats.map((seat) => seat.seatCode).join(', '),
          totalAmount: booking.totalAmount,
        });
      } catch (emailError) {
        console.warn('[BookingEmail] Confirmation email could not be delivered:', emailError);
      }
    }

    return res.json({ success: true, data: { bookingCode: booking.bookingCode, status: 'CONFIRMED' } });
  } catch (err) {
    return next(err);
  }
});

router.get('/mine', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pagination = z.object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    }).safeParse(req.query);
    if (!pagination.success) {
      throw new BadRequestError('Page must be a positive integer and limit must be between 1 and 100');
    }
    const { page, limit } = pagination.data;
    const bookings = await prisma.booking.findMany({
      where: { userId: req.user!.id },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        show: { include: { movie: true, screen: { include: { theatre: { include: { city: true } } } } } },
        event: { include: { city: true, category: true } },
        eventTicket: true,
        bookingSeats: true,
        payment: { select: { status: true, amount: true, currency: true, providerPaymentId: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({
      success: true,
      data: bookings,
      meta: { page, limit, hasMore: bookings.length === limit },
    });
  } catch (err) {
    return next(err);
  }
});

export const bookingsRouter = router;
