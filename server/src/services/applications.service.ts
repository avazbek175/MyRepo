import type {
  Application,
  ApplicationDownloadSource,
  ApplicationVersion,
  Category,
  DownloadProvider,
  Platform,
  Prisma,
} from '@prisma/client';
import type { z } from 'zod';
import type {
  adminListQuerySchema,
  applicationSchema,
  applicationUpdateSchema,
  applicationVersionSchema,
  downloadSourceSchema,
} from '@portfolio/shared';
import { prisma } from '../config/prisma.js';
import { conflict, notFound, unprocessable } from '../utils/errors.js';
import { cleanSearch, compact, paginationMeta, parsePagination, toDate } from '../utils/http.js';
import { dailyVisitorHash, hashIp } from '../utils/crypto.js';
import { checkDownloadSource, resolveDownloadSource } from './download.service.js';

export type ApplicationCreateInput = z.infer<typeof applicationSchema>;
export type ApplicationUpdateInput = z.infer<typeof applicationUpdateSchema>;
export type VersionInput = z.infer<typeof applicationVersionSchema>;
export type VersionUpdateInput = Partial<VersionInput>;
export type DownloadSourceInput = z.infer<typeof downloadSourceSchema>;
type AdminListQuery = z.infer<typeof adminListQuerySchema>;

type AppWithRelations = Application & {
  category: Category | null;
  versions: ApplicationVersion[];
  downloadSources: ApplicationDownloadSource[];
};

const adminInclude = {
  category: true,
  versions: { orderBy: [{ isLatest: 'desc' }, { releaseDate: 'desc' }] },
  downloadSources: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
} satisfies Prisma.ApplicationInclude;

const publicInclude = {
  category: true,
  versions: { orderBy: [{ isLatest: 'desc' }, { releaseDate: 'desc' }] },
  downloadSources: {
    where: { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  },
} satisfies Prisma.ApplicationInclude;

/* ----------------------------- DTOs ----------------------------- */

/**
 * Prisma BigInt file sizes -> JSON-safe numbers. The 100 GiB metadata limit is
 * far below Number.MAX_SAFE_INTEGER, so the conversion is exact.
 */
export function fileSizeToNumber(value: bigint | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  return typeof value === 'bigint' ? Number(value) : value;
}

function toAdminVersion<T extends ApplicationVersion & { _count?: { downloadSources: number } }>(version: T) {
  return { ...version, fileSizeBytes: fileSizeToNumber(version.fileSizeBytes) };
}

function toAdminSource<T extends ApplicationDownloadSource & { version?: { id: string; version: string } | null }>(source: T) {
  return { ...source, fileSizeBytes: fileSizeToNumber(source.fileSizeBytes) };
}

export function toAdminApplication(app: AppWithRelations) {
  return {
    ...app,
    fileSizeBytes: fileSizeToNumber(app.fileSizeBytes),
    screenshots: app.screenshots ?? [],
    platforms: app.platforms ?? [],
    versions: app.versions.map(toAdminVersion),
    downloadSources: app.downloadSources.map(toAdminSource),
  };
}

/** Public DTO deliberately omits storage keys / raw provider URLs. */
export function toPublicApplication(app: AppWithRelations) {
  return {
    id: app.id,
    slug: app.slug,
    name: app.name,
    nameEn: app.nameEn,
    nameRu: app.nameRu,
    shortDescription: app.shortDescription,
    shortDescriptionEn: app.shortDescriptionEn,
    shortDescriptionRu: app.shortDescriptionRu,
    description: app.description,
    descriptionEn: app.descriptionEn,
    descriptionRu: app.descriptionRu,
    logoUrl: app.logoUrl,
    promoImageUrl: app.promoImageUrl,
    screenshots: app.screenshots ?? [],
    installationVideoUrl: app.installationVideoUrl,
    category: app.category ? { id: app.category.id, slug: app.category.slug, name: app.category.name, nameEn: app.category.nameEn, nameRu: app.category.nameRu } : null,
    platforms: app.platforms ?? [],
    latestVersion: app.latestVersion,
    fileSizeBytes: fileSizeToNumber(app.fileSizeBytes),
    releaseDate: app.releaseDate,
    changelog: app.changelog,
    systemRequirements: app.systemRequirements,
    developerName: app.developerName,
    developerUrl: app.developerUrl,
    githubUrl: app.githubUrl,
    demoUrl: app.demoUrl,
    featured: app.featured,
    publishedAt: app.publishedAt,
    downloadsCount: app.downloadsCount,
    views: app.views,
    versions: app.versions.map((v) => ({
      id: v.id,
      version: v.version,
      releaseNotes: v.releaseNotes,
      releaseDate: v.releaseDate,
      fileSizeBytes: fileSizeToNumber(v.fileSizeBytes),
      isLatest: v.isLatest,
    })),
    downloadSources: app.downloadSources.map((s) => ({
      id: s.id,
      label: s.label,
      provider: s.provider,
      platform: s.platform,
      versionId: s.versionId,
      isPrimary: s.isPrimary,
      fileSizeBytes: fileSizeToNumber(s.fileSizeBytes),
      sortOrder: s.sortOrder,
    })),
  };
}

/* --------------------------- admin list --------------------------- */

function buildAdminWhere(query: AdminListQuery): Prisma.ApplicationWhereInput {
  const search = cleanSearch(query.search);
  const where: Prisma.ApplicationWhereInput = {};
  const status = query.status ?? 'all';
  if (status === 'trashed') {
    where.deletedAt = { not: null };
  } else {
    where.deletedAt = null;
    if (status === 'published') where.published = true;
    if (status === 'draft') where.published = false;
    if (status === 'featured') where.featured = true;
  }
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { slug: { contains: search, mode: 'insensitive' } },
      { shortDescription: { contains: search, mode: 'insensitive' } },
    ];
  }
  return where;
}

