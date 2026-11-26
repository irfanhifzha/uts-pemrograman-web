import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { env } from './config/env';
import { apiRouter } from './routes';
import { docsRouter } from './routes/docs';
import { errorHandler, notFound } from './middlewares/errorHandler';
import { checkOrigin } from './middlewares/checkOrigin';
import { globalLimiter } from './middlewares/rateLimit';

export const app = express();

app.set('json replacer', (_key: string, value: unknown) =>
  typeof value === 'bigint' ? Number(value) : value,
);
app.set('trust proxy', 1);

app.use(
  pinoHttp({
    enabled: env.NODE_ENV !== 'test',
    redact: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      'body.password',
    ],
  }),
);
if (env.NODE_ENV !== 'production') {
  // Swagger UI memakai skrip inline, jadi dipasang sebelum Helmet/CSP.
  app.use('/api/v1/docs', docsRouter);
}

app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
    credentials: true,
  }),
);
app.use(checkOrigin);
app.use(cookieParser());
app.use(express.json({ limit: '100kb' }));
app.use(globalLimiter);

app.use('/api/v1', apiRouter);

app.use(notFound);
app.use(errorHandler);
