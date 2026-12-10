import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';
import { paramStr } from '../utils/params.js';

const router = Router();

function parseDate(value: string | undefined, field: string): Date | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestError(`Invalid ${field} date`);
  }
  return parsed;
}

router.get('/', async (req, res, next) => {
  try {
    const {
      search,
      category,
      citySlug,
      featured,
      from,
      to,
      page: pageQuery,
      limit: limitQuery,
    } = req.query as Record<string, string | undefined>;

    const page = pageQuery === undefined ? 1 : Number(pageQuery);
    const limit = limitQuery === undefined ? 12 : Number(limitQuery);
    if (!Number.isInteger(page) || page < 1) {
      throw new BadRequestError('Page must be a positive integer');
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw new BadRequestError('Limit must be an integer between 1 and 50');
    }

    const fromDate = parseDate(from, 'from');
    const toDate = parseDate(to, 'to');
    if (fromDate && toDate && fromDate > toDate) {
      throw new BadRequestError('The from date must be earlier than or equal to the to date');
    }

    const startTime: Prisma.DateTimeFilter = { gte: fromDate && fromDate > new Date() ? fromDate : new Date() };
    if (toDate) startTime.lte = toDate;

    const where: Prisma.EventWhereInput = {
      isActive: true,
      startTime,
      ...(category ? { category: { slug: category.toLowerCase() } } : {}),
      ...(citySlug ? { city: { slug: citySlug.toLowerCase(), isActive: true } } : {}),
      ...(featured === 'true' ? { isFeatured: true } : {}),
      ...(search?.trim()
        ? {
            OR: [
              { title: { contains: search.trim(), mode: 'insensitive' } },
              { description: { contains: search.trim(), mode: 'insensitive' } },
              { venueName: { contains: search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const events = await prisma.event.findMany({
      where,
      include: {
        category: true,
        city: { select: { id: true, name: true, state: true, slug: true } },
        tickets: { orderBy: { price: 'asc' } },
      },
      orderBy: [{ isFeatured: 'desc' }, { startTime: 'asc' }],
      skip: (page - 1) * limit,
      take: limit + 1,
    });

    const hasMore = events.length > limit;
    return res.json({
      success: true,
      data: events.slice(0, limit),
      pagination: { page, limit, hasMore },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:slugOrId', async (req, res, next) => {
  try {
    const slugOrId = paramStr(req.params.slugOrId);
    const event = await prisma.event.findFirst({
      where: {
        OR: [{ id: slugOrId }, { slug: slugOrId }],
        isActive: true,
      },
      include: {
        category: true,
        city: { select: { id: true, name: true, state: true, slug: true } },
        tickets: { orderBy: { price: 'asc' } },
      },
    });

    if (!event) {
      return next(new NotFoundError('Event not found'));
    }

    return res.json({ success: true, data: event });
  } catch (err) {
    return next(err);
  }
});

export const eventsRouter = router;