function adminOrderBy(query: AdminListQuery): Prisma.ApplicationOrderByWithRelationInput[] {
  const dir = query.order === 'asc' ? 'asc' : query.order === 'desc' ? 'desc' : undefined;
  switch (query.sort) {
    case 'name':
      return [{ name: dir ?? 'asc' }];
    case 'createdAt':
      return [{ createdAt: dir ?? 'desc' }];
    case 'downloads':
      return [{ downloadsCount: dir ?? 'desc' }];
    case 'views':
      return [{ views: dir ?? 'desc' }];
    default:
      return [{ sortOrder: 'asc' }, { createdAt: dir ?? 'desc' }];
  }
}

export async function adminListApplications(query: AdminListQuery) {
  const { page, limit, skip, take } = parsePagination(query, 20, 100);
  const where = buildAdminWhere(query);
  const [items, total] = await Promise.all([
    prisma.application.findMany({ where, include: adminInclude, orderBy: adminOrderBy(query), skip, take }),
    prisma.application.count({ where }),
  ]);
  return { items: items.map(toAdminApplication), pagination: paginationMeta(total, page, limit) };
}

export async function adminGetApplication(id: string) {
  const app = await prisma.application.findUnique({ where: { id }, include: adminInclude });
  if (!app) throw notFound('Application not found');
  return toAdminApplication(app);
}

async function assertCategory(categoryId: string | null | undefined) {
  if (!categoryId) return;
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category || category.kind !== 'APPLICATION') throw conflict('The selected category is not an application category');
}

export async function adminCreateApplication(input: ApplicationCreateInput) {
  await assertCategory(input.categoryId);
  const { screenshots, releaseDate, publishedAt, ...rest } = input;
  const release = toDate(releaseDate) ?? null;
  const created = await prisma.application.create({
    data: {
      ...rest,
      screenshots,
      releaseDate: release,
      publishedAt: publishedAt ? new Date(publishedAt) : input.published ? new Date() : null,
      versions: {
        create: {
          version: input.latestVersion,
          releaseDate: release,
          fileSizeBytes: input.fileSizeBytes,
          isLatest: true,
        },
      },
    },
    include: adminInclude,
  });
  return toAdminApplication(created);
}

