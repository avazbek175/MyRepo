import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { PrismaClient, type Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import {
  defaultApplications,
  defaultBlogPosts,
  defaultCategories,
  defaultCertificates,
  defaultContent,
  defaultEducation,
  defaultExperiences,
  defaultNavigation,
  defaultPageSeo,
  defaultProjects,
  defaultSettings,
  defaultSkills,
  defaultSocialLinks,
} from './data';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

const toDate = (value: string | null | undefined): Date | null => (value ? new Date(value) : null);

async function seedSettings() {
  await prisma.siteSetting.upsert({
    where: { id: 'singleton' },
    update: {},
    create: defaultSettings,
  });
}

async function seedContent() {
  for (const [key, value] of Object.entries(defaultContent)) {
    await prisma.contentBlock.upsert({
      where: { key },
      update: {},
      create: { key, value: value as Prisma.InputJsonValue },
    });
  }
}

async function seedNavigationAndSocial() {
  if ((await prisma.navigationItem.count()) === 0) {
    await prisma.navigationItem.createMany({
      data: defaultNavigation.map((item) => ({
        label: item.label,
        labelEn: item.labelEn,
        labelRu: item.labelRu,
        url: item.url,
        location: item.location,
        sortOrder: item.sortOrder,
      })),
    });
  }
  if ((await prisma.socialLink.count()) === 0) {
    await prisma.socialLink.createMany({ data: defaultSocialLinks });
  }
}

async function seedCategories() {
  if ((await prisma.category.count()) === 0) {
    await prisma.category.createMany({
      data: defaultCategories.map((c) => ({
        kind: c.kind,
        slug: c.slug,
        name: c.name,
        nameEn: c.nameEn,
        nameRu: c.nameRu,
        sortOrder: c.sortOrder,
      })),
    });
  }
}

async function seedSkills() {
  if ((await prisma.skill.count()) === 0) {
    await prisma.skill.createMany({ data: defaultSkills });
  }
}

async function seedExperienceAndEducation() {
  if ((await prisma.experience.count()) === 0) {
    await prisma.experience.createMany({
      data: defaultExperiences.map((e) => ({
        company: e.company,
        role: e.role,
        roleEn: e.roleEn,
        roleRu: e.roleRu,
        companyUrl: e.companyUrl,
        location: e.location,
        startDate: new Date(e.startDate),
        endDate: toDate(e.endDate),
        isCurrent: e.isCurrent,
        description: e.description,
        descriptionEn: e.descriptionEn,
        descriptionRu: e.descriptionRu,
        highlights: e.highlights,
        sortOrder: e.sortOrder,
      })),
    });
  }
  if ((await prisma.education.count()) === 0) {
    await prisma.education.createMany({
      data: defaultEducation.map((e) => ({
        ...e,
        startDate: new Date(e.startDate),
        endDate: toDate(e.endDate),
      })),
    });
  }
  if ((await prisma.certificate.count()) === 0) {
    await prisma.certificate.createMany({
      data: defaultCertificates.map((c) => ({
        ...c,
        issueDate: new Date(c.issueDate),
        expiryDate: toDate(c.expiryDate),
      })),
    });
  }
}

async function seedProjects() {
  if ((await prisma.project.count({ where: { deletedAt: null } })) > 0) return;
  const categories = await prisma.category.findMany({ where: { kind: 'PROJECT' } });
  const categoryBySlug = new Map(categories.map((c) => [c.slug, c.id]));

  for (const project of defaultProjects) {
    const { categorySlug, gallery, publishedAt, ...rest } = project;
    await prisma.project.create({
      data: {
        ...rest,
        published: true,
        categoryId: categoryBySlug.get(categorySlug) ?? null,
        publishedAt: toDate(publishedAt),
        images: {
          create: gallery.map((url, index) => ({ url, sortOrder: index })),
        },
      },
    });
  }
}

async function seedApplications() {
  if ((await prisma.application.count({ where: { deletedAt: null } })) > 0) return;
  const categories = await prisma.category.findMany({ where: { kind: 'APPLICATION' } });
  const categoryBySlug = new Map(categories.map((c) => [c.slug, c.id]));

  for (const app of defaultApplications) {
    const { categorySlug, versions, releaseDate, publishedAt, ...rest } = app;
    await prisma.application.create({
      data: {
        ...rest,
        published: true,
        categoryId: categoryBySlug.get(categorySlug) ?? null,
        releaseDate: toDate(releaseDate),
        publishedAt: toDate(publishedAt),
        versions: {
          create: versions.map((v) => ({
            version: v.version,
            releaseDate: toDate(v.releaseDate),
            fileSizeBytes: v.fileSizeBytes,
            isLatest: v.isLatest,
            releaseNotes: v.releaseNotes,
          })),
        },
      },
    });
  }
}

async function seedBlog() {
  if ((await prisma.blogPost.count({ where: { deletedAt: null } })) > 0) return;
  const categories = await prisma.category.findMany({ where: { kind: 'BLOG' } });
  const categoryBySlug = new Map(categories.map((c) => [c.slug, c.id]));

  for (const post of defaultBlogPosts) {
    const { categorySlug, publishedAt, ...rest } = post;
    await prisma.blogPost.create({
      data: {
        ...rest,
        published: true,
        categoryId: categoryBySlug.get(categorySlug) ?? null,
        publishedAt: toDate(publishedAt),
      },
    });
  }
}

async function seedSeo() {
  for (const entry of defaultPageSeo) {
    await prisma.pageSeo.upsert({
      where: { route: entry.route },
      update: {},
      create: entry,
    });
  }
}

async function seedAdminFromEnv() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  if ((await prisma.admin.count()) > 0) return;
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.admin.create({
    data: {
      email,
      passwordHash,
      name: process.env.ADMIN_NAME?.trim() || 'Owner',
      role: 'SUPER_ADMIN',
    },
  });
  console.log(`✔ Created SUPER_ADMIN account for ${email}`);
}

async function main() {
  await seedSettings();
  await seedContent();
  await seedNavigationAndSocial();
  await seedCategories();
  await seedSkills();
  await seedExperienceAndEducation();
  await seedProjects();
  await seedApplications();
  await seedBlog();
  await seedSeo();
  await seedAdminFromEnv();
  console.log('✔ Seed complete (existing content was left untouched)');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
