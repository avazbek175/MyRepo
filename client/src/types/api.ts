import type {
  AdminRole,
  AvailabilityStatus,
  CategoryKind,
  DownloadProvider,
  Locale,
  NavLocation,
  Platform,
  SocialIconKey,
} from '@portfolio/shared';

export interface Localized {
  uz: string;
  en: string;
  ru: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  items: T[];
  pagination: Pagination;
}

export interface Category {
  id: string;
  kind: CategoryKind;
  slug: string;
  name: string;
  nameEn: string | null;
  nameRu: string | null;
  description: string | null;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
  _count?: { projects: number; applications: number; blogPosts: number };
}

export interface CategoryRef {
  id: string;
  slug: string;
  name: string;
  nameEn: string | null;
  nameRu: string | null;
}

export interface Project {
  id: string;
  slug: string;
  title: string;
  titleEn: string | null;
  titleRu: string | null;
  shortDescription: string;
  shortDescriptionEn: string | null;
  shortDescriptionRu: string | null;
  description: string;
  descriptionEn: string | null;
  descriptionRu: string | null;
  coverImageUrl: string | null;
  gallery: string[];
  technologies: string[];
  categoryId: string | null;
  category: CategoryRef | Category | null;
  githubUrl: string | null;
  liveUrl: string | null;
  featured: boolean;
  published: boolean;
  sortOrder: number;
  publishedAt: string | null;
  views: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface ProjectDetail extends Project {
  related: Project[];
}

export interface ApplicationVersion {
  id: string;
  applicationId?: string;
  version: string;
  releaseNotes: string | null;
  releaseDate: string | null;
  fileSizeBytes: number | null;
  isLatest: boolean;
  createdAt?: string;
  updatedAt?: string;
  _count?: { downloadSources: number };
}

export interface PublicDownloadSource {
  id: string;
  label: string;
  provider: DownloadProvider;
  platform: Platform;
  versionId: string | null;
  isPrimary: boolean;
  fileSizeBytes: number | null;
  sortOrder: number;
}

export interface AdminDownloadSource extends PublicDownloadSource {
  applicationId?: string;
  url: string;
  isActive: boolean;
  lastCheckedAt: string | null;
  lastCheckStatus: 'OK' | 'ERROR' | 'UNKNOWN' | null;
  lastCheckMessage: string | null;
  createdAt?: string;
  updatedAt?: string;
  version?: { id: string; version: string } | null;
}

export interface Application {
  id: string;
  slug: string;
  name: string;
  nameEn: string | null;
  nameRu: string | null;
  shortDescription: string;
  shortDescriptionEn: string | null;
  shortDescriptionRu: string | null;
  description: string;
  descriptionEn: string | null;
  descriptionRu: string | null;
  logoUrl: string | null;
  promoImageUrl: string | null;
  screenshots: string[];
  installationVideoUrl: string | null;
  category: CategoryRef | Category | null;
  categoryId?: string | null;
  platforms: Platform[];
  latestVersion: string;
  fileSizeBytes: number | null;
  releaseDate: string | null;
  changelog: string | null;
  systemRequirements: string | null;
  developerName: string | null;
  developerUrl: string | null;
  githubUrl: string | null;
  demoUrl: string | null;
  featured: boolean;
  published?: boolean;
  sortOrder?: number;
  publishedAt: string | null;
  views: number;
  downloadsCount: number;
  versions: ApplicationVersion[];
  downloadSources: PublicDownloadSource[];
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string | null;
}

export interface ApplicationDetail extends Application {
  related: Application[];
}

export interface AdminApplication extends Omit<Application, 'downloadSources' | 'category'> {
  category: Category | null;
  categoryId: string | null;
  downloadSources: AdminDownloadSource[];
  deletedAt: string | null;
  published: boolean;
}

export interface DownloadResolution {
  url: string;
  provider: DownloadProvider;
  filename: string | null;
  recorded: boolean;
  duplicate: boolean;
  preview: boolean;
}

/* ------------------------------ command library ------------------------------ */

export interface CommandCategory {
  id: string;
  slug: string;
  name: string;
  nameEn: string | null;
  nameRu: string | null;
  description: string | null;
  icon: string | null;
  sortOrder: number;
  isActive?: boolean;
  commandCount?: number;
}

export interface CommandSummary {
  id: string;
  slug: string;
  title: string;
  titleEn: string | null;
  titleRu: string | null;
  description: string;
  descriptionEn: string | null;
  descriptionRu: string | null;
  command: string;
  instructions: string | null;
  instructionsEn: string | null;
  instructionsRu: string | null;
  prerequisites: string | null;
  prerequisitesEn: string | null;
  prerequisitesRu: string | null;
  warning: string | null;
  warningEn: string | null;
  warningRu: string | null;
  tutorialVideoUrl: string | null;
  tags: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  featured: boolean;
  sortOrder: number;
  publishedAt: string | null;
  category: CommandCategory | null;
}

export interface AdminCommand extends CommandSummary {
  categoryId: string | null;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SourceCheckResult {
  status: 'OK' | 'ERROR' | 'UNKNOWN';
  message: string;
  checkedAt: string;
  source: AdminDownloadSource;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  titleEn: string | null;
  titleRu: string | null;
  excerpt: string;
  excerptEn: string | null;
  excerptRu: string | null;
  content: string;
  contentEn: string | null;
  contentRu: string | null;
  coverImageUrl: string | null;
  categoryId: string | null;
  category: CategoryRef | Category | null;
  tags: string[];
  readingMinutes: number | null;
  featured: boolean;
  published: boolean;
  publishedAt: string | null;
  views: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface BlogPostDetail extends BlogPost {
  related: BlogPost[];
}

export interface Skill {
  id: string;
  name: string;
  category: string;
  level: number;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Experience {
  id: string;
  company: string;
  role: string;
  roleEn: string | null;
  roleRu: string | null;
  companyUrl: string | null;
  location: string | null;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  description: string;
  descriptionEn: string | null;
  descriptionRu: string | null;
  highlights: string[];
  sortOrder: number;
  isActive: boolean;
}

export interface Education {
  id: string;
  institution: string;
  degree: string;
  degreeEn: string | null;
  degreeRu: string | null;
  fieldOfStudy: string | null;
  location: string | null;
  startDate: string;
  endDate: string | null;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface Certificate {
  id: string;
  title: string;
  issuer: string;
  issueDate: string;
  expiryDate: string | null;
  credentialId: string | null;
  credentialUrl: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface NavigationItem {
  id: string;
  label: string;
  labelEn: string | null;
  labelRu: string | null;
  url: string;
  location: NavLocation;
  sortOrder: number;
  isActive: boolean;
  openInNewTab: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SocialLink {
  id: string;
  label: string;
  url: string;
  icon: SocialIconKey | string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PageSeo {
  id: string;
  route: string;
  title: string | null;
  description: string | null;
  keywords: string | null;
  ogImageUrl: string | null;
  canonicalUrl: string | null;
  noIndex: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SiteSettings {
  id: string;
  siteName: string;
  siteTagline: string;
  siteDescription: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  profileName: string;
  profileTitle: string;
  profileImageUrl: string | null;
  email: string;
  phone: string | null;
  location: string | null;
  resumeUrl: string | null;
  availabilityStatus: AvailabilityStatus;
  availabilityLabel: string;
  accentColor: string;
  fontFamily: string;
  defaultTheme: 'dark' | 'light';
  defaultLocale: Locale;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string | null;
  ogImageUrl: string | null;
  twitterHandle: string | null;
  footerText: string;
  copyrightText: string;
  updatedAt?: string;
}

export interface HeroStat {
  value: string;
  label: Localized;
}

export interface Highlight {
  title: Localized;
  description: Localized;
}

export interface HeroContent {
  eyebrow: Localized;
  title: Localized;
  titleAccent: Localized;
  subtitle: Localized;
  description: Localized;
  primaryCta: Localized;
  secondaryCta: Localized;
  scrollHint: Localized;
  stats: HeroStat[];
}

export interface AboutContent {
  heading: Localized;
  intro: Localized;
  bio: Localized;
  philosophyTitle: Localized;
  philosophy: Localized;
  quote: Localized;
  quoteAuthor: Localized;
  resumeLabel: Localized;
  highlights: Highlight[];
}

export interface HomeContent {
  projectsEyebrow: Localized;
  projectsTitle: Localized;
  projectsDescription: Localized;
  appsEyebrow: Localized;
  appsTitle: Localized;
  appsDescription: Localized;
  skillsEyebrow: Localized;
  skillsTitle: Localized;
  skillsDescription: Localized;
  experienceEyebrow: Localized;
  experienceTitle: Localized;
  experienceDescription: Localized;
  blogEyebrow: Localized;
  blogTitle: Localized;
  blogDescription: Localized;
  ctaTitle: Localized;
  ctaDescription: Localized;
  ctaButton: Localized;
}

export interface ContactContent {
  heading: Localized;
  description: Localized;
  responseNote: Localized;
  formTitle: Localized;
  nameLabel: Localized;
  emailLabel: Localized;
  subjectLabel: Localized;
  messageLabel: Localized;
  submitLabel: Localized;
  successMessage: Localized;
  errorMessage: Localized;
}

export interface SeoDefaultsContent {
  titleSuffix: Localized;
  homeDescription: Localized;
}

export interface LegalContent {
  title: Localized;
  updated: Localized;
  intro: Localized;
  body: Localized;
}

export interface ContentMap {
  hero: HeroContent;
  about: AboutContent;
  home: HomeContent;
  contact: ContactContent;
  seoDefaults: SeoDefaultsContent;
  privacy?: LegalContent;
  terms?: LegalContent;
  [key: string]: unknown;
}

export interface ContentBlock {
  key: string;
  value: unknown;
  updatedAt: string;
}

export interface Bootstrap {
  settings: SiteSettings;
  content: ContentMap;
  navigation: NavigationItem[];
  socialLinks: SocialLink[];
  pageSeo: PageSeo[];
}

export interface HomeData {
  featuredProjects: Project[];
  featuredApplications: Application[];
  skills: Skill[];
  experiences: Experience[];
  latestPosts: BlogPost[];
  settings: SiteSettings;
}

export interface AboutData {
  experiences: Experience[];
  education: Education[];
  certificates: Certificate[];
  skills: Skill[];
  content: ContentMap;
}

export interface MediaFile {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  width: number | null;
  height: number | null;
  url: string; // Public URL or backend delivery endpoint (e.g. "/api/media/{id}" for Telegram)
  storageProvider: 'LOCAL' | 'R2' | 'TELEGRAM';
  altText: string | null;
  title: string | null;
  folder: string | null;
  createdAt: string;
  updatedAt: string;
  telegramFileId?: string; // Internal Telegram file identifier (not exposed publicly)
  telegramUniqueFileId?: string; // Telegram unique file identifier
  telegramChatId?: string; // Private channel ID (not exposed publicly)
  telegramMessageId?: number; // Message ID in the channel
}

export interface MediaListResponse extends Paginated<MediaFile> {
  folders: string[];
  usage: { totalBytes: number; totalFiles: number };
  storage: { driver: 'local' | 'r2' | 'telegram'; r2Configured: boolean; publicBaseUrl: string | null };
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  isRead: boolean;
  readAt: string | null;
  ipHash: string | null;
  userAgent: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MessageListResponse extends Paginated<ContactMessage> {
  unread: number;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  avatarUrl: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  activeSessions?: number;
}

export interface AdminSession {
  id: string;
  userAgent: string | null;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string;
  isCurrent: boolean;
}

export interface AuthResponse {
  admin: AdminUser;
  accessToken: string;
  expiresIn?: number;
}

export interface SetupStatus {
  needsSetup: boolean;
  setupEnabled: boolean;
}

export interface AuditLog {
  id: string;
  adminId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  admin?: { id: string; name: string; email: string } | null;
}

export interface Translation {
  id: string;
  locale: 'UZ' | 'EN' | 'RU';
  key: string;
  value: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DashboardStats {
  stats: {
    totalVisits: number;
    uniqueVisitors30d: number;
    visitsToday: number;
    totalProjects: number;
    publishedProjects: number;
    totalApplications: number;
    publishedApplications: number;
    totalDownloads: number;
    downloadsToday: number;
    downloads30d: number;
    totalMessages: number;
    unreadMessages: number;
    mediaCount: number;
    publishedPosts: number;
    draftPosts: number;
  };
  traffic: { date: string; views: number; visitors: number; downloads: number }[];
  recentMessages: ContactMessage[];
  recentDownloads: {
    id: string;
    application: string;
    applicationSlug: string;
    source: string | null;
    provider: DownloadProvider;
    platform: Platform;
    isAdminPreview: boolean;
    createdAt: string;
  }[];
  popularApplications: {
    id: string;
    name: string;
    slug: string;
    downloadsCount: number;
    views: number;
    logoUrl: string | null;
    published: boolean;
  }[];
  recentActivity: {
    id: string;
    action: string;
    entityType: string;
    entityId: string | null;
    summary: string | null;
    admin: { name: string; email: string } | null;
    createdAt: string;
  }[];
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
  downloadTimeseries: { date: string; downloads: number }[];
  topPages: { path: string; views: number }[];
  topApplications: { id: string; name: string; slug: string; downloads: number; views: number }[];
  topSources: { sourceId: string; label: string; provider: string; application: string; downloads: number }[];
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
    createdAt: string;
  }[];
}

export type { Locale };
