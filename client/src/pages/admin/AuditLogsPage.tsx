import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Activity, ScrollText, Search, X } from 'lucide-react';
import { AUDIT_ACTIONS } from '@portfolio/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatDateTime, formatRelative, cn } from '@/lib/utils';
import { Badge, EmptyState, PageLoader, Pagination } from '@/components/ui';
import { AdminHeader, AdminQueryError } from '@/components/admin/AdminShell';
import type { AdminUser, AuditLog, Paginated } from '@/types/api';

const ENTITY_TYPES = [
  'project',
  'application',
  'downloadSource',
  'applicationVersion',
  'blogPost',
  'category',
  'skill',
  'experience',
  'education',
  'certificate',
  'media',
  'message',
  'seo',
  'navigation',
  'socialLink',
  'translation',
  'settings',
  'content',
  'admin',
  'session',
] as const;

const ACTION_TONES: Record<string, 'accent' | 'info' | 'success' | 'warn' | 'danger' | 'neutral'> = {
  create: 'success',
  update: 'info',
  delete: 'danger',
  restore: 'warn',
  publish: 'accent',
  unpublish: 'warn',
  upload: 'info',
  seed: 'neutral',
};

function actionTone(action: string): 'accent' | 'info' | 'success' | 'warn' | 'danger' | 'neutral' {
  if (action.startsWith('auth.')) return action === 'auth.login_failed' ? 'danger' : 'accent';
  return ACTION_TONES[action] ?? 'neutral';
}

function actionLabel(action: string): string {
  return action.replace(/_/g, ' ').replace(/\./g, ' · ');
}

