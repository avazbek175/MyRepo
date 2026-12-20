# Vercel Environment Setup

This project is a **same-origin** deployment: the Vite SPA and the Express API are served from one Vercel project (`/api/v1/...`). Because of that, **no `VITE_*` variable is required**, and **no secret may ever be placed in a `VITE_*` variable** (Vite inlines those into the browser bundle).

`.env.example` is the template. Never commit real values.

## 1. Variable inventory

### Server-only (Vercel → Project → Settings → Environment Variables)

| Variable | Required in production | Notes |
|---|---|---|
| `DATABASE_URL` | **Yes** | Managed PostgreSQL. Prefer the provider's **pooled** URL, e.g. `postgresql://...?sslmode=require&pgbouncer=true&connection_limit=1`. `sslmode=require` when the provider requires SSL. |
| `JWT_ACCESS_SECRET` | **Yes** | At least 32 chars; the server enforces **≥48** when `NODE_ENV=production`. |
| `CLIENT_ORIGIN` | **Yes** | Public site URL, e.g. `https://portfolio.example.com`. Used for CORS, sitemap, canonical/Open Graph URLs. For a Preview deployment you can set the preview alias or keep the production URL. |
| `TRUST_PROXY` | No longer required on Vercel | The app automatically trusts exactly one proxy hop when `VERCEL`/`VERCEL_ENV` is present. Set `true` only for other reverse-proxy deployments. |
| `STORAGE_DRIVER` | **Yes in production** | `telegram` or `r2`. `local` is ephemeral on Vercel and not supported for persistent media. |
| `TELEGRAM_BOT_TOKEN` | Yes when `STORAGE_DRIVER=telegram` | Bot must be a member/admin of the target group. Server-only; never logged or returned. |
| `TELEGRAM_MEDIA_CHAT_ID` | Yes when `STORAGE_DRIVER=telegram` | Group/channel id (negative, e.g. `-100...`). |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | Yes when `STORAGE_DRIVER=r2` | Optional `R2_ENDPOINT`, `R2_PUBLIC_URL`. |
| `SETUP_TOKEN` | Only for first-time admin setup | Remove/unset after the owner account exists. |
| `ACCESS_TOKEN_TTL_SECONDS` | No | Default `900`. |
| `REFRESH_TOKEN_TTL_DAYS` | No | Default `7`. |
| `CORS_EXTRA_ORIGINS` | No | Comma-separated extra origins. |
| `COOKIE_DOMAIN` | No | Only for cross-subdomain cookies (e.g. `.example.com`). Omit for same-origin. |
| `MAX_UPLOAD_SIZE_MB` | Recommended | **Set to `4` on Vercel** (4.5 MB request-body limit). |
| `TELEGRAM_UPLOAD_MAX_SIZE` | No | Telegram upload cap in MB (1–50), default `10`. |
| `LOGIN_RATE_LIMIT_MAX`, `CONTACT_RATE_LIMIT_MAX`, `PUBLIC_RATE_LIMIT_MAX`, `ANALYTICS_RATE_LIMIT_MAX`, `DOWNLOAD_RATE_LIMIT_MAX` | No | Optional in-memory limiter overrides. |
| `LOG_LEVEL` | No | Default `info`. |
| `NODE_ENV` | Managed by Vercel | Do not override; Vercel sets `production`. |

### Never set on Vercel

| Variable | Why |
|---|---|
| `TEST_DATABASE_URL` | Only for the automated test-suite. |
| `PORT` | Serverless functions do not listen on a port. |
| `LOCAL_UPLOAD_DIR` | Ephemeral filesystem. Only for local development. |

### Frontend/public

| Variable | Required | Notes |
|---|---|---|
| `VITE_API_URL` | **No** | The API is same-origin (`/api/v1`). Do not add one. |
| Any secret with a `VITE_` prefix | **Never** | Inlined into the browser bundle. |

## 2. Configuring in Vercel

Dashboard: **Project → Settings → Environment Variables** → choose scope (**Production**, **Preview**, **Development**) per variable.

CLI equivalent:

```bash
vercel env add DATABASE_URL production
vercel env add JWT_ACCESS_SECRET production
vercel env add CLIENT_ORIGIN production
vercel env add TRUST_PROXY production
vercel env add STORAGE_DRIVER production
vercel env add TELEGRAM_BOT_TOKEN production
vercel env add TELEGRAM_MEDIA_CHAT_ID production
```

Pull them locally (writes `.env.local`, never commit it):

```bash
vercel env pull .env.local
```

## 3. Preview vs Production guidance

- **Production**: full set of variables, production `CLIENT_ORIGIN`, production database and storage.
- **Preview**: either reuse production config (simplest but risky: admin uploads in a Preview would write to the real Telegram group/database) or use a **separate Preview database and Telegram chat/R2 bucket**. Recommended for safe testing.
- `DATABASE_URL` is evaluated per deployment; changing it requires a redeploy (or new deployment) to take effect.
- Secrets are never visible in the browser: only server-side code reads them (`server/src/config/env.ts`).

## 4. Secret hygiene

- `.env` is git-ignored; `.env.example` contains placeholders only.
- A real-looking Telegram token previously sat in `.env.example`. It has been replaced with an empty placeholder. If that token was ever real, revoke it in BotFather and issue a new one, then update `TELEGRAM_BOT_TOKEN` everywhere.
- Rotate `JWT_ACCESS_SECRET` only deliberately: it invalidates all access tokens (sessions refresh through the DB-backed refresh cookie, but refresh rotation signs new access tokens).
