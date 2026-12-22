import { z } from 'zod';
import {
  AVAILABILITY_STATUSES,
  CATEGORY_KINDS,
  DOWNLOAD_PROVIDERS,
  FONT_FAMILIES,
  LOCALES,
  MAX_APPLICATION_FILE_SIZE_BYTES,
  NAV_LOCATIONS,
  PLATFORMS,
  SOCIAL_ICON_KEYS,
} from '../constants';
import { normalizeYouTubeUrl, parseYouTubeVideoId } from '../youtube';

export const R2_KEY_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,400}$/;

export function isValidR2Key(key: string): boolean {
  return R2_KEY_REGEX.test(key) && !key.includes('..') && !key.includes('//') && !key.endsWith('/');
}

/** Extracts a Google Drive file ID from the common sharing URL shapes. */
export function extractGoogleDriveFileId(rawUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const allowedHosts = ['drive.google.com', 'docs.google.com', 'drive.usercontent.google.com'];
  if (!allowedHosts.includes(host)) return null;

  const idPattern = /^[a-zA-Z0-9_-]{10,}$/;
  const queryId = url.searchParams.get('id');
  if (queryId && idPattern.test(queryId)) return queryId;

  const pathMatch = url.pathname.match(/\/(?:file\/)?d\/([a-zA-Z0-9_-]{10,})(?:\/|$)/);
  if (pathMatch?.[1] && idPattern.test(pathMatch[1])) return pathMatch[1];

  return null;
}

export function buildGoogleDriveDownloadUrl(fileId: string): string {
  return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
}

/** Returns a Dropbox direct-download URL (dl=1) or null when the host is not Dropbox. */
export function normalizeDropboxUrl(rawUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.toLowerCase();
  if (host !== 'dropbox.com' && !host.endsWith('.dropbox.com')) return null;
  url.protocol = 'https:';
  url.searchParams.set('dl', '1');
  return url.toString();
}

export function isGitHubReleaseUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:') return false;
    if (url.hostname.toLowerCase() !== 'github.com') return false;
    return /^\/[^/]+\/[^/]+\/releases(\/|$)/.test(url.pathname);
  } catch {
    return false;
  }
}

export function validateDownloadSourceUrl(provider: string, rawUrl: string): string | null {
  const url = rawUrl.trim();
  if (!url) return 'Download URL or object key is required';
  switch (provider) {
    case 'R2':
      return isValidR2Key(url) ? null : 'Use a safe R2 object key (no leading slash, no "..")';
    case 'GOOGLE_DRIVE':
      return extractGoogleDriveFileId(url)
        ? null
        : 'Enter a Google Drive file link that contains a file ID';
    case 'GITHUB_RELEASES':
      return isGitHubReleaseUrl(url)
        ? null
        : 'Enter a GitHub Releases page or asset URL (https://github.com/owner/repo/releases/...)';
    case 'DROPBOX':
      return normalizeDropboxUrl(url) ? null : 'Enter a Dropbox shared link (https://www.dropbox.com/...)';
    case 'CUSTOM_URL': {
      try {
        const parsed = new URL(url);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:'
          ? null
          : 'Only http(s) URLs are allowed';
      } catch {
        return 'Enter a valid http(s) URL';
      }
    }
    default:
      return 'Unsupported download provider';
  }
}

/* ------------------------------------------------------------------ */
/* Localized content                                                    */
/* ------------------------------------------------------------------ */

const localizedText = z.object({
  uz: z.string().trim().max(5000),
  en: z.string().trim().max(5000),
  ru: z.string().trim().max(5000),
});

export const contentBlockSchema = z.object({
  key: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z][a-z0-9_.-]*$/, 'Keys use lowercase letters, numbers, dots and dashes'),
  value: z.record(z.unknown()),
});

