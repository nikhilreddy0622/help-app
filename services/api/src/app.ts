import cors from 'cors';
import { LOCAL_UPLOAD_DIR } from './modules/media/routes';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { Prisma } from '@prisma/client';
import { env, isProd } from './config/env';
import { logger, prisma } from './lib/core';
import { AppError, ah } from './lib/http';
import { limiter } from './lib/limiter';
import { apiRouter } from './routes';
import { razorpayWebhook } from './modules/subscriptions/webhook';

export function createApp(prod = isProd) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render terminates TLS at its proxy

  // Browsers go straight to HTTPS for two years after one visit.
  app.use(helmet({ strictTransportSecurity: { maxAge: 63_072_000, includeSubDomains: true } }));
  // Render redirects plain HTTP itself; this is the second lock. A body or token sent over HTTP is refused, not redirected.
  app.use((req, res, next) => {
    if (!prod || req.secure || !req.headers['x-forwarded-proto'] || req.path === '/health') return next();
    if (req.method === 'GET' && !req.headers.authorization) return res.redirect(308, `https://${req.get('host')}${req.originalUrl}`);
    res.status(403).json({ data: null, error: { code: 'HTTPS_REQUIRED', message: 'Use https' } });
  });
  app.use(cors({ origin: env.CORS_ORIGINS.split(',').map((s) => s.trim()), credentials: false }));
  app.use(pinoHttp({
    logger, autoLogging: { ignore: (req) => req.url === '/health' },
    // Query strings hold what people searched for and where they are: keep them out of the logs.
    serializers: { req: (r: { url?: string }) => ({ ...r, url: r.url?.split('?')[0], query: undefined, params: undefined }) },
  }));

  // Webhook needs the raw body for signature verification — register BEFORE express.json().
  app.post('/api/v1/payments/webhooks/razorpay', express.raw({ type: 'application/json', limit: '1mb' }), ah(razorpayWebhook));

  app.use(express.json({ limit: '1mb' }));
  app.use('/api', limiter({ name: 'api', windowMs: 60_000, limit: 300, skip: (req) => req.path === '/v1/notifications/stream' }));

  // Render pings /health every few seconds. It must not touch the database, or Neon never sleeps.
  app.get('/health', (_req, res) => { res.json({ ok: true }); });
  app.get('/health/db', limiter({ name: 'health-db', windowMs: 60_000, limit: 10 }), ah(async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true });
  }));

  // Dev-only file serving for the local upload fallback (see media/routes.ts).
  if (!prod) {
    app.use('/uploads', express.static(LOCAL_UPLOAD_DIR, { maxAge: '1d', setHeaders: (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin') }));
  }

  app.use('/api/v1', apiRouter);

  app.use((_req, res) => res.status(404).json({ data: null, error: { code: 'NOT_FOUND', message: 'Route not found' } }));

  // Centralised error handler — never leaks internals in production.
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      return res.status(err.status).json({ data: null, error: { code: err.code, message: err.message, details: err.details } });
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === 'P2002') return res.status(409).json({ data: null, error: { code: 'DUPLICATE', message: 'Already exists' } });
      if (err.code === 'P2025') return res.status(404).json({ data: null, error: { code: 'NOT_FOUND', message: 'Resource not found' } });
    }
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({ data: null, error: { code: 'BAD_JSON', message: 'Malformed JSON body' } });
    }
    req.log?.error({ err }, 'unhandled error');
    res.status(500).json({ data: null, error: { code: 'INTERNAL', message: prod ? 'Something went wrong' : String(err) } });
  });

  return app;
}
