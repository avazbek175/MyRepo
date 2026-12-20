import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import crypto from 'node:crypto';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { isValidR2Key } from '@portfolio/shared';
import { env } from '../config/env.js';
import { AppError, unprocessable } from '../utils/errors.js';

let s3Client: S3Client | null = null;

function getR2Client(): S3Client {
  if (env.storageDriver !== 'r2') {
    throw unprocessable('Cloudflare R2 storage is not configured');
  }
  if (!s3Client) {
    s3Client = new S3Client({
      region: 'auto',
      endpoint: env.R2_ENDPOINT || `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID as string,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY as string,
      },
    });
  }
  return s3Client;
}

function resolveLocalPath(key: string): string {
  if (!isValidR2Key(key)) throw new AppError(400, 'INVALID_KEY', 'Invalid storage key');
  const target = path.resolve(env.localUploadDir, key);
  const base = path.resolve(env.localUploadDir);
  // Defence in depth against path traversal.
  if (!target.startsWith(base + path.sep) && target !== base) {
    throw new AppError(400, 'INVALID_KEY', 'Invalid storage key');
  }
  return target;
}

export function buildStorageKey(folder: string, extension: string): string {
  const safeFolder = folder.replace(/[^a-z0-9/_-]/gi, '').replace(/\/{2,}/g, '/').slice(0, 60) || 'media';
  const safeExt = extension.replace(/^\.+/, '').replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 10);
  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${safeFolder}/${yyyy}/${mm}/${crypto.randomUUID()}${safeExt ? `.${safeExt}` : ''}`;
}

export async function putObject(key: string, body: Buffer, contentType: string): Promise<void> {
  if (!isValidR2Key(key)) throw new AppError(400, 'INVALID_KEY', 'Invalid storage key');
  if (env.storageDriver === 'r2') {
    await getR2Client().send(
      new PutObjectCommand({
        Bucket: env.R2_BUCKET,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
    return;
  }
  const target = resolveLocalPath(key);
  await fs.promises.mkdir(path.dirname(target), { recursive: true });
  await fs.promises.writeFile(target, body);
}

export async function deleteObject(key: string): Promise<void> {
  if (!isValidR2Key(key)) throw new AppError(400, 'INVALID_KEY', 'Invalid storage key');
  if (env.storageDriver === 'r2') {
    await getR2Client().send(new DeleteObjectCommand({ Bucket: env.R2_BUCKET, Key: key }));
    return;
  }
  const target = resolveLocalPath(key);
  try {
    await fs.promises.unlink(target);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

export async function objectExists(key: string): Promise<boolean> {
  if (!isValidR2Key(key)) return false;
  if (env.storageDriver === 'r2') {
    try {
      await getR2Client().send(new HeadObjectCommand({ Bucket: env.R2_BUCKET, Key: key }));
      return true;
    } catch {
      return false;
    }
  }
  try {
    await fs.promises.access(resolveLocalPath(key), fs.constants.R_OK);
    return true;
  } catch {
    return false;
  }
}

export async function getSignedDownloadUrl(
  key: string,
  options: { expiresIn?: number; filename?: string } = {},
): Promise<string> {
  if (env.storageDriver !== 'r2') {
    throw unprocessable('Cloudflare R2 storage is not configured on this server');
  }
  if (!isValidR2Key(key)) throw unprocessable('Invalid R2 object key');
  const command = new GetObjectCommand({
    Bucket: env.R2_BUCKET,
    Key: key,
    ...(options.filename
      ? { ResponseContentDisposition: `attachment; filename="${options.filename.replace(/["\\\r\n]/g, '_')}"` }
      : {}),
  });
  return getSignedUrl(getR2Client(), command, { expiresIn: options.expiresIn ?? 300 });
}

export function publicUrlFor(key: string): string | null {
  if (env.storageDriver === 'r2' && env.R2_PUBLIC_URL) {
    return `${env.R2_PUBLIC_URL.replace(/\/+$/, '')}/${key}`;
  }
  return null;
}

export async function getObjectStream(key: string): Promise<{
  body: Readable;
  contentType?: string;
  contentLength?: number;
} | null> {
  if (!isValidR2Key(key)) return null;
  if (env.storageDriver === 'r2') {
    try {
      const response = await getR2Client().send(new GetObjectCommand({ Bucket: env.R2_BUCKET, Key: key }));
      if (!response.Body) return null;
      return {
        body: response.Body as Readable,
        contentType: response.ContentType,
        contentLength: response.ContentLength,
      };
    } catch (error) {
      if ((error as { name?: string }).name === 'NoSuchKey') return null;
      throw error;
    }
  }
  try {
    const target = resolveLocalPath(key);
    const stat = await fs.promises.stat(target);
    return { body: fs.createReadStream(target), contentLength: stat.size };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export function storageInfo() {
  return {
    driver: env.storageDriver,
    r2Configured: env.storageDriver === 'r2',
    publicBaseUrl: env.R2_PUBLIC_URL ?? null,
  };
}