export const contentValueSchemas: Record<string, z.ZodTypeAny> = {
  hero: z.object({
    eyebrow: localizedText,
    title: localizedText,
    titleAccent: localizedText,
    subtitle: localizedText,
    description: localizedText,
    primaryCta: localizedText,
    secondaryCta: localizedText,
    scrollHint: localizedText,
    stats: z
      .array(z.object({ value: z.string().trim().max(20), label: localizedText }))
      .max(4)
      .default([]),
  }),
  about: z.object({
    heading: localizedText,
    intro: localizedText,
    bio: localizedText,
    philosophyTitle: localizedText,
    philosophy: localizedText,
    quote: localizedText,
    quoteAuthor: localizedText,
    resumeLabel: localizedText,
    highlights: z
      .array(z.object({ title: localizedText, description: localizedText }))
      .max(6)
      .default([]),
  }),
  home: z.object({
    projectsEyebrow: localizedText,
    projectsTitle: localizedText,
    projectsDescription: localizedText,
    appsEyebrow: localizedText,
    appsTitle: localizedText,
    appsDescription: localizedText,
    skillsEyebrow: localizedText,
    skillsTitle: localizedText,
    skillsDescription: localizedText,
    experienceEyebrow: localizedText,
    experienceTitle: localizedText,
    experienceDescription: localizedText,
    blogEyebrow: localizedText,
    blogTitle: localizedText,
    blogDescription: localizedText,
    ctaTitle: localizedText,
    ctaDescription: localizedText,
    ctaButton: localizedText,
  }),
  contact: z.object({
    heading: localizedText,
    description: localizedText,
    responseNote: localizedText,
    formTitle: localizedText,
    nameLabel: localizedText,
    emailLabel: localizedText,
    subjectLabel: localizedText,
    messageLabel: localizedText,
    submitLabel: localizedText,
    successMessage: localizedText,
    errorMessage: localizedText,
  }),
  seoDefaults: z.object({
    titleSuffix: localizedText,
    homeDescription: localizedText,
  }),
  privacy: z.object({
    title: localizedText,
    updated: localizedText,
    intro: localizedText,
    body: localizedText,
  }),
  terms: z.object({
    title: localizedText,
    updated: localizedText,
    intro: localizedText,
    body: localizedText,
  }),
};

/* ------------------------------------------------------------------ */
/* Categories, projects, applications                                   */
/* ------------------------------------------------------------------ */

export const categorySchema = z.object({
  kind: z.enum(CATEGORY_KINDS),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens'),
  name: z.string().trim().min(2).max(80),
  nameEn: z.string().trim().max(80).optional().nullable(),
  nameRu: z.string().trim().max(80).optional().nullable(),
  description: z.string().trim().max(400).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});
export const categoryUpdateSchema = categorySchema.partial();

const titleField = z.string().trim().min(2, 'Title is required').max(160);
const optionalText = (max: number) =>
  z.preprocess((v) => (v === '' || v === undefined ? null : v), z.string().trim().max(max).nullable());

export const projectSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens'),
  title: titleField,
  titleEn: optionalText(160),
  titleRu: optionalText(160),
  shortDescription: z.string().trim().min(10, 'Short description is too short').max(300),
  shortDescriptionEn: optionalText(300),
  shortDescriptionRu: optionalText(300),
  description: z.string().trim().min(10, 'Description is too short').max(20000),
  descriptionEn: optionalText(20000),
  descriptionRu: optionalText(20000),
  coverImageUrl: optionalText(2000).refine(
    (v) => v === null || v.startsWith('/') || /^https?:\/\//i.test(v),
    'Must be an http(s) URL or site-relative path',
  ),
  gallery: z
    .array(
      z
        .string()
        .trim()
        .max(2000)
        .refine((v) => v.startsWith('/') || /^https?:\/\//i.test(v), 'Invalid image URL'),
    )
    .max(16)
    .default([]),
  technologies: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  categoryId: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.string().uuid().nullable(),
  ),
  githubUrl: optionalText(2000).refine(
    (v) => v === null || /^https?:\/\//i.test(v),
    'Must be an http(s) URL',
  ),
  liveUrl: optionalText(2000).refine(
    (v) => v === null || /^https?:\/\//i.test(v),
    'Must be an http(s) URL',
  ),
  featured: z.boolean().default(false),
  published: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  publishedAt: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? null : v),
    z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date')
      .nullable(),
  ),
});
export const projectUpdateSchema = projectSchema.partial();

