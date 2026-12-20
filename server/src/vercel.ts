import { createApp } from './app.js';

/**
 * Vercel serverless entrypoint.
 *
 * Exports the Express application without calling `app.listen()` so that the
 * `api/index.js` function can hand requests to it inside Vercel's Node runtime.
 * The long-running entrypoint (`src/index.ts`) is unchanged.
 */
const app = createApp();

export default app;
