import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { deviceCategory } from './applications.service.js';

export function detectBrowser(userAgent: string | undefined): string {
  const ua = (userAgent ?? '').toLowerCase();
  if (/edg\//.test(ua)) return 'Edge';
  if (/opr\//.test(ua) || /opera/.test(ua)) return 'Opera';
  if (/firefox\//.test(ua) || /fxios/.test(ua)) return 'Firefox';
  if (/chrome\//.test(ua) || /crios/.test(ua)) return 'Chrome';
  if (/safari\//.test(ua)) return 'Safari';
  return 'Other';
}

export function detectOs(userAgent: string | undefined): string {
  const ua = (userAgent ?? '').toLowerCase();
  if (/android/.test(ua)) return 'Android';
  if (/iphone|ipad|ipod/.test(ua)) return 'iOS';
  if (/windows/.test(ua)) return 'Windows';
  if (/mac os x|macintosh/.test(ua)) return 'macOS';
  if (/linux/.test(ua)) return 'Linux';
  return 'Other';
}

function normalizePath(rawPath: unknown): string | null {
  if (typeof rawPath !== 'string') return null;
  let value = rawPath.trim();
  if (!value.startsWith('/')) value = `/${value}`;
  // strip query/hash and cap length
  value = value.split(/[?#]/)[0] ?? '/';
  if (value.length > 255) value = value.slice(0, 255);
  if (value === '/admin' || value.startsWith('/admin/')) return null;
  return value;
}

function referrerHost(referrer: unknown): string | null {
  if (typeof referrer !== 'string' || !referrer) return null;
  try {
    const parsed = new URL(referrer);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || host.length > 120) return null;
    // Ignore self-referrals
    try {
      const self = new URL(env.CLIENT_ORIGIN);
      if (self.hostname.toLowerCase() === host) return null;
    } catch {
      // ignore
    }
    return host;
  } catch {
    return null;
  }
}

export interface TrackPageViewInput {
  path: unknown;
  title?: unknown;
  locale?: unknown;
  referrer?: unknown;
  visitorId: string;
  userAgent?: string;
  ip?: string;
  isAdminPreview?: boolean;
}

/** Stores a privacy-conscious page view. No raw IPs, no full URLs with query strings. */
export async function trackPageView(input: TrackPageViewInput) {
  const path = normalizePath(input.path);
  const deviceType = deviceCategory(input.userAgent);
  if (!path || deviceType === 'bot') return { tracked: false };

  const title = typeof input.title === 'string' ? input.title.trim().slice(0, 200) : null;
  const locale = typeof input.locale === 'string' ? input.locale.slice(0, 8) : null;

  await prisma.pageView.create({
    data: {
      path,
      title: title || null,
      locale,
      visitorHash: input.visitorId.slice(0, 80),
      referrerHost: referrerHost(input.referrer),
      deviceType,
      browser: detectBrowser(input.userAgent),
      os: detectOs(input.userAgent),
      isAdminPreview: Boolean(input.isAdminPreview),
    },
  });
  return { tracked: true };
}

export function generateVisitorId(): string {
  return crypto.randomUUID();
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export interface AnalyticsOverview {
  range: { days: number; from: string; to: string };
  totals: {
    pageViews: number;
    uniqueVisitors: number;
    downloads: number;
    prevPageViews: number;
    prevUniqueVisitors: number;
    prevDownloads: number;
  };
  timeseries: { date: string; views: number; visitors: number; downloads: number }[];
  topPages: { path: string; views: number }[];
  topApplications: { id: string; name: string; slug: string; downloads: number; views: number }[];
  topSources: { sourceId: string | null; label: string; provider: string; application: string; downloads: number }[];
  devices: { name: string; value: number }[];
  browsers: { name: string; value: number }[];
  operatingSystems: { name: string; value: number }[];
  referrers: { host: string; value: number }[];
  recentDownloads: {
    id: string;
    application: string;
    source: string | null;
    provider: string | null;
    platform: string | null;
    isAdminPreview: boolean;
    createdAt: Date;
  }[];
  downloadTimeseries: { date: string; downloads: number }[];
}

async function countDownloads(from: Date, to: Date): Promise<number> {
  return prisma.downloadEvent.count({ where: { isAdminPreview: false, createdAt: { gte: from, lt: to } } });
}

export async function getAnalyticsOverview(days: number): Promise<AnalyticsOverview> {
  const safeDays = Math.min(Math.max(Math.floor(days), 1), 365);
  const now = new Date();
  const to = new Date(now.getTime() + 1);
  const from = startOfUtcDay(new Date(now.getTime() - (safeDays - 1) * 86_400_000));
  const spanMs = to.getTime() - from.getTime();
  const prevFrom = new Date(from.getTime() - spanMs);
  const prevTo = from;

  const baseWhere: Prisma.PageViewWhereInput = { isAdminPreview: false, createdAt: { gte: from, lt: to } };
  const dlWhere: Prisma.DownloadEventWhereInput = { isAdminPreview: false, createdAt: { gte: from, lt: to } };

  const [
    pageViews,
    uniqueVisitorRows,
    downloads,
    prevPageViews,
    prevVisitorRows,
    prevDownloads,
    viewsByDay,
    downloadsByDay,
    topPagesRaw,
    topAppsRaw,
    deviceRaw,
    browserRaw,
    osRaw,
    referrerRaw,
    topSourcesRaw,
    recentDownloadsRaw,
  ] = await Promise.all([
    prisma.pageView.count({ where: baseWhere }),
    prisma.pageView.findMany({ where: baseWhere, distinct: ['visitorHash'], select: { visitorHash: true } }),
    countDownloads(from, to),
    prisma.pageView.count({ where: { isAdminPreview: false, createdAt: { gte: prevFrom, lt: prevTo } } }),
    prisma.pageView.findMany({
      where: { isAdminPreview: false, createdAt: { gte: prevFrom, lt: prevTo } },
      distinct: ['visitorHash'],
      select: { visitorHash: true },
    }),
    countDownloads(prevFrom, prevTo),
    prisma.$queryRaw<{ day: string; views: number; visitors: number }[]>(Prisma.sql`
      SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
             COUNT(*)::int AS views,
             COUNT(DISTINCT visitor_hash)::int AS visitors
      FROM page_views
      WHERE created_at >= ${from} AND created_at < ${to} AND is_admin_preview = false
      GROUP BY 1 ORDER BY 1
    `),
    prisma.$queryRaw<{ day: string; downloads: number }[]>(Prisma.sql`
      SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
             COUNT(*)::int AS downloads
      FROM download_events
      WHERE created_at >= ${from} AND created_at < ${to} AND is_admin_preview = false
      GROUP BY 1 ORDER BY 1
    `),
    prisma.pageView.groupBy({
      by: ['path'],
      where: baseWhere,
      _count: { path: true },
      orderBy: { _count: { path: 'desc' } },
      take: 8,
    }),
    prisma.downloadEvent.groupBy({
      by: ['applicationId'],
      where: dlWhere,
      _count: { applicationId: true },
      orderBy: { _count: { applicationId: 'desc' } },
      take: 6,
    }),
    prisma.pageView.groupBy({
      by: ['deviceType'],
      where: { ...baseWhere, deviceType: { not: null } },
      _count: { deviceType: true },
      orderBy: { _count: { deviceType: 'desc' } },
    }),
    prisma.pageView.groupBy({
      by: ['browser'],
      where: { ...baseWhere, browser: { not: null } },
      _count: { browser: true },
      orderBy: { _count: { browser: 'desc' } },
      take: 6,
    }),
    prisma.pageView.groupBy({
      by: ['os'],
      where: { ...baseWhere, os: { not: null } },
      _count: { os: true },
      orderBy: { _count: { os: 'desc' } },
      take: 6,
    }),
    prisma.pageView.groupBy({
      by: ['referrerHost'],
      where: { ...baseWhere, referrerHost: { not: null } },
      _count: { referrerHost: true },
      orderBy: { _count: { referrerHost: 'desc' } },
      take: 6,
    }),
    prisma.downloadEvent.groupBy({
      by: ['sourceId'],
      where: { ...dlWhere, sourceId: { not: null } },
      _count: { sourceId: true },
      orderBy: { _count: { sourceId: 'desc' } },
      take: 6,
    }),
    prisma.downloadEvent.findMany({
      where: { createdAt: { gte: from } },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { application: { select: { name: true } }, source: { select: { label: true } } },
    }),
  ]);

  // Merge daily series into a continuous date range.
  const dayMap = new Map<string, { date: string; views: number; visitors: number; downloads: number }>();
  for (let i = 0; i < safeDays; i += 1) {
    const d = new Date(from.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    dayMap.set(d, { date: d, views: 0, visitors: 0, downloads: 0 });
  }
  for (const row of viewsByDay) {
    const entry = dayMap.get(row.day);
    if (entry) {
      entry.views = Number(row.views);
      entry.visitors = Number(row.visitors);
    }
  }
  for (const row of downloadsByDay) {
    const entry = dayMap.get(row.day);
    if (entry) entry.downloads = Number(row.downloads);
  }

  const appIds = topAppsRaw.map((r) => r.applicationId);
  const apps = appIds.length
    ? await prisma.application.findMany({
        where: { id: { in: appIds } },
        select: { id: true, name: true, slug: true, views: true },
      })
    : [];
  const appById = new Map(apps.map((a) => [a.id, a]));

  const sourceIds = topSourcesRaw.map((r) => r.sourceId).filter((id): id is string => Boolean(id));
  const sources = sourceIds.length
    ? await prisma.applicationDownloadSource.findMany({
        where: { id: { in: sourceIds } },
        select: { id: true, label: true, provider: true, application: { select: { name: true } } },
      })
    : [];
  const sourceById = new Map(sources.map((s) => [s.id, s]));

  return {
    range: { days: safeDays, from: from.toISOString(), to: to.toISOString() },
    totals: {
      pageViews,
      uniqueVisitors: uniqueVisitorRows.length,
      downloads,
      prevPageViews,
      prevUniqueVisitors: prevVisitorRows.length,
      prevDownloads,
    },
    timeseries: Array.from(dayMap.values()),
    downloadTimeseries: Array.from(dayMap.values()).map((d) => ({ date: d.date, downloads: d.downloads })),
    topPages: topPagesRaw.map((r) => ({ path: r.path, views: r._count.path })),
    topApplications: topAppsRaw
      .map((r) => {
        const app = appById.get(r.applicationId);
        return app
          ? { id: app.id, name: app.name, slug: app.slug, downloads: r._count.applicationId, views: app.views }
          : null;
      })
      .filter((v): v is NonNullable<typeof v> => v !== null),
    topSources: topSourcesRaw
      .map((r) => {
        const source = r.sourceId ? sourceById.get(r.sourceId) : undefined;
        if (!source || !r.sourceId) return null;
        return {
          sourceId: r.sourceId,
          label: source.label,
          provider: source.provider,
          application: source.application.name,
          downloads: r._count.sourceId,
        };
      })
      .filter((v): v is NonNullable<typeof v> => v !== null),
    devices: deviceRaw.map((r) => ({ name: r.deviceType ?? 'unknown', value: r._count.deviceType })),
    browsers: browserRaw.map((r) => ({ name: r.browser ?? 'Other', value: r._count.browser })),
    operatingSystems: osRaw.map((r) => ({ name: r.os ?? 'Other', value: r._count.os })),
    referrers: referrerRaw.map((r) => ({ host: r.referrerHost ?? 'direct', value: r._count.referrerHost })),
    recentDownloads: recentDownloadsRaw.map((d) => ({
      id: d.id,
      application: d.application.name,
      source: d.source?.label ?? null,
      provider: d.provider,
      platform: d.platform,
      isAdminPreview: d.isAdminPreview,
      createdAt: d.createdAt,
    })),
  };
}


