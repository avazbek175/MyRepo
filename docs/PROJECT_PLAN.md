# Developer Portfolio Platform - Master Project Plan

## Objective
Build a complete, production-oriented Developer Portfolio + CMS Admin Panel + Applications Distribution Platform.

## Technology Stack
- **Frontend**: React 19 + Vite 6 + TypeScript + Tailwind CSS 3 + Framer Motion 12 + Lucide React + React Router 7 + TanStack Query 5 + React Hook Form + Zod
- **Backend**: Node/Express/TS + Zod + JWT + bcrypt + PostgreSQL + Prisma
- **Database**: PostgreSQL 18 via embedded-postgres (development) + production PostgreSQL
- **Storage**: Cloudflare R2 + local disk fallback + Google Drive + GitHub Releases + Dropbox + Custom URL
- **Testing**: Vitest/RTL/Supertest (unit), Playwright (E2E)
- **Linting/Formatting**: ESLint flat config + Prettier
- **Internationalization**: i18next 25 + react-i18next 15 (trilingual: uz default, en, ru)
- **Design**: Premium dark editorial design, accent lime #C6F24E, near-black #08090A

## Architecture
- **Monorepo** with npm workspaces: root + `shared`, `database`, `server`, `client`
- **API**: Versioned at `/api/v1/`
- **Admin**: All routes under `/admin/*`
- **Public**: SEO-optimized pages at `/`, `/projects`, `/projects/:slug`, `/applications`, `/applications/:slug`, `/blog`, `/blog/:slug`, `/about`, `/contact`, `/privacy`, `/terms`
- **Routing**: Layout route with PublicLayout for public pages, AdminShell for admin protected routes

## Key Features
1. **RBAC Authorization**: SUPER_ADMIN/ADMIN/EDITOR roles with granular permissions
2. **Authentication**: Access JWT (HS256, 15 min) + HttpOnly refresh token (48 bytes, SHA256 hash in AdminSession) in `pv_refresh` cookie; double-submit CSRF cookie `pv_csrf`
3. **Download Distribution**: R2, Google Drive, GitHub Releases, Dropbox, Custom URL with validation, deduplication, event recording
4. **Trilingual UI**: Base Uzbek + English/Russian overrides from DB + bundled defaults
5. **Soft Delete**: Projects/applications/blog with /restore and /permanent endpoints
6. **Media Validation**: Extension allowlist + MIME type + magic-byte detection; max 10 MB images, 2 MB text/json; rejects SVG/executables/empty/mismatched
7. **Analytics**: Visitor tracking via `pv_vid` HttpOnly cookie, bot filtering, referrer host only, no raw IPs
8. **SEO**: Dynamic sitemap.xml, robots.txt, route overrides, noIndex toggle
9. **Audit Logging**: All admin actions logged with admin entity included
10. **First-time Setup**: CLI `admin:create` + `SETUP_TOKEN` environment variable

## RBAC Permissions
- `dashboard.view`
- `content.read/write/delete`
- `media.upload/delete`
- `messages.manage`
- `analytics.view`
- `settings.manage`
- `users.manage`
- `audit.view`

## Directory Structure
```
C:\Users\Avazbek\Desktop\Work\
├── package.json (root, ESM, workspaces)
├── shared/ (shared schemas, utils, permissions)
├── database/ (Prisma schema, migrations, seeds)
├── server/ (Express API, routes, services)
├── client/ (React Vite app, components, pages)
├── docs/ (project documentation)
├── .env.example (environment variables)
├── eslint.config.js (root flat config)
├── .prettierrc.json + .prettierignore
└── playwright.config.ts (E2E config, browsers need manual install)
```

## Development Milestones
1. Scaffold workspace, configs, scripts
2. Implement database schema + Prisma migrations + seeding
3. Implement server backend (all routes, services, middleware)
4. Implement client foundation (Vite, TS, Tailwind, i18n, contexts)
5. Implement all public pages
6. Implement all admin pages
7. Fix Tailwind opacity build blocker
8. Add root ESLint + Prettier config + lint across workspaces
9. Add client Vitest/RTL tests
10. Add Playwright E2E config (browsers need manual install)
11. Write documentation files
12. Full verification (typecheck, lint, test, build)
13. Final report delivery

## Environment Variables (.env.example)
Key environment variables documented in `.env.example`:
- `DATABASE_URL` (postgres://postgres:postgres@localhost:55432/portfolio?schema=public)
- `DATABASE_URL_TEST` (postgres://postgres:postgres@localhost:55433/portfolio_test?schema=public)
- `SETUP_TOKEN` (2XSmJRyQMMpwFhWkSdDiz_XNgPWlonCP)
- `JWT_ACCESS_TOKEN_SECRET` (random secret for access JWT)
- `JWT_REFRESH_TOKEN_SECRET` (random secret for refresh JWT)
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`
- `STORAGE_DRIVER` (r2 or local)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` (or disabled)
- `CORS_ORIGIN` (allowlist)
- `RATE_LIMIT_WINDOW_MS` (900000 = 15 min)
- `API_PREFIX` (/api/v1)
```
