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
  // Vercel preserves the original request URL when it rewrites requests to this
  // function (including /robots.txt and /sitemap.xml), so the URL must not be
  // rewritten here. Express routes on the real path: /api/v1/* for the API and
  // /robots.txt, /sitemap.xml for SEO.
  return app(req, res);
}
