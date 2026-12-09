import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { NotFoundError } from '../utils/errors.js';
import { paramStr } from '../utils/params.js';

const router = Router();

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  comment: z.string().trim().min(5).max(1000),
});

router.get('/movies/:movieId/reviews', async (req, res, next) => {
  try {
    const movieId = paramStr(req.params.movieId);
    const reviews = await prisma.review.findMany({
      where: { movieId },
      include: { user: { select: { id: true, name: true, avatarUrl: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ success: true, data: reviews });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/movies/:movieId/reviews',
  requireAuth,
  validateBody(reviewSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const movieId = paramStr(req.params.movieId);
      const movie = await prisma.movie.findUnique({ where: { id: movieId } });
      if (!movie) return next(new NotFoundError('Movie not found'));

      const result = await prisma.$transaction(async (tx) => {
        const review = await tx.review.upsert({
          where: {
            userId_movieId: {
              userId: req.user!.id,
              movieId,
            },
          },
          update: {
            rating: req.body.rating,
            title: req.body.title ?? null,
            comment: req.body.comment,
          },
          create: {
            userId: req.user!.id,
            movieId,
            rating: req.body.rating,
            title: req.body.title ?? null,
            comment: req.body.comment,
          },
          include: { user: { select: { id: true, name: true, avatarUrl: true } } },
        });

        const aggregate = await tx.review.aggregate({
          where: { movieId },
          _avg: { rating: true },
          _count: { _all: true },
        });

        await tx.movie.update({
          where: { id: movieId },
          data: {
            ratingAvg: Number((aggregate._avg?.rating || 0).toFixed(1)),
            ratingCount: aggregate._count?._all ?? 0,
          },
        });

        return review;
      });

      return res.status(201).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/wishlist', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const items = await prisma.wishlist.findMany({
      where: { userId: req.user!.id },
      include: { movie: { include: { genres: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ success: true, data: items });
  } catch (err) {
    return next(err);
  }
});

router.post('/wishlist/:movieId', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const movieId = paramStr(req.params.movieId);
    const movie = await prisma.movie.findUnique({ where: { id: movieId } });
    if (!movie) return next(new NotFoundError('Movie not found'));

    const item = await prisma.wishlist.upsert({
      where: {
        userId_movieId: {
          userId: req.user!.id,
          movieId,
        },
      },
      update: {},
      create: {
        userId: req.user!.id,
        movieId,
      },
    });
    return res.status(201).json({ success: true, data: item });
  } catch (err) {
    return next(err);
  }
});

router.delete('/wishlist/:movieId', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const movieId = paramStr(req.params.movieId);
    await prisma.wishlist.deleteMany({
      where: { userId: req.user!.id, movieId },
    });
    return res.json({ success: true, message: 'Removed from wishlist' });
  } catch (err) {
    return next(err);
  }
});

export const engagementRouter = router;
