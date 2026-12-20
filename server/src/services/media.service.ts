import crypto from 'node:crypto';
import path from 'node:path';
import type { MediaFile } from '@prisma/client';
import {
  ALLOWED_FILE_MIME_TYPES,
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
} from '@portfolio/shared';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError, badRequest, conflict, notFound } from '../utils/errors.js';
import {
  putObject,
  deleteObject,
  getObjectStream,
  buildStorageKey,
  publicUrlFor,
} from './storage.service.js';

/** Extension → canonical MIME type allowlist. Anything not listed is rejected. */
const EXTENSION_MIME_MAP: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
  '.json': 'application/json',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

/** Detects the real file type from magic bytes. Returns null when unknown. */
export function detectMimeType(buffer: Buffer): string | null {
  if (buffer.length < 2) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return 'image/jpeg';
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
  ) {
    return 'image/png';
  }
  if (buffer.subarray(0, 4).toString('ascii') === 'GIF8') return 'image/gif';
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  if (buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (brand === 'avif' || brand === 'avis') return 'image/avif';
    if (
      ['isom', 'iso2', 'mp41', 'mp42', 'M4V ', 'avc1', 'qt  '].includes(brand)
    ) {
      return 'video/mp4';
    }
  }
  if (
    buffer.length >= 5 &&
    buffer.subarray(0, 5).toString('latin1') === '%PDF-'
  ) {
    return 'application/pdf';
  }
  if (
    buffer.subarray(0, 2).toString('ascii') === 'PK' ||
    buffer.subarray(0, 2).toString('ascii') === 'KP'
  ) {
    return 'application/zip';
  }
  if (
    buffer.length >= 4 &&
    buffer.subarray(0, 4).toString('hex') === '1a45dfa3'
  ) {
    return 'video/webm';
  }
  return null;
}

function readPngDimensions(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.length < 24) return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function readGifDimensions(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.length < 10) return null;
  return { width: buffer.readUInt16LE(6), height: buffer.readUInt16LE(8) };
}

function readJpegDimensions(buffer: Buffer): { width: number; height: number } | null {
  let offset = 2;
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buffer[offset + 1];
    if (marker === undefined) break;
    if (
      [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]
        .includes(marker)
    ) {
      return {
        height: buffer.readUInt16BE(offset + 5),
        width: buffer.readUInt16BE(offset + 7),
      };
    }
    const length = buffer.readUInt16BE(offset + 2);
    if (length < 2) break;
    offset += 2 + length;
  }
  return null;
}

function readImageDimensions(
  buffer: Buffer,
  mime: string
): { width: number; height: number } | null {
  if (mime === 'image/png') return readPngDimensions(buffer);
  if (mime === 'image/gif') return readGifDimensions(buffer);
  if (mime === 'image/jpeg') return readJpegDimensions(buffer);
  return null;
}

/**
 * Validates an uploaded file against its declared MIME, extension and actual
 * magic bytes. Rejects SVGs, executables, mismatched types and oversized images.
 */
