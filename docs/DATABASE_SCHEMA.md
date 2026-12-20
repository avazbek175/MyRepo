# Database Schema Documentation

## Overview
PostgreSQL 18 database using Prisma ORM. Two databases:
- `portfolio` (development, port 55432)
- `portfolio_test` (test, port 55433, dropped/recreated per test run)

## Prisma Schema (`database/prisma/schema.prisma`)

### Enum: `Locale`
- `UZ` - Uzbek (default)
- `EN` - English
- `RU` - Russian

### Enum: `Platform`
- `ANDROID`
- `IOS`
- `WEB`
- `DESKTOP`
- `UNKNOWN`

### Model: `Admin`
- `id` String @id
- `email` String @unique
- `name` String
- `role` Role @default(SUPER_ADMIN)
- `isActive` Boolean @default(true)
- `lastLoginAt` DateTime?
- `createdAt` DateTime @default(now)
- `sessions` AdminSession []

### Model: `AdminSession`
- `id` String @id @default(uuid())
- `userAgent` String
- `createdAt` DateTime @default(now)
- `lastUsedAt` DateTime @default(now)
- `expiresAt` DateTime
- `isCurrent` Boolean @default(false)
- `admin` Admin @relation(fields: [adminId], references: [id])

### Model: `Content`
- `key` String @unique
- `deletedAt` DateTime?
- `uz` LocalizedString
- `en` LocalizedString
- `ru` LocalizedString

### Model: `LocalizedString`
- `uz` String (Uzbek base text)
- `en` String (English translation)
- `ru` String (Russian translation)

### Model: `SEO`
- `id` String @id @default(uuid())
- `title` String
- `description` String?
- `keywords` String?
- `robots` String default "index, follow"
- `createdAt` DateTime @default(now)
- `updatedAt` DateTime @updatedAt

### Model: `Navigation`
- `id` String @id @default(uuid())
- `label` String
- `labelEn` String
- `labelRu` String
- `url` String
- `sortOrder` Int @default(0)
- `isActive` Boolean @default(true)
- `kind` NavigationKind enum (HEADER | FOOTER)
- `openInNewTab` Boolean @default(false)

### Model: `SocialLink`
- `id` String @id @default(uuid())
- `kind` SocialIconKind enum
- `label` String
- `labelEn` String
- `labelRu` String
- `url` String
- `isActive` Boolean @default(true)
- `sortOrder` Int @default(0)

### Model: `Setting`
- `key` String @unique
- `value` String?
- `uz` String?
- `en` String?
- `ru` String?

### Model: `Translation`
- `id` String @id @default(uuid())
- `locale` Locale
- `key` String
- `value` String
- `createdAt` DateTime @default(now)
- `updatedAt` DateTime @updatedAt

### Model: `Project`
- `id` String @id @default(uuid())
- `title` LocalizedString
- `shortDescription` LocalizedString
- `description` LocalizedString
- `coverImage` String?
- `sortOrder` Int @default(0)
- `isActive` Boolean @default(true)
- `deletedAt` DateTime?
- `category` Category?

### Model: `Application`
- `id` String @id @default(uuid())
- `title` LocalizedString
- `shortDescription` LocalizedString
- `description` LocalizedString
- `slug` String @unique
- `sortOrder` Int @default(0)
- `isActive` Boolean @default(true)
- `deletedAt` DateTime?
- `category` Category?

### Model: `Category`
- `id` String @id @default(uuid())
- `kind` CategoryKind enum (PROJECT | APPLICATION | BLOG) @unique
- `name` LocalizedString
- `projects` Project[] (relationship, may be empty if kind != PROJECT)
- `applications` Application[] (relationship, may be empty if kind != APPLICATION)
- `blogPosts` BlogPost[] (relationship, may be empty if kind != BLOG)
- `deletedAt` DateTime?