export async function adminUpdateApplication(id: string, input: ApplicationUpdateInput) {
  const existing = await prisma.application.findUnique({ where: { id } });
  if (!existing) throw notFound('Application not found');
  if (input.categoryId !== undefined) await assertCategory(input.categoryId);

  const { releaseDate, publishedAt, ...rest } = input;
  const data: Prisma.ApplicationUncheckedUpdateInput = compact({ ...rest });
  if (releaseDate !== undefined) data.releaseDate = toDate(releaseDate);
  if (publishedAt !== undefined) data.publishedAt = toDate(publishedAt);
  if (input.published === true && existing.publishedAt === null && publishedAt === undefined) {
    data.publishedAt = new Date();
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.application.update({ where: { id }, data });
    if (input.latestVersion && input.latestVersion !== existing.latestVersion) {
      const latest = await tx.applicationVersion.findFirst({ where: { applicationId: id, isLatest: true } });
      const conflictVersion = await tx.applicationVersion.findFirst({
        where: { applicationId: id, version: input.latestVersion, id: { not: latest?.id ?? '00000000-0000-0000-0000-000000000000' } },
      });
      if (conflictVersion) throw conflict('A version with this number already exists for this application');
      if (latest) {
        await tx.applicationVersion.update({
          where: { id: latest.id },
          data: {
            version: input.latestVersion,
            ...(releaseDate !== undefined ? { releaseDate: toDate(releaseDate) } : {}),
            ...(input.fileSizeBytes !== undefined ? { fileSizeBytes: input.fileSizeBytes } : {}),
          },
        });
      } else {
        await tx.applicationVersion.create({
          data: {
            applicationId: id,
            version: input.latestVersion,
            releaseDate: releaseDate !== undefined ? toDate(releaseDate) : null,
            fileSizeBytes: input.fileSizeBytes ?? null,
            isLatest: true,
          },
        });
      }
    } else if (releaseDate !== undefined || input.fileSizeBytes !== undefined) {
      await tx.applicationVersion.updateMany({
        where: { applicationId: id, isLatest: true },
        data: {
          ...(releaseDate !== undefined ? { releaseDate: toDate(releaseDate) } : {}),
          ...(input.fileSizeBytes !== undefined ? { fileSizeBytes: input.fileSizeBytes } : {}),
        },
      });
    }
    return tx.application.findUniqueOrThrow({ where: { id }, include: adminInclude });
  });
  return toAdminApplication(updated);
}

export async function adminSoftDeleteApplication(id: string) {
  const existing = await prisma.application.findUnique({ where: { id } });
  if (!existing) throw notFound('Application not found');
  await prisma.application.update({ where: { id }, data: { deletedAt: new Date(), published: false } });
}

export async function adminRestoreApplication(id: string) {
  const existing = await prisma.application.findUnique({ where: { id } });
  if (!existing) throw notFound('Application not found');
  const restored = await prisma.application.update({ where: { id }, data: { deletedAt: null }, include: adminInclude });
  return toAdminApplication(restored);
}

/* ----------------------------- versions ----------------------------- */

async function ensureApplication(appId: string) {
  const app = await prisma.application.findUnique({ where: { id: appId }, select: { id: true, latestVersion: true } });
  if (!app) throw notFound('Application not found');
  return app;
}

export async function listVersions(appId: string) {
  await ensureApplication(appId);
  const items = await prisma.applicationVersion.findMany({
    where: { applicationId: appId },
    orderBy: [{ isLatest: 'desc' }, { releaseDate: 'desc' }, { createdAt: 'desc' }],
    include: { _count: { select: { downloadSources: true } } },
  });
  return items.map(toAdminVersion);
}

export async function createVersion(appId: string, input: VersionInput) {
  await ensureApplication(appId);
  const existingCount = await prisma.applicationVersion.count({ where: { applicationId: appId } });
  const duplicate = await prisma.applicationVersion.findUnique({
    where: { applicationId_version: { applicationId: appId, version: input.version } },
  });
  if (duplicate) throw conflict('This version number already exists for this application');
  const makeLatest = input.isLatest || existingCount === 0;
  const releaseDate = toDate(input.releaseDate) ?? null;

  return prisma.$transaction(async (tx) => {
    if (makeLatest) {
      await tx.applicationVersion.updateMany({ where: { applicationId: appId }, data: { isLatest: false } });
    }
    const version = await tx.applicationVersion.create({
      data: {
        applicationId: appId,
        version: input.version,
        releaseNotes: input.releaseNotes ?? null,
        releaseDate,
        fileSizeBytes: input.fileSizeBytes ?? null,
        isLatest: makeLatest,
      },
    });
    if (makeLatest) {
      await tx.application.update({
        where: { id: appId },
        data: {
          latestVersion: version.version,
          ...(version.releaseDate ? { releaseDate: version.releaseDate } : {}),
          ...(version.fileSizeBytes !== null ? { fileSizeBytes: version.fileSizeBytes } : {}),
        },
      });
    }
    return toAdminVersion(version);
  });
}

