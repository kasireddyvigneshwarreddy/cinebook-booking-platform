import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { authRouter } from './routes/auth.routes.js';
import { bookingsRouter } from './routes/bookings.routes.js';
import { publicMetaRouter } from './routes/cities.routes.js';
import { moviesRouter } from './routes/movies.routes.js';
import { engagementRouter } from './routes/reviews.routes.js';
import { eventsRouter } from './routes/events.routes.js';
import { showsRouter } from './routes/shows.routes.js';
import { theatresRouter } from './routes/theatres.routes.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.clientUrl.split(',').map((o) => o.trim()),
      credentials: true,
    })
  );

  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );

  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'cinebook-api',
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/bookings', bookingsRouter);
  app.use('/api', publicMetaRouter);
  app.use('/api/movies', moviesRouter);
  app.use('/api/events', eventsRouter);
  app.use('/api/theatres', theatresRouter);
  app.use('/api/shows', showsRouter);
  app.use('/api', engagementRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
