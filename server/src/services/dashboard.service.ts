import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export async function getDashboardStats() {
  const now = new Date();
  const today = startOfUtcDay(now);
  const from14 = startOfUtcDay(new Date(now.getTime() - 13 * 86_400_000));
  const from30 = new Date(now.getTime() - 30 * 86_400_000);

  const [
    totalVisits,
    visitorRows,
    visitsToday,
    totalProjects,
    publishedProjects,
    totalApplications,
    publishedApplications,
    totalDownloads,
    downloadsToday,
    recentDownloadCount,
    totalMessages,
    unreadMessages,
    mediaCount,
    publishedPosts,
    draftPosts,
    recentMessages,
    recentDownloads,
    popularApplications,
    recentActivity,
    viewsByDay,
    downloadsByDay,
  ] = await Promise.all([
    prisma.pageView.count({ where: { isAdminPreview: false } }),
    prisma.pageView.findMany({
      where: { isAdminPreview: false, createdAt: { gte: from30 } },
      distinct: ['visitorHash'],
      select: { visitorHash: true },
    }),
    prisma.pageView.count({ where: { isAdminPreview: false, createdAt: { gte: today } } }),
    prisma.project.count({ where: { deletedAt: null } }),
    prisma.project.count({ where: { deletedAt: null, published: true } }),
    prisma.application.count({ where: { deletedAt: null } }),
    prisma.application.count({ where: { deletedAt: null, published: true } }),
    prisma.downloadEvent.count({ where: { isAdminPreview: false } }),
    prisma.downloadEvent.count({ where: { isAdminPreview: false, createdAt: { gte: today } } }),
    prisma.downloadEvent.count({ where: { isAdminPreview: false, createdAt: { gte: from30 } } }),
    prisma.contactMessage.count(),
    prisma.contactMessage.count({ where: { isRead: false } }),
    prisma.mediaFile.count(),
    prisma.blogPost.count({ where: { deletedAt: null, published: true } }),
    prisma.blogPost.count({ where: { deletedAt: null, published: false } }),
    prisma.contactMessage.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
    prisma.downloadEvent.findMany({
      orderBy: { createdAt: 'desc' },
      take: 6,
      include: { application: { select: { name: true, slug: true } }, source: { select: { label: true } } },
    }),
    prisma.application.findMany({
      where: { deletedAt: null },
      orderBy: [{ downloadsCount: 'desc' }, { views: 'desc' }],
      take: 5,
      select: { id: true, name: true, slug: true, downloadsCount: true, views: true, logoUrl: true, published: true },
    }),
    prisma.adminAuditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: { admin: { select: { name: true, email: true } } },
    }),
    prisma.$queryRaw<{ day: string; views: number; visitors: number }[]>(Prisma.sql`
      SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
             COUNT(*)::int AS views,
             COUNT(DISTINCT visitor_hash)::int AS visitors
      FROM page_views
      WHERE created_at >= ${from14} AND is_admin_preview = false
      GROUP BY 1 ORDER BY 1
    `),
    prisma.$queryRaw<{ day: string; downloads: number }[]>(Prisma.sql`
      SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
             COUNT(*)::int AS downloads
      FROM download_events
      WHERE created_at >= ${from14} AND is_admin_preview = false
      GROUP BY 1 ORDER BY 1
    `),
  ]);

  const days: { date: string; views: number; visitors: number; downloads: number }[] = [];
  for (let i = 0; i < 14; i += 1) {
    const date = new Date(from14.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    days.push({ date, views: 0, visitors: 0, downloads: 0 });
  }
  const byDay = new Map(days.map((d) => [d.date, d]));
  for (const row of viewsByDay) {
    const entry = byDay.get(row.day);
    if (entry) {
      entry.views = Number(row.views);
      entry.visitors = Number(row.visitors);
    }
  }
  for (const row of downloadsByDay) {
    const entry = byDay.get(row.day);
    if (entry) entry.downloads = Number(row.downloads);
  }

  return {
    stats: {
      totalVisits,
      uniqueVisitors30d: visitorRows.length,
      visitsToday,
      totalProjects,
      publishedProjects,
      totalApplications,
      publishedApplications,
      totalDownloads,
      downloadsToday,
      downloads30d: recentDownloadCount,
      totalMessages,
      unreadMessages,
      mediaCount,
      publishedPosts,
      draftPosts,
    },
    traffic: days,
    recentMessages,
    recentDownloads: recentDownloads.map((d) => ({
      id: d.id,
      application: d.application.name,
      applicationSlug: d.application.slug,
      source: d.source?.label ?? null,
      provider: d.provider,
      platform: d.platform,
      isAdminPreview: d.isAdminPreview,
      createdAt: d.createdAt,
    })),
    popularApplications,
    recentActivity: recentActivity.map((a) => ({
      id: a.id,
      action: a.action,
      entityType: a.entityType,
      entityId: a.entityId,
      summary: a.summary,
      admin: a.admin ? { name: a.admin.name, email: a.admin.email } : null,
      createdAt: a.createdAt,
    })),
  };
}