export async function updateVersion(appId: string, versionId: string, input: VersionUpdateInput) {
  const existing = await prisma.applicationVersion.findFirst({ where: { id: versionId, applicationId: appId } });
  if (!existing) throw notFound('Version not found');
  if (input.version && input.version !== existing.version) {
    const duplicate = await prisma.applicationVersion.findFirst({
      where: { applicationId: appId, version: input.version, id: { not: versionId } },
    });
    if (duplicate) throw conflict('This version number already exists for this application');
  }

  const releaseDate = input.releaseDate !== undefined ? toDate(input.releaseDate) : undefined;
  const makeLatest = input.isLatest === true;

  return prisma.$transaction(async (tx) => {
    if (makeLatest) {
      await tx.applicationVersion.updateMany({ where: { applicationId: appId, id: { not: versionId } }, data: { isLatest: false } });
    }
    const updated = await tx.applicationVersion.update({
      where: { id: versionId },
      data: compact({
        version: input.version,
        releaseNotes: input.releaseNotes,
        fileSizeBytes: input.fileSizeBytes,
        ...(releaseDate !== undefined ? { releaseDate } : {}),
        ...(input.isLatest !== undefined ? { isLatest: input.isLatest } : {}),
      }),
    });
    if (updated.isLatest) {
      await tx.application.update({
        where: { id: appId },
        data: {
          latestVersion: updated.version,
          ...(updated.releaseDate ? { releaseDate: updated.releaseDate } : {}),
          ...(updated.fileSizeBytes !== null ? { fileSizeBytes: updated.fileSizeBytes } : {}),
        },
      });
    }
    return toAdminVersion(updated);
  });
}

export async function deleteVersion(appId: string, versionId: string) {
  const existing = await prisma.applicationVersion.findFirst({ where: { id: versionId, applicationId: appId } });
  if (!existing) throw notFound('Version not found');

  await prisma.$transaction(async (tx) => {
    await tx.applicationVersion.delete({ where: { id: versionId } });
    if (existing.isLatest) {
      const next = await tx.applicationVersion.findFirst({
        where: { applicationId: appId },
        orderBy: [{ releaseDate: 'desc' }, { createdAt: 'desc' }],
      });
      if (next) {
        await tx.applicationVersion.update({ where: { id: next.id }, data: { isLatest: true } });
        await tx.application.update({
          where: { id: appId },
          data: {
            latestVersion: next.version,
            ...(next.releaseDate ? { releaseDate: next.releaseDate } : {}),
            ...(next.fileSizeBytes !== null ? { fileSizeBytes: next.fileSizeBytes } : {}),
          },
        });
      }
    }
  });
}

/* -------------------------- download sources -------------------------- */

export async function listSources(appId: string) {
  await ensureApplication(appId);
  const items = await prisma.applicationDownloadSource.findMany({
    where: { applicationId: appId },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: { version: { select: { id: true, version: true } } },
  });
  return items.map(toAdminSource);
}

async function assertVersionBelongsToApp(appId: string, versionId: string | null | undefined) {
  if (!versionId) return;
  const version = await prisma.applicationVersion.findFirst({ where: { id: versionId, applicationId: appId } });
  if (!version) throw conflict('The selected version does not belong to this application');
}

export async function createSource(appId: string, input: DownloadSourceInput) {
  await ensureApplication(appId);
  await assertVersionBelongsToApp(appId, input.versionId);

  return prisma.$transaction(async (tx) => {
    if (input.isPrimary) {
      await tx.applicationDownloadSource.updateMany({
        where: { applicationId: appId, platform: input.platform, isPrimary: true },
        data: { isPrimary: false },
      });
    }
    return tx.applicationDownloadSource.create({
      data: {
        applicationId: appId,
        label: input.label,
        provider: input.provider,
        url: input.url,
        platform: input.platform,
        versionId: input.versionId,
        isActive: input.isActive,
        isPrimary: input.isPrimary,
        fileSizeBytes: input.fileSizeBytes,
        sortOrder: input.sortOrder,
      },
      include: { version: { select: { id: true, version: true } } },
    }).then(toAdminSource);
  });
}

