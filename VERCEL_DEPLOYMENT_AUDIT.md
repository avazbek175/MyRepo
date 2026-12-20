# Vercel Deployment Audit

Date: 2026-12-20
Scope: `C:\Users\Avazbek\Desktop\Work` (Developer Portfolio Platform)
Method: source inspection of the actual repository (not the older docs).

## 1. Current architecture (verified from source)

### Monorepo

- npm workspaces declared in the root `package.json`: `shared`, `database`, `server`, `client`.
- Root scripts: `dev`, `build`, `start`, `typecheck`, `lint`, `test`, `test:server`, `test:client`, `db:generate`, `db:migrate`, `db:deploy`, `db:seed`, `admin:create`.
- Node engine: `>=20.19`.

### Frontend (`client/`)

- React 19 + Vite 6 + TypeScript, SPA with `BrowserRouter` (`client/src/main.tsx`) and `Routes` in `client/src/App.tsx` (public routes plus `/admin/*`).
- API calls use `API_PREFIX = '/api/v1'` from `@portfolio/shared` against the **same origin**. No `VITE_*` variables are used anywhere in `client/src` (verified by grep), so no frontend API base URL is required.
- Dev server proxies `/api`, `/sitemap.xml`, `/robots.txt` to `http://localhost:4000`.
- Build: `tsc --noEmit && vite build` → `client/dist`.

### Backend (`server/`)

- Express 5 + TypeScript (ESM), factory `createApp()` in `server/src/app.ts`; `server/src/index.ts` calls `app.listen()` for long-running use.
- Middleware order: helmet → CORS (`credentials: true`, allowlist from `CLIENT_ORIGIN` + `CORS_EXTRA_ORIGINS`) → compression → pino-http → `express.json/urlencoded` → cookie-parser → routes → notFound → error handler.
- Routes: `/api/v1/health`, `/sitemap.xml`, `/robots.txt`, `/api/v1/public/*`, `/api/v1/auth/*`, `/api/v1/admin/*`, `/api/v1/media/*`.
- Auth: short-lived JWT access token (returned in JSON, kept in memory by the client) + rotating refresh token in an HttpOnly cookie (`pv_refresh`, path `/api/v1/auth`) + double-submit CSRF cookie/header (`pv_csrf` / `X-CSRF-Token`). RBAC via `requirePermission`.
- Rate limiting: `express-rate-limit` in-memory stores (login, contact, public API, analytics, download).
- Build: `tsup` (esbuild) → `server/dist/index.js`, ESM, `@portfolio/shared` bundled, all other deps external.

### Database (`database/`)

- Prisma ORM 6.19.3 + PostgreSQL. Schema: `database/prisma/schema.prisma`; additive migrations in `database/prisma/migrations`.
- `MediaFile` supports `StorageProvider` enum `R2 | LOCAL | TELEGRAM` with Telegram `chat_id`, `file_id`, `unique_file_id`, `message_id`.
- Migration workflow: `prisma migrate dev` locally, `prisma migrate deploy` for production (`npm run db:deploy`).

### Storage

- `server/src/services/storage.service.ts`: `local` (disk), `r2` (S3-compatible), selected by `STORAGE_DRIVER` (auto-detects R2 when all `R2_*` are set).
- Telegram media is handled by `media.service.ts` / `media.routes.ts` (`sendDocument` with a SHA-256 integrity check; delivery through `GET /api/v1/media/:id/raw`, bot token server-side only).
- Uploads use multer memory storage (`upload.single('file')` in `server/src/routes/admin/ops.routes.ts`).

### Environment (`server/src/config/env.ts`)

Server-only schema including `DATABASE_URL`, `JWT_ACCESS_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_MEDIA_CHAT_ID`, `R2_*`, `STORAGE_DRIVER`, `CLIENT_ORIGIN`, `TRUST_PROXY`, `COOKIE_DOMAIN`, `MAX_UPLOAD_SIZE_MB`, `LOCAL_UPLOAD_DIR`.
Optional rate-limit overrides are read directly from `process.env` in `middleware/rateLimit.ts`.

### Existing deployment assets before this work

- **No `vercel.json`, no Vercel configuration, no serverless entrypoint.**
- `docs/DEPLOYMENT.md` is stale (it mentions variables that do not exist, such as `JWT_REFRESH_TOKEN_SECRET`, `R2_BUCKET_NAME`, `RATE_LIMIT_*`, and an SMTP setup that is not implemented).
- Root `index.ts` is a stray duplicate of `server/src/index.ts` with broken `./app.js` imports; it is not referenced by any script.

## 2. Deployment blockers found

