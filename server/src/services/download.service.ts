import type { DownloadProvider } from '@prisma/client';
import {
  buildGoogleDriveDownloadUrl,
  extractGoogleDriveFileId,
  isGitHubReleaseUrl,
  isValidR2Key,
  normalizeDropboxUrl,
  validateDownloadSourceUrl,
} from '@portfolio/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { unprocessable } from '../utils/errors.js';
import { getSignedDownloadUrl, objectExists } from './storage.service.js';

export type CheckStatus = 'OK' | 'ERROR' | 'UNKNOWN';

export interface SourceCheckResult {
  status: CheckStatus;
  message: string;
}

export interface DownloadSourceLike {
  provider: DownloadProvider;
  url: string;
  label?: string;
}

const PROBE_TIMEOUT_MS = 5000;
const MAX_INSPECT_CHARS = 12_000;

interface ProbeResult {
  networkError: boolean;
  errorMessage?: string;
  status?: number;
  contentType?: string;
  finalUrl?: string;
  bodySnippet?: string;
}

async function probeUrl(url: string, timeoutMs = PROBE_TIMEOUT_MS): Promise<ProbeResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        // Identify ourselves honestly; never pretend to be a browser to bypass restrictions.
        'User-Agent': 'PortfolioPlatform-DownloadChecker/1.0',
        Accept: '*/*',
      },
    });
    const contentType = response.headers.get('content-type') ?? '';
    let bodySnippet: string | undefined;
    if (contentType.includes('text/html') || contentType.includes('application/json')) {
      try {
        const text = await response.text();
        bodySnippet = text.slice(0, MAX_INSPECT_CHARS);
      } catch {
        bodySnippet = undefined;
      }
    } else {
      await response.body?.cancel().catch(() => undefined);
    }
    return {
      networkError: false,
      status: response.status,
      contentType,
      finalUrl: response.url || url,
      bodySnippet,
    };
  } catch (error) {
    return {
      networkError: true,
      errorMessage: error instanceof Error ? error.message : 'Network request failed',
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Interprets an HTML page returned by Google Drive in place of the actual file. */
function interpretGoogleDriveHtml(html: string): { status: CheckStatus; message: string } {
  const text = html.toLowerCase();
  if (text.includes('quota exceeded') || text.includes('too many users have viewed or downloaded')) {
    return {
      status: 'ERROR',
      message: 'Google Drive reports that the download quota for this file has been exceeded. Try again later or use another mirror.',
    };
  }
  if (
    text.includes('request access') ||
    text.includes('you need permission') ||
    text.includes('sign in') ||
    text.includes('accounts.google.com')
  ) {
    return {
      status: 'ERROR',
      message: 'This Google Drive file is not shared publicly. Set link sharing to "Anyone with the link" and try again.',
    };
  }
  if (text.includes("can't open") || text.includes('file not found') || text.includes('does not exist')) {
    return { status: 'ERROR', message: 'Google Drive says the file does not exist or was removed.' };
  }
  return {
    status: 'UNKNOWN',
    message:
      'Google Drive returned a web page instead of the file. Large files may need confirmation in a browser, or the link is not a direct download link.',
  };
}

async function checkGoogleDrive(url: string): Promise<SourceCheckResult> {
  const fileId = extractGoogleDriveFileId(url);
  if (!fileId) return { status: 'ERROR', message: 'Could not extract a Google Drive file ID from this link.' };
  const direct = buildGoogleDriveDownloadUrl(fileId);
  const probe = await probeUrl(direct);
  if (probe.networkError) {
    return { status: 'UNKNOWN', message: `Could not reach Google Drive from the server (${probe.errorMessage ?? 'network error'}).` };
  }
  if (probe.status === 404) return { status: 'ERROR', message: 'Google Drive file not found (404). Check the link.' };
  if (probe.status === 401 || probe.status === 403) {
    return { status: 'ERROR', message: 'Google Drive denied access. Make sure the file is shared publicly.' };
  }
  if (probe.status && probe.status >= 400) {
    return { status: 'ERROR', message: `Google Drive returned HTTP ${probe.status}.` };
  }
  if (probe.contentType?.includes('text/html')) {
    return interpretGoogleDriveHtml(probe.bodySnippet ?? '');
  }
  return { status: 'OK', message: 'Google Drive file is reachable and returns file content.' };
}

async function checkDropbox(url: string): Promise<SourceCheckResult> {
  const normalized = normalizeDropboxUrl(url);
  if (!normalized) return { status: 'ERROR', message: 'Not a valid Dropbox shared link.' };
  const probe = await probeUrl(normalized);
  if (probe.networkError) {
    return { status: 'UNKNOWN', message: `Could not reach Dropbox from the server (${probe.errorMessage ?? 'network error'}).` };
  }
  if (probe.status === 404 || probe.status === 410) {
    return { status: 'ERROR', message: 'Dropbox file not found or the shared link was revoked.' };
  }
  if (probe.status === 401 || probe.status === 403) {
    return { status: 'ERROR', message: 'Dropbox denied access to this link.' };
  }
  if (probe.status && probe.status >= 400) return { status: 'ERROR', message: `Dropbox returned HTTP ${probe.status}.` };
  if (probe.contentType?.includes('text/html')) {
    return {
      status: 'UNKNOWN',
      message: 'Dropbox returned an HTML page instead of the file. The link may point to a preview page rather than a shared file.',
    };
  }
  return { status: 'OK', message: 'Dropbox link resolves to a downloadable file.' };
}

async function checkGitHubRelease(url: string): Promise<SourceCheckResult> {
  if (!isGitHubReleaseUrl(url)) {
    return { status: 'ERROR', message: 'Enter a GitHub Releases URL (https://github.com/owner/repo/releases/...).' };
  }
  const probe = await probeUrl(url);
  if (probe.networkError) {
    return { status: 'UNKNOWN', message: `Could not reach GitHub from the server (${probe.errorMessage ?? 'network error'}).` };
  }
  if (probe.status === 404) return { status: 'ERROR', message: 'GitHub release or asset not found (404).' };
  if (probe.status === 403) {
    return { status: 'UNKNOWN', message: 'GitHub refused the check (possibly rate limiting). Try again later.' };
  }
  if (probe.status && probe.status >= 400) return { status: 'ERROR', message: `GitHub returned HTTP ${probe.status}.` };
  return { status: 'OK', message: 'GitHub release asset is reachable.' };
}

async function checkCustomUrl(url: string): Promise<SourceCheckResult> {
  const probe = await probeUrl(url);
  if (probe.networkError) {
    return { status: 'UNKNOWN', message: `Could not reach the URL from the server (${probe.errorMessage ?? 'network error'}).` };
  }
  if (probe.status === 404 || probe.status === 410) {
    return { status: 'ERROR', message: `The download URL returned HTTP ${probe.status}.` };
  }
  if (probe.status === 401 || probe.status === 403) {
    return { status: 'ERROR', message: 'The URL requires authorisation or is not publicly accessible.' };
  }
  if (probe.status && probe.status >= 400) {
    return { status: 'ERROR', message: `The download URL returned HTTP ${probe.status}.` };
  }
  if (probe.contentType?.includes('text/html')) {
    return {
      status: 'UNKNOWN',
      message: 'The URL returns an HTML page. Make sure it is a direct download link, not a landing page.',
    };
  }
  return { status: 'OK', message: 'URL responds successfully.' };
}

/** Admin health check for a download source. Performs provider-specific validation. */
export async function checkDownloadSource(source: { provider: DownloadProvider; url: string }): Promise<SourceCheckResult> {
  const validationError = validateDownloadSourceUrl(source.provider, source.url);
  if (validationError) return { status: 'ERROR', message: validationError };

  switch (source.provider) {
    case 'R2': {
      if (env.storageDriver !== 'r2') {
        return { status: 'ERROR', message: 'Cloudflare R2 is not configured on this server (STORAGE_DRIVER is not "r2").' };
      }
      if (!isValidR2Key(source.url)) return { status: 'ERROR', message: 'Invalid R2 object key.' };
      const exists = await objectExists(source.url);
      return exists
        ? { status: 'OK', message: 'Object exists in the configured R2 bucket.' }
        : { status: 'ERROR', message: 'Object not found in the configured R2 bucket.' };
    }
    case 'GOOGLE_DRIVE':
      return checkGoogleDrive(source.url);
    case 'DROPBOX':
      return checkDropbox(source.url);
    case 'GITHUB_RELEASES':
      return checkGitHubRelease(source.url);
    case 'CUSTOM_URL':
      return checkCustomUrl(source.url);
    default:
      return { status: 'ERROR', message: 'Unsupported provider.' };
  }
}

function safeFilename(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  return cleaned.slice(0, 120) || 'download';
}

function filenameFromUrl(url: string): string | undefined {
  try {
    const base = decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).pop() ?? '');
    if (base && /\.[a-z0-9]{2,8}$/i.test(base)) return safeFilename(base);
  } catch {
    // ignore
  }
  return undefined;
}