export default function AuditLogsPage() {
  const { can } = useAuth();
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [adminId, setAdminId] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput.trim().toLowerCase(), 300);

  const params = useMemo(
    () => ({
      page,
      limit: 30,
      ...(action ? { action } : {}),
      ...(entityType ? { entityType } : {}),
      ...(adminId ? { adminId } : {}),
    }),
    [page, action, entityType, adminId],
  );

  const query = useQuery({
    queryKey: ['admin', 'audit-logs', params],
    queryFn: () => {
      const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
      return api.get<Paginated<AuditLog>>(`/admin/audit-logs?${qs}`, { auth: true });
    },
    placeholderData: keepPreviousData,
  });

  const canListUsers = can('users.manage');
  const usersQuery = useQuery({
    queryKey: ['admin', 'users', 'audit-filter'],
    queryFn: () => api.get<Paginated<AdminUser>>('/admin/users?limit=100', { auth: true }),
    enabled: canListUsers,
    staleTime: 120_000,
  });
  const admins = usersQuery.data?.items ?? [];

  const items = useMemo(() => {
    const list = query.data?.items ?? [];
    if (!search) return list;
    return list.filter((item) =>
      [item.summary, item.entityType, item.action, item.entityId, item.admin?.name, item.admin?.email]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(search)),
    );
  }, [query.data?.items, search]);

  const pagination = query.data?.pagination;
  const hasFilters = Boolean(action || entityType || adminId || searchInput);

  function clearFilters() {
    setAction('');
    setEntityType('');
    setAdminId('');
    setSearchInput('');
    setPage(1);
  }

  return (
    <div>
      <AdminHeader
        title="Audit logs"
        description="An append-only record of administrative actions: sign-ins, content changes, deletions, uploads and settings updates. Use it to investigate or review team activity."
        actions={
          <span className="inline-flex items-center gap-2 rounded-full border border-line/12 bg-line/[0.03] px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
            <ScrollText className="h-3.5 w-3.5 text-accent" /> {pagination?.total ?? 0} events
          </span>
        }
      />

      <div className="admin-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line/[0.08] p-4 xl:flex-row xl:items-center">
          <div className="relative flex-1 xl:max-w-[240px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                setPage(1);
              }}
              placeholder="Filter this page…"
              className="input input-sm pl-9"
              aria-label="Filter audit events on this page"
            />
          </div>
          <select
            value={action}
            onChange={(event) => {
              setAction(event.target.value);
              setPage(1);
            }}
            className="select input-sm xl:w-44"
            aria-label="Filter by action"
          >
            <option value="">All actions</option>
            {AUDIT_ACTIONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <select
            value={entityType}
            onChange={(event) => {
              setEntityType(event.target.value);
              setPage(1);
            }}
            className="select input-sm xl:w-44"
            aria-label="Filter by entity type"
          >
            <option value="">All entities</option>
            {ENTITY_TYPES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          {canListUsers && admins.length > 0 ? (
            <select
              value={adminId}
              onChange={(event) => {
                setAdminId(event.target.value);
                setPage(1);
              }}
              className="select input-sm xl:w-48"
              aria-label="Filter by administrator"
            >
              <option value="">All administrators</option>
              <option value="system">System / automated</option>
              {admins.map((admin) => (
                <option key={admin.id} value={admin.id}>
                  {admin.name}
                </option>
              ))}
            </select>
          ) : null}
          {hasFilters ? (
            <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 self-start text-xs text-muted hover:text-ink xl:ml-auto xl:self-auto">
              <X className="h-3 w-3" /> Clear filters
            </button>
          ) : null}
        </div>

        {query.isLoading ? (
          <PageLoader label="Loading audit trail…" />
        ) : query.isError ? (
          <div className="p-5">
            <AdminQueryError error={query.error} onRetry={() => void query.refetch()} />
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No audit events"
              text={
                hasFilters
                  ? 'No events on this page match the current filters. Try clearing the filters or moving to another page.'
                  : 'Administrative activity will be recorded here as it happens.'
              }
              action={
                hasFilters ? (
                  <button type="button" className="btn-secondary btn-sm" onClick={clearFilters}>
                    Clear filters
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className={cn('overflow-x-auto', query.isFetching && 'opacity-70 transition-opacity')}>
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line/[0.08] bg-line/[0.02]">
                  <th className="table-th">When</th>
                  <th className="table-th">Action</th>
                  <th className="table-th">Entity</th>
                  <th className="table-th">Summary</th>
                  <th className="table-th">Actor</th>
                </tr>
              </thead>
              <tbody>
                {items.map((entry) => (
                  <tr key={entry.id} className="border-b border-line/[0.06] last:border-0 hover:bg-line/[0.02]">
                    <td className="table-td whitespace-nowrap align-top">
                      <span className="block font-mono text-[10.5px] text-ink/85">{formatRelative(entry.createdAt)}</span>
                      <span className="mt-0.5 block font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted" title={entry.createdAt}>
                        {formatDateTime(entry.createdAt)}
                      </span>
                    </td>
                    <td className="table-td align-top">
                      <Badge tone={actionTone(entry.action)}>{actionLabel(entry.action)}</Badge>
                    </td>
                    <td className="table-td align-top">
                      <span className="block text-xs font-medium text-ink">{entry.entityType}</span>
                      {entry.entityId ? (
                        <span className="mt-0.5 block max-w-[150px] truncate font-mono text-[9.5px] text-muted" title={entry.entityId}>
                          {entry.entityId}
                        </span>
                      ) : null}
                    </td>
                    <td className="table-td align-top">
                      <span className="block max-w-[360px] text-[12.5px] leading-relaxed text-ink/80">{entry.summary || '—'}</span>
                    </td>
                    <td className="table-td align-top">
                      {entry.admin ? (
                        <div>
                          <p className="text-xs font-medium text-ink">{entry.admin.name}</p>
                          <p className="mt-0.5 font-mono text-[9.5px] text-muted">{entry.admin.email}</p>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                          <Activity className="h-3 w-3" /> system
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination && pagination.totalPages > 1 ? (
          <div className="border-t border-line/[0.08] p-4">
            <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} onPage={setPage} />
          </div>
        ) : null}
      </div>
      <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
        Filters are applied server-side by action, entity type and administrator. The text search filters the events on the current page only. Audit logs are never edited or deleted from the CMS.
      </p>
    </div>
  );
}