| # | Blocker | Resolution in this preparation |
|---|---|---|
| 1 | Backend starts a permanent listener (`app.listen`) | Added `server/src/vercel.ts` exporting the Express app and `api/index.js` as the Vercel handler. `index.ts` remains for local/non-serverless hosting. |
| 2 | Server source uses NodeNext-style `.js` import specifiers. A plain esbuild bundle (what Vercel uses) cannot resolve them to `.ts` (verified locally: `Could not resolve "../server/src/app.js"`). | The handler imports the **pre-built** `server/dist/vercel.js` produced by the existing `tsup` pipeline, so Vercel only sees plain JS. |
| 3 | `env.ts` derived the repo root as `import.meta.url/../../..`, which is wrong once bundled into `server/dist` (smoke test exposed it: local media path resolved outside the repo). | Replaced with `findRepoRoot()` that walks up to the workspace `package.json` (works from `src`, `dist`, and Vercel's function dir). |
| 4 | Prisma engine binary for the Vercel Linux runtime was not generated. | Added `binaryTargets = ["native", "rhel-openssl-3.0.x"]` to the Prisma generator (verified: `libquery_engine-rhel-openssl-3.0.x.so.node` is generated). |
| 5 | Prisma Client must exist on Vercel and connections must not exhaust PostgreSQL. | `vercel-build` runs `prisma generate`; use a pooled `DATABASE_URL` with `connection_limit=1` (documented). Existing singleton in `config/prisma.ts` is serverless-safe. |
| 6 | Vercel serverless request body limit is 4.5 MB, but `MAX_UPLOAD_SIZE_MB` defaults to 100. | Documented: set `MAX_UPLOAD_SIZE_MB=4` on Vercel, or upload large binaries directly to R2. |
| 7 | The filesystem is ephemeral: `LOCAL` storage cannot be permanent, and the 8 existing LOCAL media files will not exist inside a Vercel function. | Documented: use R2 or Telegram in production; existing LOCAL files must be migrated to persistent storage before relying on them in production. Nothing was deleted. |
| 8 | API and SPA need non-conflicting rewrites; deep links must work. | `vercel.json` rewrites `/api/*`, `/sitemap.xml`, `/robots.txt` to the function and everything else to `/index.html`. |
| 9 | In-memory rate limits are per lambda instance. | Documented as a limitation (use an external store if strict limits are required). |
| 10 | Behind Vercel's proxy, `req.ip` and secure cookies need correct proxy handling. | Documented: set `TRUST_PROXY=true`. Cookies already use `secure` in production with `SameSite=Strict`. |
| 11 | `.env.example` contained a real-looking Telegram bot token and chat ID. | Replaced with empty placeholders. The exposed token should be revoked via BotFather (recommended; not done automatically). |

## 3. What was verified locally

- `npm run typecheck` (shared/server/client): pass.
- `npm run build`: pass (server `dist/index.js` + `dist/vercel.js`, client `client/dist`).
- `npm run lint`: only pre-existing errors in `database/run_seed.mjs`, `run_seed.mjs`, `test_prisma.js` remain.
- Server tests: 63/63 pass. Client tests: 65/65 pass.
- `prisma generate` with the new binary targets: pass.
- **Handler smoke test (22/22 checks)** against the actual built bundle `server/dist/vercel.js` served over HTTP:
  - `/api/v1/health`
  - `/api/v1/public/bootstrap`, `/translations`, `/applications`, `/projects`
  - `/sitemap.xml`, `/robots.txt`
  - `GET /api/v1/media/:id/raw` for an existing LOCAL row and an existing TELEGRAM row (Telegram download proxy)
  - admin login, `/auth/me`, refresh with cookie + CSRF, `/admin/applications` list
  - application create/update/soft-delete, download-source creation, public mirror download resolution
  - multipart media upload, `/raw` delivery, and forced delete (LOCAL driver override; nothing was sent to Telegram)
- `vercel.json` parses as valid JSON.

## 4. What could not be verified in this environment

- No Vercel CLI/project link is available locally (`vercel` is not installed), so `vercel build` / a real Preview deployment was not run.
- The exact Vercel rewrite behavior (`req.url` preservation) and function packaging are therefore documented assumptions to confirm on the first Preview deployment. The handler defensively restores an `/api` prefix if a rewritten URL arrives without it.
- Production PostgreSQL pooling and SSL behavior depend on the chosen provider and must be verified against the real DATABASE_URL.

## 5. Compatibility notes

- LOCAL and R2 code paths were left intact; only `STORAGE_DRIVER` selects them.
- Existing media records were not modified or deleted.
- No database migration was created or applied by this work.
- No production environment variable was changed.
