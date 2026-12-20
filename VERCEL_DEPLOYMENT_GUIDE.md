# Vercel Deployment Guide

Status: **preparation complete, nothing deployed**. Do not push, deploy or migrate until the owner approves.

## 1. Architecture after adaptation

```
Browser
  │
  ├─ static assets / SPA routes ──► Vercel CDN (client/dist, index.html fallback)
  │
  └─ /api/v1/*, /sitemap.xml, /robots.txt
        │
        ▼
     api/index.js  (Vercel Node function, single Express handler)
        │  imports the pre-built server bundle
        ▼
     server/dist/vercel.js  →  createApp()  (Express 5, all existing routers)
        │
        ├─► PostgreSQL (external, via Prisma 6 + pooled DATABASE_URL)
        └─► Telegram Bot API  or  Cloudflare R2  (media storage)
```

- No `app.listen()` runs inside the function.
- The frontend and API share one origin, so the existing `/api/v1` client code is unchanged.
- `server/src/index.ts` still runs the classic long-lived server for non-Vercel hosting.

## 2. Files created / modified

Created:

- `api/index.js` — Vercel function entrypoint (imports the built bundle, restores `/api` prefix if a rewrite drops it).
- `server/src/vercel.ts` — exports the Express app without listening.
- `vercel.json` — rewrites, function config, output directory.
- `VERCEL_DEPLOYMENT_AUDIT.md`, `VERCEL_ENV_SETUP.md`, `VERCEL_DEPLOYMENT_GUIDE.md`.

Modified:

- `server/tsup.config.ts` — builds both `src/index.ts` and `src/vercel.ts`.
- `server/src/config/env.ts` — robust monorepo-root discovery (fixes paths in the compiled bundle).
- `database/prisma/schema.prisma` — Prisma `binaryTargets` for the Vercel Linux runtime (no DB change).
- `package.json` — added `vercel-build`.
- `.env.example` — placeholders instead of a real-looking Telegram token; Vercel-relevant variables documented.
- `.gitignore` — ignores `.vercel/`.

Not changed: any database data, migration, media record, production variable, or admin credential.

## 3. Vercel project settings

| Setting | Value |
|---|---|
| Root Directory | repository root (`Work/`) |
| Framework Preset | **Other** (`framework: null` in `vercel.json`) |
| Install Command | `npm install` (default; npm workspaces at root) |
| Build Command | `npm run vercel-build` |
| Output Directory | `client/dist` |
| Node.js Version | 20.x or 22.x (project requires `>=20.19`) |

`vercel.json` (already in the repo):

```json
{
  "framework": null,
  "buildCommand": "npm run vercel-build",
  "outputDirectory": "client/dist",
  "functions": { "api/index.js": { "maxDuration": 60, "includeFiles": ["node_modules/.prisma/client/**"] } },
  "rewrites": [
    { "source": "/api/:path*", "destination": "/api" },
    { "source": "/sitemap.xml", "destination": "/api" },
    { "source": "/robots.txt", "destination": "/api" },
    { "source": "/:path*", "destination": "/index.html" }
  ]
}
```

`npm run vercel-build` = `prisma generate --schema database/prisma/schema.prisma && npm run build -w server && npm run build -w client`.

## 4. Database

1. Create a managed PostgreSQL database (Neon, Supabase, Railway, RDS, …) with backups enabled.
2. Put the **pooled** connection string in `DATABASE_URL` (`sslmode=require` if required; `pgbouncer=true&connection_limit=1` for PgBouncer-style poolers).
3. Apply migrations **manually, after approval**, never in the Vercel build:
   ```bash
   # with the PRODUCTION DATABASE_URL in the shell environment
   npm run db:deploy
   ```
   `prisma migrate deploy` only applies pending additive migrations. It never resets, drops or truncates.
4. Take a backup first (`npm run db:backup` or the provider's snapshot).
5. Existing data is untouched by this preparation; no migration was created.

## 5. Storage

- **Telegram (currently configured locally)**: set `STORAGE_DRIVER=telegram`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_MEDIA_CHAT_ID`. The bot must be able to send to the chat. Media is delivered through `/api/v1/media/:id/raw`; the token never reaches the browser.
- **R2**: set `STORAGE_DRIVER=r2` and all `R2_*` values.
- **LOCAL**: works only for local development. Vercel's filesystem is ephemeral, and the existing LOCAL media files on disk will not exist inside a Vercel function. Before switching production to Vercel, those files must be copied to persistent storage and their records updated (or served from elsewhere). This guide deliberately does not move or delete them.

## 6. Deployment steps (after approval)

1. Review the diff and confirm `.env` is not committed.
2. Commit and push to GitHub (only with owner approval).
3. Import the repository at vercel.com → New Project.
4. Set the project settings from §3 and the environment variables from `VERCEL_ENV_SETUP.md`.
5. Deploy a **Preview** first.
6. Run the checks in §7 against the Preview URL.
7. Promote to Production only after the Preview is fully verified and the owner approves.
8. Point the domain only after that (not part of this task).

## 7. Preview verification checklist

```bash
curl -s https://<preview>/api/v1/health
curl -s https://<preview>/api/v1/public/bootstrap | head
curl -s https://<preview>/api/v1/public/translations | head
curl -sI https://<preview>/api/v1/media/<existing-media-id>/raw
curl -sI https://<preview>/sitemap.xml
curl -sI https://<preview>/robots.txt
```

Browser:

- Open `/`, `/projects`, `/applications`, `/blog`, `/about`, `/contact` and refresh each one (SPA fallback).
- Open `/admin/login`, sign in, open `/admin/applications`, refresh.
- Upload a small image (≤ 4 MB) and confirm it appears in the Telegram group and reloads from `/api/v1/media/:id/raw`.
- Confirm an oversized upload (> 4.5 MB body) shows a clear error rather than a platform error.

## 8. Known platform limitations

- **4.5 MB request body** per serverless invocation → keep `MAX_UPLOAD_SIZE_MB=4`; larger files need direct-to-R2 uploads (not implemented).
- **Function duration** capped by `maxDuration: 60` (Hobby max). Telegram downloads/sitemap generation fit comfortably.
- **Cold starts**: Prisma + Express add latency on the first request per instance.
- **In-memory rate limits** are per lambda instance; they are best-effort on Vercel.
- **No cron jobs** are configured (none are needed).
- **Ephemeral filesystem**: no LOCAL media persistence.

## 9. Rollback

- Vercel keeps previous deployments: promote the last known-good deployment.
- Database: do not roll back data. Restore from the pre-deploy backup only if a migration must be reversed, and only with owner approval.
- Code: revert the commit; `api/` and `vercel.json` are additive and do not affect the classic server.

## 10. Readiness

- All local checks passed: typecheck, build, server tests 63/63, client tests 65/65, Prisma generate, and a 22/22 endpoint smoke test against the exact Vercel handler bundle.
- Lint has only pre-existing errors in three unrelated legacy scripts.
- A real Vercel Preview has **not** been deployed (no Vercel project/CLI access here), so rewrite behavior and function packaging still need confirmation on the first Preview.
- **Preview deployment is ready to attempt** once the owner provides the Vercel project and environment variables and approves the push/deploy.
