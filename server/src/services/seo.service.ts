import { prisma } from '../config/prisma.js';

const STATIC_ROUTES: { path: string; priority: string; changefreq: string }[] = [
  { path: '/', priority: '1.0', changefreq: 'weekly' },
  { path: '/about', priority: '0.8', changefreq: 'monthly' },
  { path: '/projects', priority: '0.9', changefreq: 'weekly' },
  { path: '/applications', priority: '0.9', changefreq: 'weekly' },
  { path: '/commands', priority: '0.8', changefreq: 'weekly' },
  { path: '/blog', priority: '0.8', changefreq: 'weekly' },
  { path: '/contact', priority: '0.6', changefreq: 'yearly' },
  { path: '/privacy', priority: '0.2', changefreq: 'yearly' },
  { path: '/terms', priority: '0.2', changefreq: 'yearly' },
];

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function buildSitemapXml(origin: string): Promise<string> {
  const base = origin.replace(/\/+$/, '');
  const [projects, applications, posts, commands] = await Promise.all([
    prisma.project.findMany({ where: { published: true, deletedAt: null }, select: { slug: true, updatedAt: true }, orderBy: { updatedAt: 'desc' } }),
    prisma.application.findMany({ where: { published: true, deletedAt: null }, select: { slug: true, updatedAt: true }, orderBy: { updatedAt: 'desc' } }),
    prisma.blogPost.findMany({ where: { published: true, deletedAt: null }, select: { slug: true, updatedAt: true }, orderBy: { updatedAt: 'desc' } }),
    prisma.command.findMany({ where: { published: true }, select: { slug: true, updatedAt: true }, orderBy: { updatedAt: 'desc' } }),
  ]);

  const entries: string[] = [];
  for (const route of STATIC_ROUTES) {
    entries.push(
      `  <url>\n    <loc>${xmlEscape(`${base}${route.path === '/' ? '/' : route.path}`)}</loc>\n    <changefreq>${route.changefreq}</changefreq>\n    <priority>${route.priority}</priority>\n  </url>`,
    );
  }
  const dynamic = [
    ...projects.map((p) => ({ path: `/projects/${p.slug}`, updatedAt: p.updatedAt, priority: '0.7' })),
    ...applications.map((a) => ({ path: `/applications/${a.slug}`, updatedAt: a.updatedAt, priority: '0.8' })),
    ...posts.map((p) => ({ path: `/blog/${p.slug}`, updatedAt: p.updatedAt, priority: '0.6' })),
    ...commands.map((c) => ({ path: `/commands/${c.slug}`, updatedAt: c.updatedAt, priority: '0.6' })),
  ];
  for (const item of dynamic) {
    entries.push(
      `  <url>\n    <loc>${xmlEscape(`${base}${item.path}`)}</loc>\n    <lastmod>${item.updatedAt.toISOString()}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${item.priority}</priority>\n  </url>`,
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
}

export function buildRobotsTxt(origin: string): string {
  const base = origin.replace(/\/+$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
}
