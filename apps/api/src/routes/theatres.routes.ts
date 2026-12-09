import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { NotFoundError } from '../utils/errors.js';
import { paramStr } from '../utils/params.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const citySlug = req.query.citySlug ? String(req.query.citySlug) : undefined;
    const theatres = await prisma.theatre.findMany({
      where: {
        isActive: true,
        ...(citySlug ? { city: { slug: citySlug } } : {}),
      },
      include: {
        city: true,
        screens: {
          orderBy: { screenNumber: 'asc' },
          select: { id: true, name: true, screenNumber: true, capacity: true, format: true, soundSystem: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    return res.json({ success: true, data: theatres });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = paramStr(req.params.id);
    const theatre = await prisma.theatre.findFirst({
      where: { OR: [{ id }, { slug: id }] },
      include: {
        city: true,
        screens: {
          orderBy: { screenNumber: 'asc' },
          include: {
            shows: {
              where: { isActive: true, startTime: { gte: new Date() } },
              include: { movie: { select: { id: true, title: true, slug: true, posterUrl: true, certificate: true, language: true } } },
              orderBy: { startTime: 'asc' },
            },
          },
        },
      },
    });
    if (!theatre) return next(new NotFoundError('Theatre not found'));
    return res.json({ success: true, data: theatre });
  } catch (err) {
    return next(err);
  }
});

export const theatresRouter = router;