export interface ResolvedDownload {
  url: string;
  provider: DownloadProvider;
  filename?: string;
  /** true when the URL needs a quick server-side availability pre-check */
  verified: boolean;
}

/**
 * Resolves a download source into a URL the browser can navigate to.
 * External providers are validated; R2 objects are turned into short-lived
 * presigned URLs so bucket credentials never reach the client.
 */
export async function resolveDownloadSource(source: DownloadSourceLike): Promise<ResolvedDownload> {
  const validationError = validateDownloadSourceUrl(source.provider, source.url);
  if (validationError) throw unprocessable(validationError);

  switch (source.provider) {
    case 'R2': {
      if (env.storageDriver !== 'r2') {
        throw unprocessable('This file is hosted on Cloudflare R2, which is not configured on the server. Please use another mirror.');
      }
      if (!(await objectExists(source.url))) {
        throw unprocessable('The file is missing from storage. Please choose another download mirror.');
      }
      const filename = safeFilename(source.url.split('/').pop() ?? 'download');
      const url = await getSignedDownloadUrl(source.url, { expiresIn: 300, filename });
      return { url, provider: 'R2', filename, verified: true };
    }
    case 'GOOGLE_DRIVE': {
      const fileId = extractGoogleDriveFileId(source.url);
      if (!fileId) throw unprocessable('Invalid Google Drive link');
      const direct = buildGoogleDriveDownloadUrl(fileId);
      const probe = await probeUrl(direct, 4000);
      if (probe.networkError) {
        // The server may be network-restricted while the visitor's browser is not.
        logger.warn({ err: probe.errorMessage }, 'Google Drive pre-check skipped: network unreachable');
        return { url: direct, provider: 'GOOGLE_DRIVE', verified: false };
      }
      if (probe.status === 404 || probe.status === 401 || probe.status === 403) {
        throw unprocessable('Google Drive reports this file as unavailable or not shared publicly.');
      }
      if (probe.contentType?.includes('text/html')) {
        const interpretation = interpretGoogleDriveHtml(probe.bodySnippet ?? '');
        if (interpretation.status === 'ERROR') throw unprocessable(interpretation.message);
      }
      return { url: direct, provider: 'GOOGLE_DRIVE', verified: true };
    }
    case 'DROPBOX': {
      const normalized = normalizeDropboxUrl(source.url);
      if (!normalized) throw unprocessable('Invalid Dropbox link');
      return { url: normalized, provider: 'DROPBOX', filename: filenameFromUrl(normalized), verified: false };
    }
    case 'GITHUB_RELEASES':
      return { url: source.url, provider: 'GITHUB_RELEASES', filename: filenameFromUrl(source.url), verified: false };
    case 'CUSTOM_URL':
      return { url: source.url, provider: 'CUSTOM_URL', filename: filenameFromUrl(source.url), verified: false };
    default:
      throw unprocessable('Unsupported download provider');
  }
}
