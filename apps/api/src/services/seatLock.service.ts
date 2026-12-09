import { Prisma } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';

export interface SeatLockResult {
  showId: string;
  lockedSeatIds: string[];
  lockedUntil: string;
  userId: string;
}

export async function lockShowSeats(
  showId: string,
  showSeatIds: string[],
  userId: string
): Promise<SeatLockResult> {
  if (showSeatIds.length === 0) {
    throw new BadRequestError('Select at least one seat to lock');
  }
  if (showSeatIds.length > env.maxSeatsPerBooking) {
    throw new BadRequestError(`You can select at most ${env.maxSeatsPerBooking} seats per booking`);
  }

  const uniqueSeatIds = Array.from(new Set(showSeatIds));
  const now = new Date();
  const lockedUntil = new Date(now.getTime() + env.seatLockTtlSeconds * 1000);

  return prisma.$transaction(
    async (tx) => {
      const show = await tx.show.findUnique({ where: { id: showId } });
      if (!show || !show.isActive) {
        throw new NotFoundError('Show not found or inactive');
      }

      // Release expired locks on this show first
      await tx.showSeat.updateMany({
        where: {
          showId,
          status: 'LOCKED',
          lockedUntil: { lte: now },
        },
        data: {
          status: 'AVAILABLE',
          lockedByUserId: null,
          lockedUntil: null,
        },
      });

      const targetSeats = await tx.showSeat.findMany({
        where: {
          showId,
          id: { in: uniqueSeatIds },
        },
        include: { seat: true },
      });

      if (targetSeats.length !== uniqueSeatIds.length) {
        throw new NotFoundError('One or more selected seats do not belong to this show');
      }

      const existingUserLocks = await tx.showSeat.count({
        where: {
          showId,
          status: 'LOCKED',
          lockedByUserId: userId,
          id: { notIn: uniqueSeatIds },
        },
      });

      if (existingUserLocks + uniqueSeatIds.length > env.maxSeatsPerBooking) {
        throw new BadRequestError(
          `Maximum ${env.maxSeatsPerBooking} active seats allowed per user for a show`
        );
      }

      const unavailable = targetSeats.filter(
        (s) =>
          s.status === 'BOOKED' ||
          s.status === 'BLOCKED' ||
          (s.status === 'LOCKED' && s.lockedByUserId !== userId)
      );

      if (unavailable.length > 0) {
        throw new ConflictError('Some selected seats are no longer available', {
          unavailableCodes: unavailable.map((s) => s.seat.code),
        });
      }

      const updateResult = await tx.showSeat.updateMany({
        where: {
          showId,
          id: { in: uniqueSeatIds },
          OR: [
            { status: 'AVAILABLE' },
            { status: 'LOCKED', lockedByUserId: userId },
          ],
        },
        data: {
          status: 'LOCKED',
          lockedByUserId: userId,
          lockedUntil,
          version: { increment: 1 },
        },
      });

      if (updateResult.count !== uniqueSeatIds.length) {
        throw new ConflictError('Concurrent seat selection detected; please retry');
      }

      return {
        showId,
        lockedSeatIds: uniqueSeatIds,
        lockedUntil: lockedUntil.toISOString(),
        userId,
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );
}

export async function unlockShowSeats(
  showId: string,
  showSeatIds: string[],
  userId: string
): Promise<{ showId: string; unlockedSeatIds: string[] }> {
  const uniqueIds = Array.from(new Set(showSeatIds));
  if (uniqueIds.length === 0) {
    return { showId, unlockedSeatIds: [] };
  }

  await prisma.showSeat.updateMany({
    where: {
      showId,
      id: { in: uniqueIds },
      status: 'LOCKED',
      lockedByUserId: userId,
    },
    data: {
      status: 'AVAILABLE',
      lockedByUserId: null,
      lockedUntil: null,
      version: { increment: 1 },
    },
  });

  return { showId, unlockedSeatIds: uniqueIds };
}

export async function releaseExpiredSeatLocks(): Promise<Array<{ showId: string; seatIds: string[] }>> {
  const now = new Date();
  const expired = await prisma.showSeat.findMany({
    where: {
      status: 'LOCKED',
      lockedUntil: { lte: now },
    },
    select: { id: true, showId: true },
  });

  if (expired.length === 0) return [];

  await prisma.showSeat.updateMany({
    where: {
      id: { in: expired.map((e) => e.id) },
      status: 'LOCKED',
      lockedUntil: { lte: now },
    },
    data: {
      status: 'AVAILABLE',
      lockedByUserId: null,
      lockedUntil: null,
      version: { increment: 1 },
    },
  });

  const grouped = new Map<string, string[]>();
  for (const item of expired) {
    const arr = grouped.get(item.showId) ?? [];
    arr.push(item.id);
    grouped.set(item.showId, arr);
  }

  return Array.from(grouped.entries()).map(([showId, seatIds]) => ({ showId, seatIds }));
}