### Model: `BlogPost`
- `id` String @id @default(uuid())
- `title` LocalizedString
- `slug` String @unique
- `excerpt` LocalizedString
- `content` Json (blocks of localized content)
- `status` Status enum (DRAFT | PUBLISHED | TRASH)
- `publishDate` DateTime?
- `author` String?
- `createdAt` DateTime @default(now)
- `updatedAt` DateTime @updatedAt
- `category` Category? (@relation(name: "blogPostsCategories"))

### Model: `Certificate`
- `id` String @id @default(uuid())
- `title` LocalizedString
- `issueDate` DateTime?
- `image` String?
- `sortOrder` Int @default(0)
- `isActive` Boolean @default(true)
- `deletedAt` DateTime?

### Model: `Experience`
- `id` String @id @default(uuid())
- `company` LocalizedString
- `position` LocalizedString
- `startDate` DateTime
- `endDate` DateTime?
- `current` Boolean @default(false)
- `description` LocalizedString?
- `sortOrder` Int @default(0)
- `isActive` Boolean @default(true)

### Model: `Education`
- `id` String @id @default(uuid())
- `institution` LocalizedString
`degree` LocalizedString?
- `fieldOfStudy` LocalizedString?
- `startDate` DateTime
- `endDate` DateTime?
- `current` Boolean @default(false)
- `description` LocalizedString?
- `sortOrder` Int @default(0)
- `isActive` Boolean @default(true)

### Model: `Message`
- `id` String @id @default(uuid())
- `name` String
- `email` String
- `subject` String
- `message` String
- `website` String (honeypot, must be empty)
- `elapsedMs` Int (ms spent on page)
- `createdAt` DateTime @default(now)
- `isRead` Boolean @default(false)

### Model: `DownloadEvent`
- `id` String @id @default(uuid())
- `sourceId` String (index)
- `userId` String? (null for anonymous)
- `ipHash` String (hashed IP, no raw IPs stored)
- `timestamp` DateTime @default(now)
- `isAdminPreview` Boolean @default(false)
- `source` String (provider name)

### Model: `DownloadSource`
- `id` String @id @default(uuid())
- `applicationId` Application? (@relation(name: "applicationSources", fields: [applicationId], references: [id]))
- `versionId` ApplicationVersion? (@relation(name: "versionSources", fields: [versionId], references: [id]))
- `label` String
- `provider` DownloadProvider enum
- `url` String (platform-specific URL)
- `platform` Platform
- `versionId` String? (denormalized)
- `isActive` Boolean @default(true)
- `isPrimary` Boolean @default(false)
- `fileSizeBytes` Int?
- `sortOrder` Int @default(0)

### Model: `ApplicationVersion`
- `id` String @id @default(uuid())
- `applicationId` Application @relation(fields: [applicationId], references: [id])
- `version` String
- `releaseDate` DateTime?
- `isLatest` Boolean @default(false)
- `createdAt` DateTime @default(now)
- `downloadSources` DownloadSource[]

### Enum: `Status`
- `DRAFT`
- `PUBLISHED`
- `TRASH`

### Enum: `CategoryKind`
- `PROJECT`
- `APPLICATION`
- `BLOG`

### Enum: `SocialIconKind`
- `GITHUB`
- `LINKEDIN`
- `TELEGRAM`
- `MAIL`
- `PHONE`

### Enum: `DownloadProvider`
- `R2`
- `GOOGLE_DRIVE`
- `GITHUB_RELEASES`
- `DROPBOX`
- `CUSTOM_URL`

## Migration History
- `20261218091757_init` - Initial schema with all models above
- Additional migrations added as features are implemented

## Soft Delete Behavior
- `Project`, `Application`, `BlogPost`, `Category`, `Certificate` use `deletedAt` for soft delete
- `/restore` endpoint removes `deletedAt`
- `/permanent` endpoint hard deletes the record
- Tests use schema dropped/recreation per run

## Test Database Isolation
- Test port: 55433
- Test DB: `portfolio_test`
- Schema dropped and recreated per test run
- Migrations + seed executed at global setup
- Seed data has `published: true` for projects/applications/posts
- Application/versions have NO download sources initially (E2E adds CUSTOM_URL sources)