export const applicationSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens'),
  name: titleField,
  nameEn: optionalText(160),
  nameRu: optionalText(160),
  shortDescription: z.string().trim().min(10, 'Short description is too short').max(300),
  shortDescriptionEn: optionalText(300),
  shortDescriptionRu: optionalText(300),
  description: z.string().trim().min(10, 'Description is too short').max(20000),
  descriptionEn: optionalText(20000),
  descriptionRu: optionalText(20000),
  logoUrl: optionalText(2000).refine(
    (v) => v === null || v.startsWith('/') || /^https?:\/\//i.test(v),
    'Invalid image URL',
  ),
  promoImageUrl: optionalText(2000).refine(
    (v) => v === null || v.startsWith('/') || /^https?:\/\//i.test(v),
    'Invalid image URL',
  ),
  screenshots: z
    .array(
      z
        .string()
        .trim()
        .max(2000)
        .refine((v) => v.startsWith('/') || /^https?:\/\//i.test(v), 'Invalid image URL'),
    )
    .max(30)
    .default([]),
  installationVideoUrl: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z
      .string()
      .trim()
      .max(2000)
      .refine((v) => parseYouTubeVideoId(v) !== null, 'Enter a valid YouTube URL')
      .transform((v) => normalizeYouTubeUrl(v) as string)
      .nullable(),
  ),
  categoryId: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.string().uuid().nullable(),
  ),
  platforms: z.array(z.enum(PLATFORMS)).min(1, 'Select at least one platform'),
  latestVersion: z.string().trim().min(1).max(40),
  fileSizeBytes: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.coerce.number().int().min(0).max(MAX_APPLICATION_FILE_SIZE_BYTES).nullable(),
  ),
  releaseDate: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? null : v),
    z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date')
      .nullable(),
  ),
  changelog: optionalText(20000),
  systemRequirements: optionalText(4000),
  developerName: optionalText(120),
  developerUrl: optionalText(2000).refine(
    (v) => v === null || /^https?:\/\//i.test(v),
    'Must be an http(s) URL',
  ),
  githubUrl: optionalText(2000).refine(
    (v) => v === null || /^https?:\/\//i.test(v),
    'Must be an http(s) URL',
  ),
  demoUrl: optionalText(2000).refine(
    (v) => v === null || /^https?:\/\//i.test(v),
    'Must be an http(s) URL',
  ),
  featured: z.boolean().default(false),
  published: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  publishedAt: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? null : v),
    z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date')
      .nullable(),
  ),
});
export const applicationUpdateSchema = applicationSchema.partial();

export const applicationVersionSchema = z.object({
  version: z.string().trim().min(1).max(40),
  releaseNotes: optionalText(10000),
  releaseDate: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? null : v),
    z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date')
      .nullable(),
  ),
  fileSizeBytes: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.coerce.number().int().min(0).max(MAX_APPLICATION_FILE_SIZE_BYTES).nullable(),
  ),
  isLatest: z.boolean().default(false),
});

export const downloadSourceSchema = z
  .object({
    label: z.string().trim().min(2, 'Label is required').max(80),
    provider: z.enum(DOWNLOAD_PROVIDERS),
    url: z.string().trim().min(1, 'URL or object key is required').max(2000),
    platform: z.enum(PLATFORMS),
    versionId: z.preprocess(
      (v) => (v === '' || v === undefined ? null : v),
      z.string().uuid().nullable(),
    ),
    isActive: z.boolean().default(true),
    isPrimary: z.boolean().default(false),
    fileSizeBytes: z.preprocess(
      (v) => (v === '' || v === undefined ? null : v),
      z.coerce.number().int().min(0).max(MAX_APPLICATION_FILE_SIZE_BYTES).nullable(),
    ),
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  })
  .superRefine((value, ctx) => {
    const error = validateDownloadSourceUrl(value.provider, value.url);
    if (error) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: error, path: ['url'] });
    }
  });

export const reorderSchema = z.object({
  items: z
    .array(z.object({ id: z.string().uuid(), sortOrder: z.coerce.number().int().min(0).max(99999) }))
    .min(1)
    .max(200),
});

/* ------------------------------------------------------------------ */
/* Command library                                                     */
/* ------------------------------------------------------------------ */

export const commandCategorySchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens'),
  name: titleField,
  nameEn: optionalText(120),
  nameRu: optionalText(120),
  description: optionalText(500),
  icon: optionalText(60),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});
export const commandCategoryUpdateSchema = commandCategorySchema.partial();

export const commandSchema = z.object({
  categoryId: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.string().uuid().nullable(),
  ),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens'),
  title: titleField,
  titleEn: optionalText(160),
  titleRu: optionalText(160),
  description: z.string().trim().min(5, 'Description is too short').max(500),
  descriptionEn: optionalText(500),
  descriptionRu: optionalText(500),
  command: z.string().trim().min(1, 'Command text is required').max(5000),
  instructions: optionalText(5000),
  instructionsEn: optionalText(5000),
  instructionsRu: optionalText(5000),
  prerequisites: optionalText(2000),
  prerequisitesEn: optionalText(2000),
  prerequisitesRu: optionalText(2000),
  warning: optionalText(1000),
  warningEn: optionalText(1000),
  warningRu: optionalText(1000),
  tutorialVideoUrl: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z
      .string()
      .trim()
      .max(2000)
      .refine((v) => parseYouTubeVideoId(v) !== null, 'Enter a valid YouTube URL')
      .transform((v) => normalizeYouTubeUrl(v) as string)
      .nullable(),
  ),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  seoTitle: optionalText(160),
  seoDescription: optionalText(300),
  featured: z.boolean().default(false),
  published: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});
