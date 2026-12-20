import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { toDateInput, cn } from '@/lib/utils';
import { AdminHeader, AdminQueryError, errorMessage } from '@/components/admin/AdminShell';
import { ConfirmDialog, EmptyState, Field, InlineError, Modal, Pagination, Spinner, Toggle } from '@/components/ui';
import type { Paginated } from '@/types/api';

export type CrudFieldType = 'text' | 'textarea' | 'number' | 'checkbox' | 'select' | 'date' | 'tags' | 'email' | 'url';

export interface CrudField {
  name: string;
  label: string;
  type: CrudFieldType;
  required?: boolean;
  hint?: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  rows?: number;
  wide?: boolean;
  /** Optional fields accept null when empty (for dates and tags). */
  optional?: boolean;
}

export interface CrudColumn {
  key: string;
  header: string;
  className?: string;
  render?: (item: Record<string, unknown>) => ReactNode;
}

export interface CrudFilter {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

interface CrudPageProps {
  endpoint: string;
  title: string;
  description?: string;
  singular: string;
  columns: CrudColumn[];
  fields: CrudField[];
  defaultValues: Record<string, unknown>;
  searchPlaceholder?: string;
  filters?: CrudFilter[];
  query?: Record<string, string>;
  limit?: number;
}

function formatCell(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (Array.isArray(value)) return value.length > 0 ? value.join(', ') : '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

function prepareForForm(fields: CrudField[], item: Record<string, unknown>, defaults: Record<string, unknown>): Record<string, unknown> {
  const state: Record<string, unknown> = { ...defaults };
  for (const field of fields) {
    const raw = item[field.name];
    if (field.type === 'checkbox') state[field.name] = Boolean(raw);
    else if (field.type === 'number') state[field.name] = raw === null || raw === undefined ? '' : Number(raw);
    else if (field.type === 'date') state[field.name] = toDateInput(raw as string | null);
    else if (field.type === 'tags') state[field.name] = Array.isArray(raw) ? (raw as string[]).join('\n') : '';
    else state[field.name] = raw === null || raw === undefined ? '' : String(raw);
  }
  return state;
}

export function buildPayload(fields: CrudField[], state: Record<string, unknown>): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const field of fields) {
    const raw = state[field.name];
    if (field.type === 'checkbox') {
      payload[field.name] = Boolean(raw);
    } else if (field.type === 'number') {
      payload[field.name] = raw === '' || raw === null || raw === undefined ? null : Number(raw);
    } else if (field.type === 'tags') {
      payload[field.name] = String(raw ?? '')
        .split(/[\n,]+/)
        .map((tag) => tag.trim())
        .filter(Boolean);
    } else if (field.type === 'date') {
      const value = String(raw ?? '').trim();
      payload[field.name] = value || null;
    } else {
      const value = String(raw ?? '').trim();
      payload[field.name] = value === '' && field.optional ? null : value;
    }
  }
  return payload;
}