export function validateUpload(file: {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}): { mimeType: string; extension: string } {
  if (!file.buffer || file.buffer.length === 0) {
    throw badRequest('The uploaded file is empty');
  }
  if (file.size > env.MAX_UPLOAD_SIZE_MB * 1024 * 1024) {
    throw badRequest(
      `File is too large. Maximum allowed size is ${env.MAX_UPLOAD_SIZE_MB} MB`
    );
  }

  const extension = path.extname(file.originalname).toLowerCase();
  if (!extension || !(extension in EXTENSION_MIME_MAP)) {
    throw badRequest(`File type "${extension || 'unknown'}" is not allowed`);
  }
  const expectedMime = EXTENSION_MIME_MAP[extension] as string;
  const declared = file.mimetype.toLowerCase();
  const detected = detectMimeType(file.buffer);

  let actualMime: string;
  if (detected) {
    const compatibleDeclared =
      declared === detected ||
      (declared === 'application/octet-stream' &&
        ALLOWED_FILE_MIME_TYPES.includes(detected as never)) ||
      (detected === 'application/zip' && declared === 'application/x-zip-compressed');
    if (expectedMime !== detected || !compatibleDeclared) {
      throw badRequest('File content does not match its extension or declared type');
    }
    actualMime = detected;
  } else if (['text/plain', 'text/csv', 'application/json'].includes(expectedMime)) {
    if (expectedMime !== declared)
      throw badRequest('File content does not match its declared type');
    if (file.buffer.includes(0)) throw badRequest('Binary content is not allowed for text files');
    if (file.buffer.length > 2 * 1024 * 1024)
      throw badRequest('Text/JSON files must be 2 MB or smaller');
    actualMime = expectedMime;
  } else {
    throw badRequest(
      'Could not verify the file type. The file may be corrupted or disguised.'
    );
  }

  const isImage = (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(actualMime);
  if (isImage && file.size > MAX_IMAGE_SIZE_BYTES) {
    throw badRequest('Images must be 10 MB or smaller');
  }
  if (!(ALLOWED_FILE_MIME_TYPES as readonly string[]).includes(actualMime)) {
    throw badRequest('This file type is not allowed');
  }

  return { mimeType: actualMime, extension };
}

export function mediaUrl(media: Pick<MediaFile, 'id' | 'url' | 'storageProvider'>): string {
  // Telegram media is stored in a Telegram chat and must always be streamed
  // through the authenticated-free backend proxy rather than exposing file_id.
  if (media.storageProvider === 'TELEGRAM') return `/api/v1/media/${media.id}/raw`;
  return media.url || `/api/v1/media/${media.id}/raw`;
}

export function toMediaDto(media: MediaFile) {
  return {
    id: media.id,
    filename: media.filename,
    originalName: media.originalName,
    mimeType: media.mimeType,
    size: media.size,
    width: media.width,
    height: media.height,
    url: mediaUrl(media),
    storageProvider: media.storageProvider,
    altText: media.altText,
    title: media.title,
    folder: media.folder,
    createdAt: media.createdAt,
    updatedAt: media.updatedAt,
  };
}

interface TelegramDocument {
  file_id: string;
  file_unique_id: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
}

interface TelegramSendDocumentResponse {
  ok: boolean;
  result?: {
    message_id: number;
    document?: TelegramDocument;
  };
  description?: string;
  error_code?: number;
}

interface TelegramGetFileResponse {
  ok: boolean;
  result?: { file_path?: string; file_size?: number };
  description?: string;
  error_code?: number;
}

/** Extracts Telegram's human-readable error description without leaking request data. */
function telegramErrorDescription(raw: string): string {
  if (!raw) return 'empty response from Telegram';
  try {
    const parsed = JSON.parse(raw) as { description?: string; error_code?: number };
    if (parsed.description) {
      return parsed.error_code ? `${parsed.error_code}: ${parsed.description}` : parsed.description;
    }
  } catch {
    /* fall through to raw text */
  }
  return raw.slice(0, 300);
}

/**
 * Uploads a file and creates a MediaFile record.
 * Supports R2, local disk, and Telegram storage drivers.
 * For Telegram: sends the exact original file as a document (no recompression),
 * downloads it back, verifies SHA-256 identity, and stores metadata in PostgreSQL.
 */
export async function uploadMedia(
  file: { buffer: Buffer; mimetype: string; originalname: string; size: number },
  meta: { altText?: string | null; title?: string | null; folder?: string | null },
  adminId: string
) {
  const { mimeType, extension } = validateUpload(file);
  const folder = meta.folder?.trim() || 'media';

  // Check storage driver
  const isTelegram = env.storageDriver === 'telegram';

  if (isTelegram) {
    const token = env.TELEGRAM_BOT_TOKEN;
    const chatId = env.TELEGRAM_MEDIA_CHAT_ID;
    if (!token) {
      throw new AppError(
        500,
        'STORAGE_MISCONFIGURED',
        'Telegram storage is not configured: TELEGRAM_BOT_TOKEN is missing'
      );
    }
    if (!chatId) {
      throw new AppError(
        500,
        'STORAGE_MISCONFIGURED',
        'Telegram storage is not configured: TELEGRAM_MEDIA_CHAT_ID is missing'
      );
    }

    // Bot API sendDocument accepts files up to 50 MB.
    const MAX_TELEGRAM_FILE_SIZE = 50 * 1024 * 1024;
    if (file.buffer.length > MAX_TELEGRAM_FILE_SIZE) {
      throw badRequest(
        `File is too large for Telegram upload (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum is 50 MB.`
      );
    }

    const apiBase = `https://api.telegram.org/bot${token}`;
    const formData = new FormData();
    formData.append('chat_id', chatId);
    formData.append(
      'document',
      new Blob([file.buffer], { type: mimeType }),
      path.basename(file.originalname) || `upload${extension}`
    );
    formData.append('disable_notification', 'true');

    // Stage 1: sendDocument — Telegram keeps documents byte-for-byte, unlike
    // sendPhoto which transcodes/resizes images (e.g. PNG -> JPEG).
    let telegramResponse: Response;
    try {
      telegramResponse = await fetch(`${apiBase}/sendDocument`, {
        method: 'POST',
        body: formData,
      });
    } catch {
      throw new AppError(
        502,
        'TELEGRAM_UPLOAD_FAILED',
        'Telegram upload failed at sendDocument: Telegram API is unreachable'
      );
    }

    if (!telegramResponse.ok) {
      const errorText = await telegramResponse.text().catch(() => '');
      throw new AppError(
        502,
        'TELEGRAM_UPLOAD_FAILED',
        `Telegram upload failed at sendDocument (HTTP ${telegramResponse.status}): ${telegramErrorDescription(errorText)}`
      );
    }

    const telegramData = (await telegramResponse.json().catch(() => null)) as TelegramSendDocumentResponse | null;
    const result = telegramData?.result;
    if (!telegramData?.ok || !result) {
      throw new AppError(
        502,
        'TELEGRAM_UPLOAD_FAILED',
        `Telegram upload failed at sendDocument: ${telegramData?.description ?? 'Telegram returned an invalid response'}`
      );
    }

    const document = result.document;
    if (!document?.file_id) {
      throw new AppError(
        502,
        'TELEGRAM_UPLOAD_FAILED',
        'Telegram upload failed at sendDocument: response did not include a document file_id'
      );
    }

    // Stage 2: getFile — resolve the Telegram file path for the stored document.
    let fileInfoResponse: Response;
    try {
      fileInfoResponse = await fetch(
        `${apiBase}/getFile?file_id=${encodeURIComponent(document.file_id)}`
      );
    } catch {
      throw new AppError(
        502,
        'TELEGRAM_UPLOAD_FAILED',
        'Telegram upload failed at getFile: Telegram API is unreachable'
      );
    }
    if (!fileInfoResponse.ok) {
      const errorText = await fileInfoResponse.text().catch(() => '');
      throw new AppError(
        502,
        'TELEGRAM_UPLOAD_FAILED',
        `Telegram upload failed at getFile (HTTP ${fileInfoResponse.status}): ${telegramErrorDescription(errorText)}`
      );
    }

    const fileInfoData = (await fileInfoResponse.json().catch(() => null)) as TelegramGetFileResponse | null;
    if (!fileInfoData?.ok || !fileInfoData.result?.file_path) {
      throw new AppError(
        502,
        'TELEGRAM_UPLOAD_FAILED',
        `Telegram upload failed at getFile: ${fileInfoData?.description ?? 'file path is missing'}`
      );
    }

    // Stage 3: download — fetch the stored bytes from Telegram's file server.
    const filePath = fileInfoData.result.file_path;
    let downloadResponse: Response;
    try {
      downloadResponse = await fetch(
        `https://api.telegram.org/file/bot${token}/${filePath}`
      );
    } catch {
      throw new AppError(
        502,
        'TELEGRAM_UPLOAD_FAILED',
        'Telegram upload failed at download: Telegram file server is unreachable'
      );
    }
    if (!downloadResponse.ok) {
      throw new AppError(
        502,
        'TELEGRAM_UPLOAD_FAILED',
        `Telegram upload failed at download (HTTP ${downloadResponse.status})`
      );
    }

    const fileBufferBuf = Buffer.from(await downloadResponse.arrayBuffer());
    if (fileBufferBuf.length === 0) {
      throw new AppError(
        502,
        'TELEGRAM_UPLOAD_FAILED',
        'Telegram upload failed at download: Telegram returned an empty file'
      );
    }

    // Verify that Telegram stored exactly the bytes we received from the client.
    // Never persist a media record if the remote copy differs from the original.
    const originalHash = crypto.createHash('sha256').update(file.buffer).digest('hex');
    const storedHash = crypto.createHash('sha256').update(fileBufferBuf).digest('hex');
    if (originalHash !== storedHash) {
      throw new AppError(
        502,
        'TELEGRAM_INTEGRITY_FAILED',
        'Telegram stored a different file than the one uploaded (SHA-256 mismatch)'
      );
    }

    const deliveredMime = detectMimeType(fileBufferBuf) ?? mimeType;
    const dimensions = deliveredMime.startsWith('image/')
      ? readImageDimensions(fileBufferBuf, deliveredMime)
      : null;

    // Stage 4: persist the Telegram metadata in PostgreSQL. Delivery goes
    // through /api/v1/media/:id/raw and never exposes the file_id or bot token.
    const created = await prisma.mediaFile.create({
      data: {
        filename: file.originalname,
        originalName: file.originalname,
        mimeType: deliveredMime,
        size: fileBufferBuf.length,
        width: dimensions?.width ?? null,
        height: dimensions?.height ?? null,
        // Store the file_id as the reference; delivery goes through /api/v1/media/:id/raw
        url: document.file_id,
        storageProvider: 'TELEGRAM' as const,
        storageKey: `telegram/${crypto.randomUUID()}`,
        telegramFileId: document.file_id,
        telegramUniqueFileId: document.file_unique_id ?? null,
        telegramChatId: chatId,
        telegramMessageId: result.message_id,
        altText: meta.altText?.trim() || null,
        title: meta.title?.trim() || null,
        folder: folder.trim() || 'telegram',
        uploadedById: adminId,
      },
    });

    return toMediaDto(created);
  }

  // R2/local storage path (existing behavior)
  const storageKey = buildStorageKey(folder, extension);

  await putObject(storageKey, file.buffer, mimeType);

  const dimensions = mimeType.startsWith('image/')
    ? readImageDimensions(file.buffer, mimeType)
    : null;
  try {
    const created = await prisma.mediaFile.create({
      data: {
        filename: path.basename(storageKey),
        originalName: path.basename(file.originalname).slice(0, 200),
        mimeType,
        size: file.buffer.length,
        width: dimensions?.width ?? null,
        height: dimensions?.height ?? null,
        url: publicUrlFor(storageKey),
        storageProvider: env.storageDriver === 'r2' ? 'R2' : 'LOCAL',
        storageKey,
        altText: meta.altText?.trim() || null,
        title: meta.title?.trim() || null,
        folder: folder.slice(0, 60),
        uploadedById: adminId,
      },
    });
    return toMediaDto(created);
  } catch (error) {
    await deleteObject(storageKey).catch(() => undefined);
    throw error;
  }
}

/** Finds places where the given media URL is referenced in content tables. */
export async function findMediaUsage(url: string, mediaId: string): Promise<string[]> {
  const candidateUrls = [url, `/api/v1/media/${mediaId}/raw`];
  const usages: string[] = [];

  const [projects, projectImages, apps, posts, certs, settings, seo] = await Promise.all([
    prisma.project.count({
      where: { OR: candidateUrls.map((u) => ({ coverImageUrl: u })) },
    }),
    prisma.projectImage.count({ where: { OR: candidateUrls.map((u) => ({ url: u })) } }),
    prisma.application.count({
      where: {
        OR: candidateUrls.flatMap((u) => [
          { logoUrl: u },
          { promoImageUrl: u },
          { screenshots: { has: u } },
        ]),
      },
    }),
    prisma.blogPost.count({ where: { OR: candidateUrls.map((u) => ({ coverImageUrl: u })) } }),
    prisma.certificate.count({ where: { OR: candidateUrls.map((u) => ({ imageUrl: u })) } }),
    prisma.siteSetting.count({
      where: {
        OR: candidateUrls.flatMap((u) => [
          { logoUrl: u },
          { faviconUrl: u },
          { profileImageUrl: u },
          { resumeUrl: u },
          { ogImageUrl: u },
        ]),
      },
    }),
    prisma.pageSeo.count({ where: { OR: candidateUrls.map((u) => ({ ogImageUrl: u })) } }),
  ]);

  if (projects > 0) usages.push(`projects (${projects})`);
  if (projectImages > 0) usages.push(`project gallery images (${projectImages})`);
  if (apps > 0) usages.push(`applications (${apps})`);
  if (posts > 0) usages.push(`blog posts (${posts})`);
  if (certs > 0) usages.push(`certificates (${certs})`);
  if (settings > 0) usages.push('site settings');
  if (seo > 0) usages.push('SEO settings');

  return usages;
}

/**
 * Deletes a media record and its associated storage.
 */
export async function deleteMedia(id: string, force: boolean = false): Promise<void> {
  const media = await prisma.mediaFile.findUnique({ where: { id } });
  if (!media) throw notFound('Media file not found');

  // Check usage references
  const usages = await findMediaUsage(media.url || '', media.id);
  if (usages.length > 0 && !force) {
    throw conflict(
      'This file is still in use. Remove it from the content below or confirm a forced delete.',
      { usages }
    );
  }

  // Remove the stored object for LOCAL/R2 before deleting the database row.
  // Telegram messages are retained in the Telegram group; only the DB record is removed.
  if (media.storageProvider !== 'TELEGRAM' && media.storageKey) {
    await deleteObject(media.storageKey);
  }

  await prisma.mediaFile.delete({ where: { id } });
}

export type MediaStreamResult =
  | { type: 'redirect'; redirectUrl: string; media: MediaFile }
  | {
      type: 'stream';
      object: { body: NodeJS.ReadableStream; contentType?: string; contentLength?: number } | null;
      media: MediaFile;
    };

/**
 * Resolves how a media record should be delivered.
 * - Telegram: returns a stream marker (object: null) so the route can proxy from Telegram.
 * - R2 with a public URL: returns a redirect.
 * - R2/local: returns a readable stream from the storage driver.
 */
export async function getMediaStream(id: string): Promise<MediaStreamResult> {
  const media = await prisma.mediaFile.findUnique({ where: { id } });
  if (!media) throw notFound('Media file not found');

  // Telegram media always goes through the backend proxy (never expose file_id).
  if (media.storageProvider === 'TELEGRAM') {
    return { type: 'stream', object: null, media };
  }

  if (media.url && env.storageDriver === 'r2') {
    return { type: 'redirect', redirectUrl: media.url, media };
  }

  const object = await getObjectStream(media.storageKey);
  if (!object) throw notFound('Stored file is missing');

  return { type: 'stream', object, media };
}