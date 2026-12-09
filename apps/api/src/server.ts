import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { releaseExpiredSeatLocks } from './services/seatLock.service.js';
import { emitSeatUpdate, initSocketServer } from './socket/index.js';

const app = createApp();
const server = http.createServer(app);
initSocketServer(server);

// Periodically expire stale seat locks and broadcast real-time availability
const lockExpiryInterval = setInterval(async () => {
  try {
    const released = await releaseExpiredSeatLocks();
    for (const item of released) {
      emitSeatUpdate(item.showId, {
        action: 'EXPIRED',
        seatIds: item.seatIds,
      });
    }
  } catch (err) {
    console.warn('[SeatLockSweeper] Failed to release expired locks:', err);
  }
}, 30_000);

server.listen(env.port, () => {
  console.log(`CineBook API listening on http://localhost:${env.port}`);
});

process.on('SIGTERM', () => {
  clearInterval(lockExpiryInterval);
  server.close();
});
