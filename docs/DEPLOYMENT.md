# Deployment Documentation

## Overview
Production deployment of the Developer Portfolio Platform with PostgreSQL, Cloudflare R2 (optional), and Node/Express backend.

## Prerequisites

### Environment Variables (.env)
Copy `.env.example` and fill in all values. Critical variables:

```
# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:55432/portfolio?schema=public
DATABASE_URL_TEST=postgresql://postgres:postgres@localhost:55433/portfolio_test?schema=public

# Authentication
JWT_ACCESS_TOKEN_SECRET=your-256-bit-secret-key
JWT_REFRESH_TOKEN_SECRET=your-256-bit-secret-key
SETUP_TOKEN=2XSmJRyQMMpwFhWkSdDiz_XNgPWlonCP

# R2 Storage (set STORAGE_DRIVER=r2 when using)
R2_ACCOUNT_ID=your-r2-account-id
R2_ACCESS_KEY_ID=your-r2-access-key
R2_SECRET_ACCESS_KEY=your-r2-secret-key
R2_BUCKET_NAME=your-bucket-name
R2_PUBLIC_URL=https://your-bucket.r2.cloudflarestorage.com

# CORS
CORS_ORIGIN=http://localhost:5173,https://your-domain.com

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100

# API Prefix
API_PREFIX=/api/v1

# Optional: SMTP for email (set to disable)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
SMTP_FROM=hello@avazbek.dev

# Optional features
STORAGE_DRIVER=local  # or "r2"
ENABLE_ANALYTICS=true
```

### Database Setup
1. Install PostgreSQL 18 or use embedded-postgres for development
2. Create databases: `portfolio` (dev) and `portfolio_test` (test)
3. Run migrations: `npx prisma migrate deploy`
4. Run seed: `npx prisma db seed`
5. Create first admin during setup (`SETUP_TOKEN` required)

### Server Deployment
1. Build the server: `npm run build -w server` (tsup bundles to dist/)
2. Start production server: `npm run start -w server` (or `node --import tsx dist/index.js`)
3. Server runs on port 4000 (configurable via `PORT` env var)
4. Health endpoint: `GET /api/v1/health`
5. Vite proxy configures `/api` → server port 4000

### Client Deployment
1. Build the client: `npm run build -w client` (Vite produces dist/)
2. Serve static files from `client/dist/`
3. Vite dev server: `npm run dev -w client` (port 5173)
4. Vite proxies `/api` to server

### Cloudflare R2 Setup (Optional)
1. Create R2 bucket in Cloudflare dashboard
2. Set R2 env vars: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`
3. Set `R2_PUBLIC_URL` for public URL redirects
4. Set `STORAGE_DRIVER=r2`
5. Install `@aws-sdk/client-s3` and `s3-request-presigner`

### First-Time Setup
1. Set `SETUP_TOKEN` in `.env`
2. Run `npm run setup -w server` (or hit `/admin/setup` in browser)
3. Follow the on-screen setup flow
4. Create the owner account with name, email, password, and setup token

### Backup Strategy
#### Database Backups
- Use `pg_dump` for PostgreSQL: `pg_dump -U postgres -d portfolio > backup.sql`
- Store backups in versioned storage (S3, R2, or local disk)
- Retain based on retention policy (e.g., 30 days)

#### File Backups (R2 or Local)
- R2: Enable lifecycle rules for cost management
- Local: Backup `server/storage/uploads` directory regularly
- Prisma migrations: Keep migration history in version control

### Restore Procedure
1. Restore database from backup: `pg_dump backup.sql | psql -U postgres -d portfolio`
2. Verify data integrity
3. Restart server to pick up changes
4. For R2: Ensure bucket policies allow restore access

### Health Checks
- `GET /api/v1/health` → `{ ok: true }`
- `GET /sitemap.xml` → valid sitemap
- `GET /robots.txt` → valid robots directives

### Monitoring
- Error rates via API error tracking
- Response times per endpoint
- Database connection pool usage
- R2 storage usage and egress
- Failed login attempts (rate limiting)

### Scaling Considerations
- Connection pooling for PostgreSQL (pgbouncer recommended)
- R2 is inherently scalable for storage
- Consider CDN for static assets (client/dist/)
- Rate limiting prevents abuse
- Audit logs stored in database (consider log rotation)

## Development Workflow

### Local Development
```powershell
# 1. Start dev DB (background)
npm run dev:db

# 2. Start server (background)
npm run dev:server

# 3. Start client (background)
npm run dev:client

# All three run concurrently with hot reload
npm run dev
```

### Database Migrations
```powershell
# Generate new migration
npx prisma migrate make <name>

# Apply migration to dev DB
npx prisma migrate deploy

# Reset test DB (for testing only!)
npx prisma migrate reset --preview-output | prisma migrate resolve --rolled-back

# Seed test data
npx prisma db seed
```

### Backup & Restore Scripts
- `scripts/dev-db.mjs` - Start/stop embedded PostgreSQL
- `scripts/setup.mjs` - First-time admin setup
- `scripts/backup-db.mjs` - Create database backup
- `scripts/restore-db.mjs` - Restore database from backup

### Deploy Scripts
- `npm run build` - Build both server and client
- `npm run start` - Start server only
- `npm run test` - Run unit/server tests
- `npm run test:e2e` - Run Playwright E2E (browsers need install)
```
