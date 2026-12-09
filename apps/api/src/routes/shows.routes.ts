import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { NotFoundError } from '../utils/errors.js';
import { paramStr } from '../utils/params.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const { movieId, citySlug, theatreId, date } = req.query as Record<string, string | undefined>;
    const now = new Date();
    let startGte = now;
    let startLte: Date | undefined;

    if (date) {
      const dayStart = new Date(`${date}T00:00:00.000Z`);
      if (!Number.isNaN(dayStart.getTime())) {
        startGte = dayStart > now ? dayStart : now;
        startLte = new Date(`${date}T23:59:59.999Z`);
      }
    }

    const where: Prisma.ShowWhereInput = {
      isActive: true,
      startTime: {
        gte: startGte,
        ...(startLte ? { lte: startLte } : {}),
      },
      ...(movieId ? { movieId } : {}),
      ...(theatreId || citySlug
        ? {
            screen: {
              theatre: {
                ...(theatreId ? { id: theatreId } : {}),
                ...(citySlug ? { city: { slug: citySlug } } : {}),
              },
            },
          }
        : {}),
    };

    const shows = await prisma.show.findMany({
      where,
      include: {
        movie: { select: { id: true, title: true, slug: true, posterUrl: true, durationMins: true, certificate: true } },
        screen: {
          include: {
            theatre: { include: { city: true } },
          },
        },
      },
      orderBy: { startTime: 'asc' },
    });

    return res.json({ success: true, data: shows });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = paramStr(req.params.id);
    const show = await prisma.show.findUnique({
      where: { id },
      include: {
        movie: true,
        screen: {
          include: {
            theatre: { include: { city: true } },
          },
        },
      },
    });
    if (!show) return next(new NotFoundError('Show not found'));
    return res.json({ success: true, data: show });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/seats', async (req, res, next) => {
  try {
    const showId = paramStr(req.params.id);
    const show = await prisma.show.findUnique({
      where: { id: showId },
      include: {
        movie: { select: { id: true, title: true, slug: true, posterUrl: true, language: true, certificate: true, durationMins: true } },
        screen: {
          include: {
            theatre: { include: { city: true } },
          },
        },
      },
    });
    if (!show) return next(new NotFoundError('Show not found'));

    // Release expired locks before reading seat map
    await prisma.showSeat.updateMany({
      where: {
        showId,
        status: 'LOCKED',
        lockedUntil: { lte: new Date() },
      },
      data: {
        status: 'AVAILABLE',
        lockedByUserId: null,
        lockedUntil: null,
      },
    });

    const showSeats = await prisma.showSeat.findMany({
      where: { showId },
      include: { seat: true },
      orderBy: [{ seat: { rowLabel: 'asc' } }, { seat: { seatNumber: 'asc' } }],
    });

    const seats = showSeats.map((ss) => ({
      showSeatId: ss.id,
      seatId: ss.seatId,
      rowLabel: ss.seat.rowLabel,
      seatNumber: ss.seat.seatNumber,
      code: ss.seat.code,
      category: ss.seat.category,
      price: ss.price,
      status: ss.status,
      lockedByUserId: ss.lockedByUserId,
      lockedUntil: ss.lockedUntil?.toISOString() ?? null,
    }));

    return res.json({
      success: true,
      data: {
        show,
        seats,
      },
    });
  } catch (err) {
    return next(err);
  }
});

export const showsRouter = router;
