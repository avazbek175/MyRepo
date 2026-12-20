import crypto from 'node:crypto';
import express, { type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { publicApiLimiter } from './middleware/rateLimit.js';
import { authRouter } from './routes/auth.routes.js';
import { adminRouter } from './routes/admin/index.js';
import { mediaRouter } from './routes/media.routes.js';
import { publicRouter } from './routes/public.routes.js';
import { buildRobotsTxt, buildSitemapXml } from './services/seo.service.js';
import { asyncHandler } from './utils/http.js';

/**
 * Resolves the Express `trust proxy` setting.
 *
 * Vercel terminates TLS at its edge proxy, so exactly one proxy hop is trusted
 * when running there. Everywhere else (local development, tests, self-hosting)
 * no proxy is trusted unless TRUST_PROXY is explicitly enabled.
 *
 * Trusting exactly one hop keeps `req.ip` derived from the address Vercel
 * appended, so a client-supplied X-Forwarded-For value cannot spoof the IP used
 * by rate limiting.
 */
export function resolveTrustProxy(trustProxyEnabled: boolean, isVercelRuntime: boolean): 1 | false {
  return trustProxyEnabled || isVercelRuntime ? 1 : false;
}

function isVercelRuntime(): boolean {
  return process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
}

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  const trustProxy = resolveTrustProxy(env.TRUST_PROXY, isVercelRuntime());
  if (trustProxy !== false) app.set('trust proxy', trustProxy);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'none'"],
        },
      },
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin / curl requests have no Origin header.
        if (!origin) return callback(null, true);
        if (env.clientOrigins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Requested-With'],
      maxAge: 600,
    }),
  );

  app.use(compression());

  if (!env.isTest) {
    app.use(
      pinoHttp({
        logger,
        genReqId: (req, res) => {
          const existing = req.headers['x-request-id'];
          const id = typeof existing === 'string' && existing.length <= 80 ? existing : crypto.randomUUID();
          res.setHeader('x-request-id', id);
          return id;
        },
        autoLogging: {
          ignore: (req) => req.url === '/api/v1/health' || req.url?.startsWith('/api/v1/media/') === true,
        },
      }),
    );
  }

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'portfolio-api',
      environment: env.NODE_ENV,
      timestamp: new Date().toISOString(),
    });
  });

  app.get(
    '/sitemap.xml',
    asyncHandler(async (_req, res) => {
      const xml = await buildSitemapXml(env.CLIENT_ORIGIN);
      res.type('application/xml').setHeader('Cache-Control', 'public, max-age=3600');
      res.send(xml);
    }),
  );

  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send(buildRobotsTxt(env.CLIENT_ORIGIN));
  });

  app.use('/api/v1/public', publicApiLimiter, publicRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/media', mediaRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