export async function updateSource(appId: string, sourceId: string, input: DownloadSourceInput) {
  const existing = await prisma.applicationDownloadSource.findFirst({ where: { id: sourceId, applicationId: appId } });
  if (!existing) throw notFound('Download source not found');
  await assertVersionBelongsToApp(appId, input.versionId);

  return prisma.$transaction(async (tx) => {
    if (input.isPrimary) {
      await tx.applicationDownloadSource.updateMany({
        where: { applicationId: appId, platform: input.platform, isPrimary: true, id: { not: sourceId } },
        data: { isPrimary: false },
      });
    }
    return tx.applicationDownloadSource.update({
      where: { id: sourceId },
      data: {
        label: input.label,
        provider: input.provider,
        url: input.url,
        platform: input.platform,
        versionId: input.versionId,
        isActive: input.isActive,
        isPrimary: input.isPrimary,
        fileSizeBytes: input.fileSizeBytes,
        sortOrder: input.sortOrder,
        // Health status no longer applies after the target changes.
        ...(existing.provider !== input.provider || existing.url !== input.url
          ? { lastCheckedAt: null, lastCheckStatus: null, lastCheckMessage: null }
          : {}),
      },
      include: { version: { select: { id: true, version: true } } },
    }).then(toAdminSource);
  });
}

export async function deleteSource(appId: string, sourceId: string) {
  const existing = await prisma.applicationDownloadSource.findFirst({ where: { id: sourceId, applicationId: appId } });
  if (!existing) throw notFound('Download source not found');
  await prisma.applicationDownloadSource.delete({ where: { id: sourceId } });
}

export async function reorderSources(appId: string, items: { id: string; sortOrder: number }[]) {
  await ensureApplication(appId);
  await prisma.$transaction(
    items.map((item) =>
      prisma.applicationDownloadSource.updateMany({
        where: { id: item.id, applicationId: appId },
        data: { sortOrder: item.sortOrder },
      }),
    ),
  );
}

export async function checkSource(appId: string, sourceId: string) {
  const source = await prisma.applicationDownloadSource.findFirst({ where: { id: sourceId, applicationId: appId } });
  if (!source) throw notFound('Download source not found');
  const result = await checkDownloadSource({ provider: source.provider, url: source.url });
  const checkedAt = new Date();
  const updated = await prisma.applicationDownloadSource.update({
    where: { id: sourceId },
    data: {
      lastCheckedAt: checkedAt,
      lastCheckStatus: result.status,
      lastCheckMessage: result.message,
    },
  });
  return { ...result, checkedAt, source: toAdminSource(updated) };
}

/* ----------------------------- public ----------------------------- */

export interface PublicApplicationQuery {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  platform?: Platform;
  featured?: boolean;
  sort?: string;
}

