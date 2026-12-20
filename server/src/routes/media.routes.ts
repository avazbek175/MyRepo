import type { Response } from 'express';
import { Router } from 'express';
import type { MediaFile } from '@prisma/client';
import { idParamSchema } from '@portfolio/shared';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { validate } from '../middleware/validate.js';
import { getMediaStream, toMediaDto } from '../services/media.service.js';
import { asyncHandler } from '../utils/http.js';
import { notFound } from '../utils/errors.js';

export const mediaRouter = Router();

function contentDisposition(media: Pick<MediaFile, 'mimeType' | 'originalName'>): string {
  if (media.mimeType.startsWith('image/')) return 'inline';
  const safeName = (media.originalName || 'download').replace(/["\\\r\n]/g, '_').slice(0, 150);
  return `attachment; filename="${safeName}"`;
}

function setDeliveryHeaders(
  res: Response,
  media: MediaFile,
  contentLength?: number,
): void {
  res.setHeader('Content-Type', media.mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', contentDisposition(media));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.setHeader('Accept-Ranges', 'none');
  res.setHeader('Cache-Control', 'public, max-age=86400, must-revalidate');
  res.setHeader('ETag', `"${media.id}-${media.updatedAt.getTime()}"`);
  if (contentLength !== undefined) {
    res.setHeader('Content-Length', String(contentLength));
  }
}

/**
 * Downloads a Telegram-stored file entirely on the server. The bot token
 * never leaves the backend and is never included in any response body.
 */
async function fetchTelegramBuffer(media: MediaFile): Promise<Buffer> {
  const token = env.TELEGRAM_BOT_TOKEN;
  if (!token || !media.telegramFileId) {
    throw notFound('Telegram media is not available');
  }

  const base = `https://api.telegram.org/bot${token}`;
  const infoResponse = await fetch(
    `${base}/getFile?file_id=${encodeURIComponent(media.telegramFileId)}`,
  );
  const info = (await infoResponse.json().catch(() => null)) as {
    ok?: boolean;
    result?: { file_path?: string };
  } | null;

  if (!infoResponse.ok || !info?.ok || !info.result?.file_path) {
    throw notFound('Telegram file not found');
  }

  const fileResponse = await fetch(
    `https://api.telegram.org/file/bot${token}/${info.result.file_path}`,
  );
  if (!fileResponse.ok) {
    throw notFound('Failed to download file from Telegram');
  }
  return Buffer.from(await fileResponse.arrayBuffer());
}

/** GET /api/v1/media/:id/raw - Public delivery endpoint (local, R2 or Telegram proxy). */
mediaRouter.get(
  '/:id/raw',
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    const result = await getMediaStream(id);

    if (result.type === 'redirect') {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.redirect(302, result.redirectUrl);
      return;
    }

    const { media, object } = result;

    // Telegram media: object is null, so stream it through the backend proxy.
    if (!object) {
      const buffer = await fetchTelegramBuffer(media);
      setDeliveryHeaders(res, media, buffer.length);
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      res.send(buffer);
      return;
    }

    const length = object.contentLength ?? media.size ?? undefined;
    setDeliveryHeaders(res, media, length);

    if (req.method === 'HEAD') {
      (object.body as { destroy?: () => void }).destroy?.();
      res.end();
      return;
    }

    const stream = object.body as NodeJS.ReadableStream & { destroy?: () => void };
    stream.on('error', () => {
      if (!res.headersSent) res.status(502);
      res.end();
    });
    stream.pipe(res as unknown as NodeJS.WritableStream);
  }),
);

/** GET /api/v1/media/:id - Public media metadata. */
mediaRouter.get(
  '/:id',
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    const media = await prisma.mediaFile.findUnique({ where: { id } });
    if (!media) throw notFound('Media file not found');
    res.json(toMediaDto(media));
  }),
);
