import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { AuthenticatedRequest, optionalAuth } from '../middleware/auth.js';
import { NotFoundError } from '../utils/errors.js';
import { paramStr } from '../utils/params.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const {
      search,
      genre,
      language,
      status,
      citySlug,
      trending,
      featured,
      sort = 'popular',
    } = req.query as Record<string, string | undefined>;

    const where: Prisma.MovieWhereInput = {};

    if (status && ['NOW_SHOWING', 'UPCOMING', 'ARCHIVED'].includes(status)) {
      where.status = status as 'NOW_SHOWING' | 'UPCOMING' | 'ARCHIVED';
    }
    if (language) {
      where.language = { equals: language, mode: 'insensitive' };
    }
    if (trending === 'true') {
      where.isTrending = true;
    }
    if (featured === 'true') {
      where.isFeatured = true;
    }
    if (genre) {
      where.genres = { some: { slug: genre.toLowerCase() } };
    }
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { synopsis: { contains: search, mode: 'insensitive' } },
        { language: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (citySlug) {
      where.shows = {
        some: {
          isActive: true,
          startTime: { gte: new Date() },
          screen: {
            theatre: {
              isActive: true,
              city: { slug: citySlug },
            },
          },
        },
      };
    }

    const orderBy: Prisma.MovieOrderByWithRelationInput =
      sort === 'rating'
        ? { ratingAvg: 'desc' }
        : sort === 'latest'
          ? { releaseDate: 'desc' }
          : { ratingCount: 'desc' };

    const movies = await prisma.movie.findMany({
      where,
      include: { genres: true },
      orderBy,
    });

    return res.json({ success: true, data: movies });
  } catch (err) {
    return next(err);
  }
});

router.get('/suggestions', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.json({ success: true, data: { movies: [], events: [] } });
    }

    const [movies, events] = await Promise.all([
      prisma.movie.findMany({
        where: { title: { contains: q, mode: 'insensitive' } },
        select: { id: true, title: true, slug: true, posterUrl: true, language: true },
        take: 5,
      }),
      prisma.event.findMany({
        where: { title: { contains: q, mode: 'insensitive' }, isActive: true },
        select: { id: true, title: true, slug: true, posterUrl: true, venueName: true },
        take: 5,
      }),
    ]);

    return res.json({ success: true, data: { movies, events } });
  } catch (err) {
    return next(err);
  }
});

router.get('/recommendations', optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    let preferredGenreSlugs: string[] = [];

    if (req.user) {
      const [userBookings, userWishlist] = await Promise.all([
        prisma.booking.findMany({
          where: { userId: req.user.id, status: 'CONFIRMED', showId: { not: null } },
          select: { show: { select: { movie: { select: { genres: { select: { slug: true } } } } } } },
          take: 5,
        }),
        prisma.wishlist.findMany({
          where: { userId: req.user.id },
          select: { movie: { select: { genres: { select: { slug: true } } } } },
          take: 5,
        }),
      ]);

      const slugs = new Set<string>();
      for (const b of userBookings) {
        b.show?.movie.genres.forEach((g) => slugs.add(g.slug));
      }
      for (const w of userWishlist) {
        w.movie.genres.forEach((g) => slugs.add(g.slug));
      }
      preferredGenreSlugs = Array.from(slugs);
    }

    const movies = await prisma.movie.findMany({
      where: {
        status: 'NOW_SHOWING',
        ...(preferredGenreSlugs.length > 0
          ? { genres: { some: { slug: { in: preferredGenreSlugs } } } }
          : {}),
      },
      include: { genres: true },
      orderBy: [{ ratingAvg: 'desc' }, { ratingCount: 'desc' }],
      take: 6,
    });

    return res.json({ success: true, data: movies });
  } catch (err) {
    return next(err);
  }
});

router.get('/:slugOrId', async (req, res, next) => {
  try {
    const slugOrId = paramStr(req.params.slugOrId);
    const movie = await prisma.movie.findFirst({
      where: {
        OR: [{ id: slugOrId }, { slug: slugOrId }],
      },
      include: {
        genres: true,
        cast: { orderBy: { sortOrder: 'asc' } },
        reviews: {
          include: { user: { select: { id: true, name: true, avatarUrl: true } } },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });

    if (!movie) {
      return next(new NotFoundError('Movie not found'));
    }

    return res.json({ success: true, data: movie });
  } catch (err) {
    return next(err);
  }
});

export const moviesRouter = router;
