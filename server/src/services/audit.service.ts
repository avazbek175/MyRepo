import type { Request } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { logger } from '../config/logger.js';
import { hashIp } from '../utils/crypto.js';

export interface AuditEntry {
  adminId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary?: string;
  metadata?: Prisma.InputJsonValue;
  ip?: string;
}

/** Writes an audit log entry. Never throws — audit failures must not break requests. */
export async function logAudit(entry: AuditEntry): Promise<void> {
  try {
    await prisma.adminAuditLog.create({
      data: {
        adminId: entry.adminId ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        summary: entry.summary ?? null,
        metadata: entry.metadata,
        ipHash: hashIp(entry.ip),
      },
    });
  } catch (error) {
    logger.warn({ err: error }, 'Failed to write audit log');
  }
}

export function auditFromReq(
  req: Request,
  entry: Omit<AuditEntry, 'adminId' | 'ip'> & { adminId?: string | null },
): Promise<void> {
  return logAudit({
    ...entry,
    adminId: entry.adminId ?? req.admin?.id ?? null,
    ip: req.ip,
  });
}