export const commandUpdateSchema = commandSchema.partial();

/* ------------------------------------------------------------------ */
/* Blog, skills, experience, education, certificates                    */
/* ------------------------------------------------------------------ */

export const blogPostSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(140)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens'),
  title: titleField,
  titleEn: optionalText(160),
  titleRu: optionalText(160),
  excerpt: z.string().trim().min(10, 'Excerpt is too short').max(400),
  excerptEn: optionalText(400),
  excerptRu: optionalText(400),
  content: z.string().trim().min(20, 'Content is too short').max(100000),
  contentEn: optionalText(100000),
  contentRu: optionalText(100000),
  coverImageUrl: optionalText(2000).refine(
    (v) => v === null || v.startsWith('/') || /^https?:\/\//i.test(v),
    'Invalid image URL',
  ),
  categoryId: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.string().uuid().nullable(),
  ),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  readingMinutes: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.coerce.number().int().min(1).max(240).nullable(),
  ),
  featured: z.boolean().default(false),
  published: z.boolean().default(false),
  publishedAt: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? null : v),
    z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date')
      .nullable(),
  ),
});
export const blogPostUpdateSchema = blogPostSchema.partial();

export const skillSchema = z.object({
  name: z.string().trim().min(1).max(60),
  category: z.string().trim().min(2).max(60),
  level: z.coerce.number().int().min(0).max(100).default(80),
  icon: optionalText(60),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});
export const skillUpdateSchema = skillSchema.partial();

const timelineDate = z
  .string()
  .min(1, 'Date is required')
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date');
const optionalTimelineDate = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : v),
  timelineDate.nullable(),
);

export const experienceSchema = z.object({
  company: z.string().trim().min(2).max(120),
  role: z.string().trim().min(2).max(120),
  roleEn: optionalText(120),
  roleRu: optionalText(120),
  companyUrl: optionalText(2000).refine(
    (v) => v === null || /^https?:\/\//i.test(v),
    'Must be an http(s) URL',
  ),
  location: optionalText(120),
  startDate: timelineDate,
  endDate: optionalTimelineDate,
  isCurrent: z.boolean().default(false),
  description: z.string().trim().min(5).max(4000),
  descriptionEn: optionalText(4000),
  descriptionRu: optionalText(4000),
  highlights: z.array(z.string().trim().min(1).max(300)).max(12).default([]),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});
export const experienceUpdateSchema = experienceSchema.partial();

export const educationSchema = z.object({
  institution: z.string().trim().min(2).max(160),
  degree: z.string().trim().min(2).max(160),
  degreeEn: optionalText(160),
  degreeRu: optionalText(160),
  fieldOfStudy: optionalText(160),
  location: optionalText(120),
  startDate: timelineDate,
  endDate: optionalTimelineDate,
  description: optionalText(3000),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});
export const educationUpdateSchema = educationSchema.partial();

export const certificateSchema = z.object({
  title: z.string().trim().min(2).max(160),
  issuer: z.string().trim().min(2).max(160),
  issueDate: timelineDate,
  expiryDate: optionalTimelineDate,
  credentialId: optionalText(120),
  credentialUrl: optionalText(2000).refine(
    (v) => v === null || /^https?:\/\//i.test(v),
    'Must be an http(s) URL',
  ),
  imageUrl: optionalText(2000).refine(
    (v) => v === null || v.startsWith('/') || /^https?:\/\//i.test(v),
    'Invalid image URL',
  ),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});
export const certificateUpdateSchema = certificateSchema.partial();

/* ------------------------------------------------------------------ */
/* Navigation, social, settings, SEO, translations                     */
/* ------------------------------------------------------------------ */

export const navigationItemSchema = z.object({
  label: z.string().trim().min(2).max(40),
  labelEn: optionalText(40),
  labelRu: optionalText(40),
  url: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine(
      (v) => v.startsWith('/') || /^https?:\/\//i.test(v) || v.startsWith('#'),
      'Use a site path (/projects), an http(s) URL or an anchor (#contact)',
    ),
  location: z.enum(NAV_LOCATIONS).default('HEADER'),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
  openInNewTab: z.boolean().default(false),
});
export const navigationItemUpdateSchema = navigationItemSchema.partial();