function publicWhere(query: PublicApplicationQuery): Prisma.ApplicationWhereInput {
  const search = cleanSearch(query.search);
  return {
    published: true,
    deletedAt: null,
    ...(query.featured !== undefined ? { featured: query.featured } : {}),
    ...(query.category ? { category: { slug: query.category, kind: 'APPLICATION' } } : {}),
    ...(query.platform ? { platforms: { has: query.platform } } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { shortDescription: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
}

function publicOrderBy(sort: string | undefined): Prisma.ApplicationOrderByWithRelationInput[] {
  switch (sort) {
    case 'newest':
      return [{ publishedAt: 'desc' }];
    case 'popular':
      return [{ views: 'desc' }, { downloadsCount: 'desc' }];
    case 'downloads':
      return [{ downloadsCount: 'desc' }, { publishedAt: 'desc' }];
    case 'name':
      return [{ name: 'asc' }];
    default:
      return [{ sortOrder: 'asc' }, { publishedAt: 'desc' }];
  }
}

export async function publicListApplications(query: PublicApplicationQuery) {
  const { page, limit, skip, take } = parsePagination(query, 12, 48);
  const where = publicWhere(query);
  const [items, total] = await Promise.all([
    prisma.application.findMany({ where, include: publicInclude, orderBy: publicOrderBy(query.sort), skip, take }),
    prisma.application.count({ where }),
  ]);
  return {
    items: items.map(toPublicApplication),
    pagination: paginationMeta(total, page, limit),
  };
}

export async function publicGetApplication(slug: string) {
  const app = await prisma.application.findFirst({
    where: { slug, published: true, deletedAt: null },
    include: publicInclude,
  });
  if (!app) throw notFound('Application not found');

  await prisma.application.update({ where: { id: app.id }, data: { views: { increment: 1 } } }).catch(() => undefined);

  const related = await prisma.application.findMany({
    where: {
      published: true,
      deletedAt: null,
      id: { not: app.id },
      ...(app.categoryId ? { categoryId: app.categoryId } : {}),
    },
    include: publicInclude,
    orderBy: [{ featured: 'desc' }, { publishedAt: 'desc' }],
    take: 3,
  });

  return {
    ...toPublicApplication(app),
    views: app.views + 1,
    related: related.map(toPublicApplication),
  };
}

export interface DownloadRequestMeta {
  preview: boolean;
  visitorId?: string;
  ip?: string;
  referrer?: string;
  userAgent?: string;
}

/**
 * Validates a public download request, resolves the provider URL and records
 * an analytics event. Admin previews are logged but never increment the
 * public download counter. Repeated clicks within 10 seconds are de-duplicated.
 */
export async function resolvePublicDownload(slug: string, sourceId: string, meta: DownloadRequestMeta) {
  const app = await prisma.application.findFirst({
    where: { slug, published: true, deletedAt: null },
    select: { id: true, slug: true },
  });
  if (!app) throw notFound('Application not found');

  const source = await prisma.applicationDownloadSource.findFirst({
    where: { id: sourceId, applicationId: app.id, isActive: true },
  });
  if (!source) throw notFound('This download source is not available');

  const resolved = await resolveDownloadSource({
    provider: source.provider as DownloadProvider,
    url: source.url,
    label: source.label,
  });

  const ipHash = hashIp(meta.ip);
  const visitorHash = meta.visitorId ? dailyVisitorHash(meta.visitorId) : null;

  let recorded = false;
  let duplicate = false;

  if (!meta.preview) {
    const since = new Date(Date.now() - 10_000);
    const recent = await prisma.downloadEvent.findFirst({
      where: {
        applicationId: app.id,
        sourceId: source.id,
        isAdminPreview: false,
        createdAt: { gte: since },
        OR: [...(visitorHash ? [{ visitorHash }] : []), ...(ipHash ? [{ ipHash }] : [])],
        ...(visitorHash || ipHash ? {} : { visitorHash: null, ipHash: null }),
      },
      select: { id: true },
    });
    if (recent) {
      duplicate = true;
    } else {
      await prisma.$transaction([
        prisma.downloadEvent.create({
          data: {
            applicationId: app.id,
            sourceId: source.id,
            versionId: source.versionId,
            provider: source.provider,
            platform: source.platform,
            isAdminPreview: false,
            visitorHash,
            ipHash,
            referrer: meta.referrer?.slice(0, 500) ?? null,
            userAgent: meta.userAgent?.slice(0, 400) ?? null,
            deviceType: deviceCategory(meta.userAgent),
          },
        }),
        prisma.application.update({ where: { id: app.id }, data: { downloadsCount: { increment: 1 } } }),
      ]);
      recorded = true;
    }
  } else {
    await prisma.downloadEvent.create({
      data: {
        applicationId: app.id,
        sourceId: source.id,
        versionId: source.versionId,
        provider: source.provider,
        platform: source.platform,
        isAdminPreview: true,
        ipHash,
        userAgent: meta.userAgent?.slice(0, 400) ?? null,
        deviceType: deviceCategory(meta.userAgent),
      },
    });
  }

  return {
    url: resolved.url,
    provider: resolved.provider,
    filename: resolved.filename ?? null,
    recorded,
    duplicate,
    preview: meta.preview,
  };
}

export function deviceCategory(userAgent: string | undefined): string {
  const ua = (userAgent ?? '').toLowerCase();
  if (!ua) return 'unknown';
  if (/bot|crawler|spider|slurp|bingpreview|facebookexternalhit/.test(ua)) return 'bot';
  if (/ipad|tablet/.test(ua)) return 'tablet';
  if (/mobi|android|iphone/.test(ua)) return 'mobile';
  return 'desktop';
}

export { unprocessable };
