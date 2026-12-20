// Vercel serverless function entrypoint.
//
// The Express app is pre-built by tsup into server/dist/vercel.js so Vercel only
// has to trace/bundle plain JavaScript (the server source uses NodeNext-style
// ".js" import specifiers that a plain esbuild bundle cannot resolve).
//
// Build order: `npm run vercel-build` generates Prisma, builds the server
// bundle, then builds the client. Vercel runs the build command before it
// packages functions, so server/dist/vercel.js exists at packaging time.
import app from '../server/dist/vercel.js';

export default function handler(req, res) {
  // Vercel rewrites /api/* to this function. The original request URL is
  // normally preserved, but if a rewrite ever hands us a bare path we restore
  // the /api prefix so the Express routers (mounted at /api/v1) still match.
  const url = req.url || '/';
  if (!url.startsWith('/api')) {
    req.url = `/api${url.startsWith('/') ? '' : '/'}${url}`;
  }
  return app(req, res);
}
