import type http from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { env } from '../config/env.js';
import { verifyAuthToken } from '../middleware/auth.js';

let io: SocketIOServer | null = null;

export function initSocketServer(httpServer: http.Server): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.clientUrl.split(',').map((o) => o.trim()),
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (token) {
      try {
        const user = verifyAuthToken(token);
        socket.join(`user:${user.sub}`);
      } catch {
        // Allow anonymous show viewing rooms
      }
    }

    socket.on('show:join', (showId: string) => {
      if (typeof showId === 'string' && showId.length > 0) {
        socket.join(`show:${showId}`);
      }
    });

    socket.on('show:leave', (showId: string) => {
      if (typeof showId === 'string' && showId.length > 0) {
        socket.leave(`show:${showId}`);
      }
    });
  });

  return io;
}

export function emitSeatUpdate(
  showId: string,
  payload: {
    action: 'LOCKED' | 'UNLOCKED' | 'BOOKED' | 'EXPIRED';
    seatIds: string[];
    userId?: string | null;
    lockedUntil?: string | null;
  }
) {
  io?.to(`show:${showId}`).emit('seats:updated', {
    showId,
    ...payload,
  });
}

export function emitUserNotification(userId: string, payload: Record<string, unknown>) {
  io?.to(`user:${userId}`).emit('notification:new', payload);
}
