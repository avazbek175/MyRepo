import type { Request } from 'express';
import { cleanSearch, paginationMeta, parsePagination } from '../utils/http.js';
import { notFound } from '../utils/errors.js';
import { auditFromReq } from './audit.service.js';

interface CrudDelegate {
  findMany(args?: any): Promise<any[]>;
  count(args?: any): Promise<number>;
  findUnique(args: any): Promise<any | null>;
  create(args: any): Promise<any>;
  update(args: any): Promise<any>;
  delete(args: any): Promise<any>;
}

export interface CrudOptions {
  /** Audit entity type, e.g. "skill" */
  entity: string;
  delegate: CrudDelegate;
  searchFields?: string[];
  allowedOrderFields?: string[];
  defaultOrderBy?: any;
  include?: any;
  /** Extra filter derived from the request query (e.g. category kind) */
  listWhere?: (req: Request) => Record<string, unknown>;
  mapCreate?: (data: any) => any;
  mapUpdate?: (data: any) => any;
  mapRow?: (row: any) => any;
  /** Optional hooks that may throw AppError (e.g. uniqueness checks) */
  beforeCreate?: (data: any) => Promise<void> | void;
  beforeUpdate?: (id: string, data: any, existing: any) => Promise<void> | void;
  beforeDelete?: (existing: any) => Promise<void> | void;
  /** Replaces generic Prisma delete (e.g. storage cleanup) */
  remove?: (id: string) => Promise<void>;
  labelField?: string;
}

function summarize(action: string, entity: string, row: any, labelField: string): string {
  const label = row && typeof row === 'object' ? (row[labelField] ?? row.name ?? row.title ?? row.label ?? row.id) : '';
  return `${action} ${entity}${label ? ` "${String(label).slice(0, 80)}"` : ''}`;
}

/**
 * Generic, fully validated CRUD handlers backed by a Prisma delegate.
 * Used for straightforward content entities; complex modules (projects,
 * applications, blog, media) have dedicated services.
 */
export function createCrud(options: CrudOptions) {
  const {
    entity,
    delegate,
    searchFields = [],
    allowedOrderFields = [],
    defaultOrderBy = { createdAt: 'desc' },
    include,
    listWhere,
    mapCreate,
    mapUpdate,
    mapRow,
    beforeCreate,
    beforeUpdate,
    beforeDelete,
    remove,
    labelField = 'name',
  } = options;

  const present = (row: any) => (mapRow ? mapRow(row) : row);

  async function list(req: Request) {
    const query = req.query as Record<string, unknown>;
    const { page, limit, skip, take } = parsePagination(query, 20, 100);
    const search = cleanSearch(query.search);
    const where: Record<string, unknown> = { ...(listWhere ? listWhere(req) : {}) };

    if (search && searchFields.length > 0) {
      where.OR = searchFields.map((field) => ({ [field]: { contains: search, mode: 'insensitive' } }));
    }

    let orderBy: any = defaultOrderBy;
    const sort = typeof query.sort === 'string' ? query.sort : undefined;
    if (sort && allowedOrderFields.includes(sort)) {
      orderBy = { [sort]: query.order === 'desc' ? 'desc' : 'asc' };
    }

    const [items, total] = await Promise.all([
      delegate.findMany({ where, orderBy, skip, take, ...(include ? { include } : {}) }),
      delegate.count({ where }),
    ]);

    return { items: items.map(present), pagination: paginationMeta(total, page, limit) };
  }

  async function get(req: Request) {
    const { id } = req.params as { id: string };
    const row = await delegate.findUnique({ where: { id }, ...(include ? { include } : {}) });
    if (!row) throw notFound(`${entity} not found`);
    return present(row);
  }

  async function create(req: Request) {
    const body = mapCreate ? mapCreate(req.body) : { ...(req.body as Record<string, unknown>) };
    if (beforeCreate) await beforeCreate(body);
    const row = await delegate.create({ data: body, ...(include ? { include } : {}) });
    await auditFromReq(req, {
      action: 'create',
      entityType: entity,
      entityId: row?.id ?? null,
      summary: summarize('Created', entity, row, labelField),
    });
    return present(row);
  }

  async function update(req: Request) {
    const { id } = req.params as { id: string };
    const existing = await delegate.findUnique({ where: { id } });
    if (!existing) throw notFound(`${entity} not found`);
    const body = mapUpdate ? mapUpdate(req.body) : { ...(req.body as Record<string, unknown>) };
    if (beforeUpdate) await beforeUpdate(id, body, existing);
    const row = await delegate.update({ where: { id }, data: body, ...(include ? { include } : {}) });
    await auditFromReq(req, {
      action: 'update',
      entityType: entity,
      entityId: id,
      summary: summarize('Updated', entity, row, labelField),
    });
    return present(row);
  }

  async function destroy(req: Request) {
    const { id } = req.params as { id: string };
    const existing = await delegate.findUnique({ where: { id } });
    if (!existing) throw notFound(`${entity} not found`);
    if (beforeDelete) await beforeDelete(existing);
    if (remove) {
      await remove(id);
    } else {
      await delegate.delete({ where: { id } });
    }
    await auditFromReq(req, {
      action: 'delete',
      entityType: entity,
      entityId: id,
      summary: summarize('Deleted', entity, existing, labelField),
    });
  }

  return { list, get, create, update, destroy };
}
