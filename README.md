# Developer Portfolio Platform

> Premium developer portfolio, CMS admin panel and application distribution platform

## Overview

A complete, production-oriented full-stack application featuring:

- **Developer Portfolio** - Showcase projects, applications, blog, and experience
- **CMS Admin Panel** - Full-featured content management with RBAC, analytics, and settings
- **Applications Distribution Platform** - Publish and distribute software via multiple download providers

## Built With

### Frontend
- React 19 + Vite 6 + TypeScript + Tailwind CSS 3 + Framer Motion 12 + Lucide React + React Router 7 + TanStack Query 5 + React Hook Form + Zod

### Backend
- Node.js + Express 5 + TypeScript + Zod + bcrypt + JWT

### Database
- PostgreSQL 18 via Prisma ORM

### Infrastructure
- Cloudflare R2 (optional) + local disk fallback + multiple download providers
- Trilingual UI (uzbek, english, russian)
- Premium dark editorial design

### Testing
- Vitest + RTL (unit), Playwright (E2E)
- ESLint + Prettier (linting/formatting)

## Prerequisites

- Node.js v26.15.0
- PostgreSQL 18 (or use embedded-postgres for development)
- Cloudflare account (for R2 storage, optional)

## Quick Start

```powershell
# 1. Install dependencies
npm install

# 2. Environment setup
cp .env.example .env
# Edit .env with your values (DATABASE_URL, JWT secrets, etc.)

# 3. Start development database
npm run dev:db

# 4. Start server and client
npm run dev

# 5. Open browser at http://localhost:5173
```

## Available Scripts

### Root Level
| Script | Description |
|---|---|
| `npm run setup` | First-time admin setup |
| `npm run dev` | Start all services (db + server + client) |
| `npm run build` | Build both server and client |
| `npm run start` | Start server only |
| `npm run typecheck` | Run TypeScript type checks |
| `npm run lint` | Run ESLint |
| `npm run format` | Run Prettier |
| `npm run test` | Run all tests (server + client) |
| `npm run test:server` | Run server Vitest tests |
| `npm run test:client` | Run client Vitest tests |
| `npm run test:e2e` | Run Playwright E2E tests |

### Workspace Scripts
- `npm run dev -w server` - Start server with tsx
- `npm run dev -w client` - Start Vite dev server
- `npm run dev -w database` - Start embedded PostgreSQL
- `npm run build -w server` - Build server with tsup
- `npm run build -w client` - Build client (Vite + tsc)
- `npm run test -w server` - Run server tests
- `npm run test -w client` - Run client tests

## Architecture

```
workspaces: [shared, database, server, client]
type: module (ESM)
node: v26.15.0 (Windows)

shared/          → Shared schemas, utils, permissions
database/        → Prisma schema, migrations, seeds
server/          → Express API, routes, services
client/          → React Vite app, components, pages
```

## Key Features

- **RBAC Authorization** - SUPER_ADMIN/ADMIN/EDITOR roles with 8 granular permissions
- **Authentication** - Access JWT (HS256, 15 min) + HttpOnly refresh token (double-submit CSRF)
- **Distribution** - R2, Google Drive, GitHub Releases, Dropbox, Custom URL with validation
- **Trilingual** - Base Uzbek + English/Russian overrides from DB + bundled defaults
- **Soft Delete** - Projects/applications/blog with /restore and /permanent endpoints
- **Media Validation** - Magic-byte detection, MIME type, allowlist, size limits
- **Analytics** - Visitor tracking via HttpOnly cookie, bot filtering, no raw IPs
- **SEO** - Dynamic sitemap.xml, robots.txt, route overrides, noIndex toggle
- **Audit Logging** - All admin actions logged with admin entity
- **First-time Setup** - CLI + SETUP_TOKEN environment variable

## Documentation

- `docs/PROJECT_PLAN.md` - Master project plan and milestones
- `docs/DATABASE_SCHEMA.md` - Complete Prisma schema documentation
- `docs/API_DOCUMENTATION.md` - Full API reference with all endpoints
- `docs/DEPLOYMENT.md` - Production deployment guide
- `docs/BACKUP_RESTORE.md` - Backup and restore procedures
- `docs/R2_STORAGE.md` - Cloudflare R2 configuration and usage

## Environment Variables

Key variables in `.env.example`:
- `DATABASE_URL` - PostgreSQL connection string
- `DATABASE_URL_TEST` - Test database connection
- `SETUP_TOKEN` - First-time setup token (2XSmJRyQMMpwFhWkSdDiz_XNgPWlonCP)
- `JWT_ACCESS_TOKEN_SECRET` - Access JWT signing secret
- `JWT_REFRESH_TOKEN_SECRET` - Refresh JWT signing secret
- `R2_*` - Cloudflare R2 credentials (optional)
- `CORS_ORIGIN` - Allowed origins for CORS
- `RATE_LIMIT_WINDOW_MS` - Rate limit window (900000 = 15 min)
- `API_PREFIX` - API version prefix (/api/v1)

## License

MIT
