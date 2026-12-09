import { Router } from 'express';
import { prisma } from '../lib/prisma.js';

const router = Router();

router.get('/cities', async (_req, res, next) => {
  try {
    const cities = await prisma.city.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
    return res.json({ success: true, data: cities });
  } catch (err) {
    return next(err);
  }
});

router.get('/banners', async (_req, res, next) => {
  try {
    const banners = await prisma.promotionalBanner.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    return res.json({ success: true, data: banners });
  } catch (err) {
    return next(err);
  }
});

router.get('/genres', async (_req, res, next) => {
  try {
    const genres = await prisma.genre.findMany({
      orderBy: { name: 'asc' },
    });
    return res.json({ success: true, data: genres });
  } catch (err) {
    return next(err);
  }
});

export const publicMetaRouter = router;
