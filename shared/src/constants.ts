export const LOCALES = ['uz', 'en', 'ru'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'uz';
export const LOCALE_LABELS: Record<Locale, string> = { uz: "O'zbekcha", en: 'English', ru: 'Русский' };

/**
 * Maximum application file-size metadata (100 GiB). This is a metadata limit
 * only - it does not raise any hosting or upload limit.
 */
export const MAX_APPLICATION_FILE_SIZE_BYTES = 100 * 1024 ** 3;

export const ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN', 'EDITOR'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];
export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  EDITOR: 'Editor',
};

export const PLATFORMS = ['WINDOWS', 'LINUX', 'ANDROID', 'MACOS', 'WEB', 'OTHER'] as const;
export type Platform = (typeof PLATFORMS)[number];
export const PLATFORM_LABELS: Record<Platform, string> = {
  WINDOWS: 'Windows',
  LINUX: 'Linux',
  ANDROID: 'Android',
  MACOS: 'macOS',
  WEB: 'Web',
  OTHER: 'Other',
};

export const DOWNLOAD_PROVIDERS = ['R2', 'GOOGLE_DRIVE', 'GITHUB_RELEASES', 'DROPBOX', 'CUSTOM_URL'] as const;
export type DownloadProvider = (typeof DOWNLOAD_PROVIDERS)[number];
export const DOWNLOAD_PROVIDER_LABELS: Record<DownloadProvider, string> = {
  R2: 'Cloudflare R2',
  GOOGLE_DRIVE: 'Google Drive',
  GITHUB_RELEASES: 'GitHub Releases',
  DROPBOX: 'Dropbox',
  CUSTOM_URL: 'Custom URL',
};

export const CATEGORY_KINDS = ['PROJECT', 'APPLICATION', 'BLOG'] as const;
export type CategoryKind = (typeof CATEGORY_KINDS)[number];

export const NAV_LOCATIONS = ['HEADER', 'FOOTER'] as const;
export type NavLocation = (typeof NAV_LOCATIONS)[number];

export const AVAILABILITY_STATUSES = ['AVAILABLE', 'OPEN_TO_WORK', 'NOT_AVAILABLE'] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

export const STORAGE_PROVIDERS = ['R2', 'LOCAL'] as const;
export type StorageProvider = (typeof STORAGE_PROVIDERS)[number];

export const FONT_FAMILIES = ['Manrope', 'Inter'] as const;
export type FontFamily = (typeof FONT_FAMILIES)[number];

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
] as const;

export const ALLOWED_FILE_MIME_TYPES = [
  ...ALLOWED_IMAGE_MIME_TYPES,
  'application/pdf',
  'application/zip',
  'application/x-zip-compressed',
  'application/octet-stream',
  'application/json',
  'text/plain',
  'text/csv',
  'video/mp4',
  'video/webm',
] as const;

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;
export const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024;

export const SOCIAL_ICON_KEYS = [
  'github',
  'linkedin',
  'twitter',
  'telegram',
  'instagram',
  'youtube',
  'dribbble',
  'globe',
  'mail',
  'link',
] as const;
export type SocialIconKey = (typeof SOCIAL_ICON_KEYS)[number];

export const DEFAULT_PAGE_SIZE = 12;
export const MAX_PAGE_SIZE = 60;

export const API_PREFIX = '/api/v1';

export const DOWNLOAD_PROVIDER_HINTS: Record<DownloadProvider, string> = {
  R2: 'Object key inside the configured Cloudflare R2 bucket, e.g. apps/my-app/setup-1.0.0.exe',
  GOOGLE_DRIVE: 'Shared link, e.g. https://drive.google.com/file/d/FILE_ID/view?usp=sharing',
  GITHUB_RELEASES: 'Release or asset URL, e.g. https://github.com/owner/repo/releases/download/v1.0.0/app.exe',
  DROPBOX: 'Shared link, e.g. https://www.dropbox.com/s/xxxx/app.zip?dl=0',
  CUSTOM_URL: 'Direct HTTPS download URL',
};

export const AUDIT_ACTIONS = [
  'auth.login',
  'auth.login_failed',
  'auth.logout',
  'auth.setup',
  'create',
  'update',
  'delete',
  'restore',
  'publish',
  'unpublish',
  'upload',
  'seed',
] as const;
