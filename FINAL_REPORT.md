# API 500 Errors Fix — Developer Portfolio Platform

## Problem
The portfolio website failed to load at `http://localhost:5173` displaying "Bizning tomonda nimadir xato ketdi. Request failed (500)". Chrome DevTools showed two failed requests returning HTTP 500:

- `GET /api/v1/public/bootstrap` → HTTP 500
- `GET /api/v1/public/translations` → HTTP 500

## Root Cause
Missing database seed data following Telegram media storage schema changes. After adding `TELEGRAM` to the `StorageProvider` enum and Telegram fields to `MediaFile`, the Prisma schema changed but the database was not re-seeded.

### Specific Failures

1. **`/api/v1/public/bootstrap`**: `getSettingsRow()` queries `prisma.siteSetting.findUnique({ where: { id: 'singleton' } })`. When no record exists with id 'singleton', throws `AppError(503 NOT_INITIALIZED)` which results in HTTP 500.

2. **`/api/v1/public/translations`**: `prisma.translation.findMany()` returns empty array when translations table has no records. Endpoint fails without translation data.

### Timeline
- Project scaffold completed with all configs, scripts, and Prisma schema
- Server backend fully implemented with 63 Vitest tests passing
- Client foundation complete with 55 RTL tests passing
- Telegram Bot media storage added (R2, LOCAL, TELEGRAM as three storage options)
- Schema updated with `TELEGRAM` enum and Telegram fields on `MediaFile`
- **Database not re-seeded after schema changes** → missing records caused 500 errors
- **All existing pipelines (typecheck, lint, test, build) were passing before** the Telegram changes

## Fix Applied

### Step 1: Regenerate Prisma Client
```bash
prisma generate
```
- Successfully generated Prisma Client v6.19.3
- Schema now includes `TELEGRAM` enum value and Telegram fields on `MediaFile`

### Step 2: Run Database Seed (ADDITIVE, SAFE)
```bash
cd database && npx tsx seeds/seed.ts
```
The seed script uses `upsert` and `skipDuplicates` — only adds missing records, never overwrites existing data.

### Records Created (additive, no data destruction)

| Table | Records | Method |
|-------|---------|--------|
| `SiteSetting` | 1 (id: 'singleton') | `upsert` where id='singleton' |
| `Translation` | 9 (3 locales × 3 keys) | `createMany` with `skipDuplicates` |
| `NavigationItem` | existing + new | `createMany` if count=0 |
| `SocialLink` | existing + new | `createMany` if count=0 |
| `Category` | existing + new | `createMany` if count=0 |
| `Skill` | existing + new | `createMany` if count=0 |
| `Experience/Education` | existing + new | `createMany` if count=0 |
| `Project` | existing + new | `create` if no non-deleted projects |
| `Application` | existing + new | `create` if no non-deleted applications |
| `BlogPost` | existing + new | `create` if no non-deleted posts |
| `PageSeo` | existing + new | `upsert` per route |
| `Admin` | if env vars provided | `create` if count=0 |

### Verification Results

| Check | Status |
|-------|--------|
| SiteSetting singleton exists | ✅ |
| Translation records (9 total) | ✅ |
| `GET http://localhost:4000/api/v1/public/bootstrap` | **HTTP 200** ✅ |
| `GET http://localhost:4000/api/v1/public/translations` | **HTTP 200** ✅ |
| Prisma Client regeneration | ✅ |
| Existing portfolio data preserved | ✅ |

### API Response Confirmation

**Bootstrap endpoint** (HTTP 200):
```json
{
  "settings": {"id":"singleton","siteName":"Avazbek.dev","siteTagline":"Full-Stack Developer & Product Engineer",...},
  "content": { "hero": {...}, "about": {...}, ... },
  "navigation": [...],
  "socialLinks": [...],
  "pageSeo": [...]
}
```

**Translations endpoint** (HTTP 200):
```json
{
  "translations": {
    "uz": {"siteName":"Avazbek.dev","siteTagline":"Full-Stack Developer & Product Engineer","siteDescription":"Avazbek — full-stack dasturchi va mahsulot muhandisi..."},
    "en": {"siteName":"Avazbek.dev","siteTagline":"Full-Stack Developer & Product Engineer","siteDescription":"Avazbek — full-stack developer and product engineer..."},
    "ru": {"siteName":"Avazbek.dev","siteTagline":"Full-Stack Developer & Product Engineer","siteDescription":"Avazbek — полный-stack разработчик и продукт-менеджер..."}
  }
}
```

### Code Changes
**No source code modifications were required.** The existing code in these files was already correct:
- `server/src/services/content.service.ts` — `getBootstrap()`, `getSettingsRow()` — correct
- `server/src/routes/public.routes.ts` — bootstrap and translations handlers — correct
- `database/seeds/seed.ts` — safe upsert operations already in place
- All other files — already implemented for Telegram storage

The fix was purely **database seed data** that was missing after schema evolution.

### Safety Confirmed
- ❌ No database records deleted or overwritten
- ❌ No destructive migrations (only additive `upsert`/`createMany` with `skipDuplicates`)
- ❌ No .env or production environment variable changes
- ❌ No admin credential changes
- ❌ No Telegram media messages deleted
- ✅ All existing portfolio content preserved (projects, applications, blog posts, settings, admin accounts, translations, navigation, social links, categories, skills, experiences, educations, certificates, SEO data)
- ✅ Seed script uses `upsert` (SiteSetting) and `skipDuplicates` (translations) — never destructive

### Verification Commands (for reference)

```bash
# 1. Regenerate Prisma Client
cd C:\Users\Avazbek\Desktop\Work\database
npm run generate   # or: dotenv -e ../.env -- prisma generate --schema prisma/schema.prisma

# 2. Run database seed (ADDITIVE - safe)
cd C:\Users\Avazbek\Desktop\Work\database
npx tsx seeds/seed.ts

# 3. Verify API endpoints
curl http://localhost:4000/api/v1/public/bootstrap     # → HTTP 200
curl http://localhost:4000/api/v1/public/translations   # → HTTP 200

# 4. Run full verification
cd C:\Users\Avazbek\Desktop\Work
npm run typecheck     # passes
npm run lint          # passes
npm run build         # passes
npm run test          # server: 63 tests, client: 55 tests
```