export const socialLinkSchema = z.object({
  label: z.string().trim().min(2).max(40),
  url: z.string().trim().url('Enter a valid URL').max(2000).refine((v) => /^https?:\/\//i.test(v)),
  icon: z.enum(SOCIAL_ICON_KEYS).default('link'),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});
export const socialLinkUpdateSchema = socialLinkSchema.partial();

const optionalString = (max: number) =>
  z.preprocess((v) => (v === '' || v === undefined ? null : v), z.string().trim().max(max).nullable());

export const siteSettingsSchema = z.object({
  siteName: z.string().trim().min(2).max(80),
  siteTagline: z.string().trim().min(2).max(160),
  siteDescription: z.string().trim().min(10).max(600),
  logoUrl: optionalString(2000).refine(
    (v) => v === null || v.startsWith('/') || /^https?:\/\//i.test(v),
    'Invalid image URL',
  ),
  faviconUrl: optionalString(2000).refine(
    (v) => v === null || v.startsWith('/') || /^https?:\/\//i.test(v),
    'Invalid image URL',
  ),
  profileName: z.string().trim().min(2).max(100),
  profileTitle: z.string().trim().min(2).max(160),
  profileImageUrl: optionalString(2000).refine(
    (v) => v === null || v.startsWith('/') || /^https?:\/\//i.test(v),
    'Invalid image URL',
  ),
  email: z.string().trim().email('Enter a valid email').max(200),
  phone: optionalString(40),
  location: optionalString(120),
  resumeUrl: optionalString(2000).refine(
    (v) => v === null || v.startsWith('/') || /^https?:\/\//i.test(v),
    'Invalid URL',
  ),
  availabilityStatus: z.enum(AVAILABILITY_STATUSES),
  availabilityLabel: z.string().trim().min(2).max(100),
  accentColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Use a 6-digit hex color like #C6F24E'),
  fontFamily: z.enum(FONT_FAMILIES),
  defaultTheme: z.enum(['dark', 'light']),
  defaultLocale: z.enum(LOCALES),
  seoTitle: z.string().trim().min(2).max(80),
  seoDescription: z.string().trim().min(10).max(220),
  seoKeywords: optionalString(400),
  ogImageUrl: optionalString(2000).refine(
    (v) => v === null || v.startsWith('/') || /^https?:\/\//i.test(v),
    'Invalid image URL',
  ),
  twitterHandle: optionalString(60),
  footerText: z.string().trim().min(2).max(400),
  copyrightText: z.string().trim().min(2).max(200),
});
export type SiteSettingsInput = z.infer<typeof siteSettingsSchema>;

export const pageSeoSchema = z.object({
  route: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(/^\/[a-z0-9\-/:]*$/i, 'Route must start with "/" and contain no spaces'),
  title: optionalString(120),
  description: optionalString(300),
  keywords: optionalString(300),
  ogImageUrl: optionalString(2000).refine(
    (v) => v === null || v.startsWith('/') || /^https?:\/\//i.test(v),
    'Invalid image URL',
  ),
  canonicalUrl: optionalString(2000).refine(
    (v) => v === null || /^https?:\/\//i.test(v),
    'Must be an http(s) URL',
  ),
  noIndex: z.boolean().default(false),
});
export const pageSeoUpdateSchema = pageSeoSchema.partial();

export const translationSchema = z.object({
  locale: z.enum(LOCALES),
  key: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Keys use letters, numbers, dots, dashes and underscores'),
  value: z.string().trim().min(1, 'Translation cannot be empty').max(3000),
});
export const translationUpdateSchema = translationSchema.partial();

export const translationBulkSchema = z.object({
  items: z.array(translationSchema).min(1).max(500),
});

export const contactMessageSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email').max(200),
  subject: z.string().trim().min(3, 'Subject is required').max(160),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(5000),
  /** Honeypot: must stay empty. */
  website: z.string().max(200).optional().default(''),
  /** Milliseconds the visitor spent on the page before submitting. */
  elapsedMs: z.coerce.number().int().min(0).max(86_400_000).optional(),
});
export type ContactMessageInput = z.infer<typeof contactMessageSchema>;

export const messageUpdateSchema = z.object({
  isRead: z.boolean(),
});