export function CrudPage({
  endpoint,
  title,
  description,
  singular,
  columns,
  fields,
  defaultValues,
  searchPlaceholder = 'Search…',
  filters = [],
  query: fixedQuery,
  limit = 10,
}: CrudPageProps) {
  const { can } = useAuth();
  const canWrite = can('content.write');
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput.trim(), 350);
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({ ...defaultValues });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    setPage(1);
  }, [search, filterValues]);

  const params = useMemo(
    () => ({
      page,
      limit,
      ...(search ? { search } : {}),
      ...(fixedQuery ?? {}),
      ...Object.fromEntries(Object.entries(filterValues).filter(([, value]) => value !== '')),
    }),
    [page, limit, search, fixedQuery, filterValues],
  );

  const query = useQuery({
    queryKey: ['admin', endpoint, params],
    queryFn: () => api.get<Paginated<Record<string, unknown>>>(`/admin/${endpoint}${buildQueryString(params)}`, { auth: true }),
    placeholderData: keepPreviousData,
  });

  function buildQueryString(input: Record<string, unknown>): string {
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(input)) {
      if (value === undefined || value === null || value === '') continue;
      searchParams.set(key, String(value));
    }
    const qs = searchParams.toString();
    return qs ? `?${qs}` : '';
  }

  function openCreate() {
    setEditing(null);
    setForm({ ...defaultValues });
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(item: Record<string, unknown>) {
    setEditing(item);
    setForm(prepareForForm(fields, item, defaultValues));
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = buildPayload(fields, form);
      if (editing) {
        const id = String(editing.id);
        return api.put(`/admin/${endpoint}/${id}`, payload, { auth: true });
      }
      return api.post(`/admin/${endpoint}`, payload, { auth: true });
    },
    onSuccess: () => {
      toast.success(editing ? `${singular} updated` : `${singular} created`);
      setModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['admin', endpoint] });
      void queryClient.invalidateQueries({ queryKey: ['public'] });
      void queryClient.invalidateQueries({ queryKey: ['bootstrap'] });
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setFieldErrors(error.fieldErrors);
        setFormError(error.message);
      } else {
        setFormError(errorMessage(error));
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/${endpoint}/${id}`, { auth: true }),
    onSuccess: () => {
      toast.success(`${singular} deleted`);
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', endpoint] });
      void queryClient.invalidateQueries({ queryKey: ['public'] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const items = query.data?.items ?? [];
  const pagination = query.data?.pagination;
  const activeFilterCount = Object.values(filterValues).filter(Boolean).length;

  function clearFilters() {
    setSearchInput('');
    setFilterValues({});
  }

  return (
    <div>
      <AdminHeader
        title={title}
        description={description}
        actions={
          canWrite ? (
            <button type="button" className="btn-primary btn-sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" /> Add {singular.toLowerCase()}
            </button>
          ) : null
        }
      />

      <div className="admin-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line/[0.08] p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={searchPlaceholder}
              className="input input-sm pl-9"
              aria-label="Search"
            />
          </div>
          {filters.map((filter) => (
            <select
              key={filter.key}
              value={filterValues[filter.key] ?? ''}
              onChange={(event) => setFilterValues((prev) => ({ ...prev, [filter.key]: event.target.value }))}
              className="select input-sm sm:w-48"
              aria-label={filter.label}
            >
              <option value="">{filter.label}</option>
              {filter.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ))}
          {search || activeFilterCount > 0 ? (
            <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 self-start text-xs text-muted hover:text-ink sm:self-auto">
              <X className="h-3 w-3" /> Clear
            </button>
          ) : null}
          {pagination ? (
            <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
              {pagination.total} total
            </span>
          ) : null}
        </div>

        {query.isLoading ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="skeleton h-11 w-full" />
            ))}
          </div>
        ) : query.isError ? (
          <div className="p-5">
            <AdminQueryError error={query.error} onRetry={() => void query.refetch()} />
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title={`No ${singular.toLowerCase()} entries yet`}
              text={search || activeFilterCount > 0 ? 'No entries match the current search or filter.' : `Create your first ${singular.toLowerCase()} entry to see it on the site.`}
              action={
                canWrite ? (
                  <button type="button" className="btn-primary btn-sm" onClick={openCreate}>
                    <Plus className="h-3.5 w-3.5" /> Add {singular.toLowerCase()}
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className={cn('overflow-x-auto', query.isFetching && 'opacity-70 transition-opacity')}>
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line/[0.08] bg-line/[0.02]">
                  {columns.map((column) => (
                    <th key={column.key} className="table-th">
                      {column.header}
                    </th>
                  ))}
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={String(item.id)} className="border-b border-line/[0.06] transition-colors last:border-0 hover:bg-line/[0.02]">
                    {columns.map((column) => (
                      <td key={column.key} className={cn('table-td', column.className)}>
                        {column.render ? column.render(item) : formatCell(item[column.key])}
                      </td>
                    ))}
                    <td className="table-td text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {canWrite ? (
                          <button type="button" className="icon-btn h-8 w-8" onClick={() => openEdit(item)} aria-label={`Edit ${singular}`} title="Edit">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                        {canWrite ? (
                          <button
                            type="button"
                            className="icon-btn h-8 w-8 hover:border-danger/40 hover:text-danger"
                            onClick={() => setDeleteTarget(item)}
                            aria-label={`Delete ${singular}`}
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${singular.toLowerCase()}` : `Add ${singular.toLowerCase()}`}
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setModalOpen(false)} disabled={saveMutation.isPending}>
              Cancel
            </button>
            <button type="button" className="btn-primary btn-sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? <Spinner /> : null} {editing ? 'Save changes' : `Create ${singular.toLowerCase()}`}
            </button>
          </>
        }
      >
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            saveMutation.mutate();
          }}
        >
          {formError ? <InlineError>{formError}</InlineError> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((field) => {
              const id = `crud-${field.name}`;
              const error = fieldErrors[field.name]?.[0];
              const value = form[field.name];
              const wrapperClass = cn((field.wide || field.type === 'textarea' || field.type === 'tags' || field.type === 'checkbox') && 'sm:col-span-2');
              if (field.type === 'checkbox') {
                return (
                  <div key={field.name} className={wrapperClass}>
                    <Toggle
                      id={id}
                      checked={Boolean(value)}
                      onChange={(next) => setForm((prev) => ({ ...prev, [field.name]: next }))}
                      label={field.label}
                      description={field.hint}
                    />
                  </div>
                );
              }
              return (
                <Field key={field.name} label={field.label} htmlFor={id} error={error} hint={field.hint} required={field.required} className={wrapperClass}>
                  {field.type === 'textarea' ? (
                    <textarea
                      id={id}
                      value={String(value ?? '')}
                      onChange={(event) => setForm((prev) => ({ ...prev, [field.name]: event.target.value }))}
                      rows={field.rows ?? 4}
                      placeholder={field.placeholder}
                      className="textarea resize-y"
                    />
                  ) : field.type === 'select' ? (
                    <select
                      id={id}
                      value={String(value ?? '')}
                      onChange={(event) => setForm((prev) => ({ ...prev, [field.name]: event.target.value }))}
                      className="select"
                    >
                      {(field.options ?? []).map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  ) : field.type === 'tags' ? (
                    <textarea
                      id={id}
                      value={String(value ?? '')}
                      onChange={(event) => setForm((prev) => ({ ...prev, [field.name]: event.target.value }))}
                      rows={3}
                      placeholder={field.placeholder ?? 'One item per line'}
                      className="textarea resize-y"
                    />
                  ) : (
                    <input
                      id={id}
                      type={field.type === 'date' ? 'date' : field.type === 'number' ? 'number' : field.type === 'email' ? 'email' : 'text'}
                      value={value === null || value === undefined ? '' : String(value)}
                      onChange={(event) => setForm((prev) => ({ ...prev, [field.name]: event.target.value }))}
                      placeholder={field.placeholder}
                      className="input"
                    />
                  )}
                </Field>
              );
            })}
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${singular.toLowerCase()}?`}
        message={
          <>
            <span className="font-medium text-ink">{String(deleteTarget?.name ?? deleteTarget?.company ?? deleteTarget?.title ?? deleteTarget?.institution ?? 'This entry')}</span> will be
            permanently removed. This action cannot be undone.
          </>
        }
        confirmLabel={`Delete ${singular.toLowerCase()}`}
        loading={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(String(deleteTarget.id))}
      />
    </div>
  );
}
