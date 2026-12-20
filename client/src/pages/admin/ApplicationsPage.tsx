import { useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Eye, Pencil, Plus, RotateCcw, Search, Server, Settings2, Star, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { PLATFORMS, PLATFORM_LABELS, type Platform } from '@portfolio/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatDate, formatBytes, formatNumber, toDateInput, cn } from '@/lib/utils';
import { AdminHeader, AdminQueryError, errorMessage } from '@/components/admin/AdminShell';
import { ApplicationManageModal, FileSizeInput, ImageUpload, MAX_APPLICATION_FILE_SIZE_BYTES } from '@/components/admin';
import { Badge, ConfirmDialog, EmptyState, Field, InlineError, Modal, Pagination, Spinner, Toggle } from '@/components/ui';
import type { AdminApplication, Category, Paginated } from '@/types/api';

interface AppForm {
  slug: string;
  name: string;
  nameEn: string;
  nameRu: string;
  shortDescription: string;
  shortDescriptionEn: string;
  shortDescriptionRu: string;
  description: string;
  descriptionEn: string;
  descriptionRu: string;
  logoUrl: string;
  promoImageUrl: string;
  screenshots: string;
  installationVideoUrl: string;
  categoryId: string;
  platforms: Platform[];
  latestVersion: string;
  fileSizeBytes: string;
  releaseDate: string;
  changelog: string;
  systemRequirements: string;
  developerName: string;
  developerUrl: string;
  githubUrl: string;
  demoUrl: string;
  featured: boolean;
  published: boolean;
  sortOrder: number;
  publishedAt: string;
}

const EMPTY_FORM: AppForm = {
  slug: '',
  name: '',
  nameEn: '',
  nameRu: '',
  shortDescription: '',
  shortDescriptionEn: '',
  shortDescriptionRu: '',
  description: '',
  descriptionEn: '',
  descriptionRu: '',
  logoUrl: '',
  promoImageUrl: '',
  screenshots: '',
  installationVideoUrl: '',
  categoryId: '',
  platforms: ['WINDOWS'],
  latestVersion: '1.0.0',
  fileSizeBytes: '',
  releaseDate: '',
  changelog: '',
  systemRequirements: '',
  developerName: '',
  developerUrl: '',
  githubUrl: '',
  demoUrl: '',
  featured: false,
  published: false,
  sortOrder: 0,
  publishedAt: '',
};

type ConfirmAction = { type: 'trash' | 'restore' | 'permanent'; application: AdminApplication } | null;

export default function AdminApplicationsPage() {
  const { can } = useAuth();
  const canWrite = can('content.write');
  const canDelete = can('content.delete');
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput.trim(), 350);
  const [status, setStatus] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AppForm>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [fileSizeError, setFileSizeError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [manageTarget, setManageTarget] = useState<AdminApplication | null>(null);

  const params = useMemo(
    () => ({ page, limit: 10, ...(search ? { search } : {}), ...(status ? { status } : {}) }),
    [page, search, status],
  );

  const listQuery = useQuery({
    queryKey: ['admin', 'applications', params],
    queryFn: () => {
      const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
      return api.get<Paginated<AdminApplication>>(`/admin/applications?${qs}`, { auth: true });
    },
    placeholderData: keepPreviousData,
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'categories', 'APPLICATION', 'all'],
    queryFn: () => api.get<Paginated<Category>>('/admin/categories?kind=APPLICATION&limit=100', { auth: true }),
  });
  const categories = categoriesQuery.data?.items ?? [];

  function set<K extends keyof AppForm>(key: K, value: AppForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function togglePlatform(platform: Platform) {
    setForm((prev) => ({
      ...prev,
      platforms: prev.platforms.includes(platform) ? prev.platforms.filter((p) => p !== platform) : [...prev.platforms, platform],
    }));
  }

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFileSizeError(null);
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(app: AdminApplication) {
    setEditingId(app.id);
    setForm({
      slug: app.slug,
      name: app.name,
      nameEn: app.nameEn ?? '',
      nameRu: app.nameRu ?? '',
      shortDescription: app.shortDescription,
      shortDescriptionEn: app.shortDescriptionEn ?? '',
      shortDescriptionRu: app.shortDescriptionRu ?? '',
      description: app.description,
      descriptionEn: app.descriptionEn ?? '',
      descriptionRu: app.descriptionRu ?? '',
      logoUrl: app.logoUrl ?? '',
      promoImageUrl: app.promoImageUrl ?? '',
      screenshots: (app.screenshots ?? []).join('\n'),
      installationVideoUrl: app.installationVideoUrl ?? '',
      categoryId: app.categoryId ?? '',
      platforms: app.platforms.length > 0 ? app.platforms : ['WINDOWS'],
      latestVersion: app.latestVersion,
      fileSizeBytes: app.fileSizeBytes === null || app.fileSizeBytes === undefined ? '' : String(app.fileSizeBytes),
      releaseDate: toDateInput(app.releaseDate),
      changelog: app.changelog ?? '',
      systemRequirements: app.systemRequirements ?? '',
      developerName: app.developerName ?? '',
      developerUrl: app.developerUrl ?? '',
      githubUrl: app.githubUrl ?? '',
      demoUrl: app.demoUrl ?? '',
      featured: app.featured,
      published: app.published,
      sortOrder: app.sortOrder ?? 0,
      publishedAt: toDateInput(app.publishedAt),
    });
    setFieldErrors({});
    setFileSizeError(null);
    setFormError(null);
    setModalOpen(true);
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (fileSizeError) throw new Error(fileSizeError);
      const sizeRaw = form.fileSizeBytes.trim();
      const sizeBytes = sizeRaw === '' ? null : Number(sizeRaw);
      if (
        sizeBytes !== null &&
        (!Number.isInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_APPLICATION_FILE_SIZE_BYTES)
      ) {
        throw new Error(
          `File size must be between 1 byte and ${formatBytes(MAX_APPLICATION_FILE_SIZE_BYTES)} (${MAX_APPLICATION_FILE_SIZE_BYTES.toLocaleString('en-US')} bytes).`,
        );
      }
      const payload = {
        slug: form.slug.trim(),
        name: form.name.trim(),
        nameEn: form.nameEn.trim(),
        nameRu: form.nameRu.trim(),
        shortDescription: form.shortDescription.trim(),
        shortDescriptionEn: form.shortDescriptionEn.trim(),
        shortDescriptionRu: form.shortDescriptionRu.trim(),
        description: form.description.trim(),
        descriptionEn: form.descriptionEn.trim(),
        descriptionRu: form.descriptionRu.trim(),
        logoUrl: form.logoUrl.trim(),
        promoImageUrl: form.promoImageUrl.trim(),
        screenshots: form.screenshots
          .split(/[\n,]+/)
          .map((url) => url.trim())
          .filter(Boolean),
        installationVideoUrl: form.installationVideoUrl.trim(),
        categoryId: form.categoryId || null,
        platforms: form.platforms,
        latestVersion: form.latestVersion.trim(),
        fileSizeBytes: sizeBytes,
        releaseDate: form.releaseDate || null,
        changelog: form.changelog.trim(),
        systemRequirements: form.systemRequirements.trim(),
        developerName: form.developerName.trim(),
        developerUrl: form.developerUrl.trim(),
        githubUrl: form.githubUrl.trim(),
        demoUrl: form.demoUrl.trim(),
        featured: form.featured,
        published: form.published,
        sortOrder: Number(form.sortOrder) || 0,
        publishedAt: form.publishedAt || null,
      };
      if (editingId) return api.put<AdminApplication>(`/admin/applications/${editingId}`, payload, { auth: true });
      return api.post<AdminApplication>('/admin/applications', payload, { auth: true });
    },
    onSuccess: (saved) => {
      toast.success(editingId ? 'Application updated' : 'Application created');
      setModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'applications'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['public'] });
      if (!editingId) setManageTarget(saved);
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setFieldErrors(error.fieldErrors);
        setFormError(error.message);
      } else setFormError(errorMessage(error));
    },
  });

  const actionMutation = useMutation({
    mutationFn: async (action: NonNullable<ConfirmAction>) => {
      if (action.type === 'trash') await api.delete(`/admin/applications/${action.application.id}`, { auth: true });
      else if (action.type === 'restore') await api.post(`/admin/applications/${action.application.id}/restore`, undefined, { auth: true });
      else await api.delete(`/admin/applications/${action.application.id}/permanent`, { auth: true });
    },
    onSuccess: (_data, action) => {
      toast.success(action.type === 'trash' ? 'Application moved to trash' : action.type === 'restore' ? 'Application restored' : 'Application permanently deleted');
      setConfirmAction(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'applications'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['public'] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const items = listQuery.data?.items ?? [];
  const pagination = listQuery.data?.pagination;
  const err = (field: string) => fieldErrors[field]?.[0];

  return (
    <div>
      <AdminHeader
        title="Applications"
        description="Downloadable apps with release versions and multi-provider mirrors (R2, Google Drive, GitHub Releases, Dropbox, custom URL)."
        actions={
          canWrite ? (
            <button type="button" className="btn-primary btn-sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" /> Add application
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
              onChange={(event) => {
                setSearchInput(event.target.value);
                setPage(1);
              }}
              placeholder="Search applications…"
              className="input input-sm pl-9"
              aria-label="Search applications"
            />
          </div>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="select input-sm sm:w-44"
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Drafts</option>
            <option value="featured">Featured</option>
            <option value="trashed">Trash</option>
          </select>
          {searchInput || status ? (
            <button
              type="button"
              className="inline-flex items-center gap-1 self-start text-xs text-muted hover:text-ink sm:self-auto"
              onClick={() => {
                setSearchInput('');
                setStatus('');
                setPage(1);
              }}
            >
              <X className="h-3 w-3" /> Clear
            </button>
          ) : null}
          {pagination ? <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.14em] text-muted">{pagination.total} total</span> : null}
        </div>

        {listQuery.isLoading ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="skeleton h-14 w-full" />
            ))}
          </div>
        ) : listQuery.isError ? (
          <div className="p-5">
            <AdminQueryError error={listQuery.error} onRetry={() => void listQuery.refetch()} />
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No applications found"
              text={search || status ? 'Try another search term or status filter.' : 'Create your first application, then add versions and download mirrors.'}
              action={
                canWrite ? (
                  <button type="button" className="btn-primary btn-sm" onClick={openCreate}>
                    <Plus className="h-3.5 w-3.5" /> Add application
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className={cn('overflow-x-auto', listQuery.isFetching && 'opacity-70 transition-opacity')}>
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line/[0.08] bg-line/[0.02]">
                  <th className="table-th">Application</th>
                  <th className="table-th">Platforms</th>
                  <th className="table-th">Version</th>
                  <th className="table-th">Mirrors</th>
                  <th className="table-th">Downloads</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((app) => (
                  <tr key={app.id} className="border-b border-line/[0.06] last:border-0 hover:bg-line/[0.02]">
                    <td className="table-td">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line/10 bg-line/[0.04] text-[10px] font-bold text-accent">
                          {app.logoUrl ? <img src={app.logoUrl} alt="" className="h-full w-full object-cover" /> : app.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 truncate font-medium text-ink">
                            {app.name}
                            {app.featured ? <Star className="h-3 w-3 shrink-0 fill-accent text-accent" /> : null}
                          </p>
                          <p className="mt-0.5 truncate font-mono text-[10.5px] text-muted">/{app.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-td">
                      <div className="flex flex-wrap gap-1">
                        {app.platforms.slice(0, 3).map((platform) => (
                          <span key={platform} className="rounded-md border border-line/10 px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
                            {PLATFORM_LABELS[platform]}
                          </span>
                        ))}
                        {app.platforms.length > 3 ? <span className="font-mono text-[10px] text-muted">+{app.platforms.length - 3}</span> : null}
                      </div>
                    </td>
                    <td className="table-td">
                      <span className="font-mono text-[11px] text-ink">v{app.latestVersion}</span>
                      {app.releaseDate ? <p className="mt-0.5 font-mono text-[10px] text-muted">{formatDate(app.releaseDate)}</p> : null}
                    </td>
                    <td className="table-td">
                      {app.downloadSources.length === 0 ? (
                        <Badge tone="warn">None</Badge>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted">
                          <Server className="h-3.5 w-3.5" /> {app.downloadSources.filter((s) => s.isActive).length}/{app.downloadSources.length} active
                        </span>
                      )}
                    </td>
                    <td className="table-td">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted">
                        <Download className="h-3.5 w-3.5" /> {formatNumber(app.downloadsCount)}
                      </span>
                    </td>
                    <td className="table-td">
                      {app.deletedAt ? (
                        <Badge tone="danger">Trash</Badge>
                      ) : app.published ? (
                        <Badge tone="success">Published</Badge>
                      ) : (
                        <Badge tone="warn">Draft</Badge>
                      )}
                    </td>
                    <td className="table-td text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {!app.deletedAt ? (
                          <button
                            type="button"
                            className="btn-secondary btn-sm hidden xl:inline-flex"
                            onClick={() => setManageTarget(app)}
                            title="Versions & download mirrors"
                          >
                            <Settings2 className="h-3.5 w-3.5" /> Mirrors & versions
                          </button>
                        ) : null}
                        {app.published && !app.deletedAt ? (
                          <a
                            href={`/applications/${app.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="icon-btn h-8 w-8"
                            title="View on site"
                            aria-label={`View ${app.name} on site`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </a>
                        ) : null}
                        {app.deletedAt ? (
                          <>
                            {canWrite ? (
                              <button
                                type="button"
                                className="icon-btn h-8 w-8 hover:border-accent/40 hover:text-accent"
                                onClick={() => setConfirmAction({ type: 'restore', application: app })}
                                title="Restore"
                                aria-label={`Restore ${app.name}`}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                            {canDelete ? (
                              <button
                                type="button"
                                className="icon-btn h-8 w-8 hover:border-danger/40 hover:text-danger"
                                onClick={() => setConfirmAction({ type: 'permanent', application: app })}
                                title="Delete permanently"
                                aria-label={`Delete ${app.name} permanently`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                          </>
                        ) : (
                          <>
                            {canWrite ? (
                              <button
                                type="button"
                                className="icon-btn h-8 w-8 xl:hidden"
                                onClick={() => setManageTarget(app)}
                                title="Mirrors & versions"
                                aria-label={`Manage mirrors and versions for ${app.name}`}
                              >
                                <Settings2 className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                            {canWrite ? (
                              <button
                                type="button"
                                className="icon-btn h-8 w-8"
                                onClick={() => openEdit(app)}
                                title="Edit"
                                aria-label={`Edit ${app.name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                            {canWrite ? (
                              <button
                                type="button"
                                className="icon-btn h-8 w-8 hover:border-danger/40 hover:text-danger"
                                onClick={() => setConfirmAction({ type: 'trash', application: app })}
                                title="Move to trash"
                                aria-label={`Move ${app.name} to trash`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                          </>
                        )}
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

      {/* ---------------------------- edit modal ---------------------------- */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit application' : 'Add application'}
        description="All three languages share one slug. English and Russian text falls back to Uzbek when left empty."
        size="xl"
        footer={
          <>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setModalOpen(false)} disabled={saveMutation.isPending}>
              Cancel
            </button>
            <button type="button" className="btn-primary btn-sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? <Spinner /> : null} {editingId ? 'Save changes' : 'Create application'}
            </button>
          </>
        }
      >
        <form
          className="space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
            saveMutation.mutate();
          }}
        >
          {formError ? <InlineError>{formError}</InlineError> : null}

          <section className="space-y-4">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">Basics</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name (Uzbek)" htmlFor="app-name" error={err('name')} required>
                <input id="app-name" value={form.name} onChange={(event) => set('name', event.target.value)} placeholder="Ilova nomi" className="input" />
              </Field>
              <Field label="Slug" htmlFor="app-slug" error={err('slug')} hint="Used in /applications/:slug." required>
                <input id="app-slug" value={form.slug} onChange={(event) => set('slug', event.target.value)} placeholder="my-app" className="input font-mono text-xs" />
              </Field>
              <Field label="Name (English)" htmlFor="app-name-en" error={err('nameEn')}>
                <input id="app-name-en" value={form.nameEn} onChange={(event) => set('nameEn', event.target.value)} className="input" />
              </Field>
              <Field label="Name (Russian)" htmlFor="app-name-ru" error={err('nameRu')}>
                <input id="app-name-ru" value={form.nameRu} onChange={(event) => set('nameRu', event.target.value)} className="input" />
              </Field>
              <Field label="Category" htmlFor="app-category" error={err('categoryId')}>
                <select id="app-category" value={form.categoryId} onChange={(event) => set('categoryId', event.target.value)} className="select">
                  <option value="">No category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Latest version" htmlFor="app-version" error={err('latestVersion')} hint="Synced automatically when versions are managed." required>
                <input id="app-version" value={form.latestVersion} onChange={(event) => set('latestVersion', event.target.value)} placeholder="1.0.0" className="input font-mono text-xs" />
              </Field>
            </div>
            <div>
              <p className="label">Platforms</p>
              <div className="flex flex-wrap gap-2">
                {PLATFORMS.map((platform) => {
                  const active = form.platforms.includes(platform);
                  return (
                    <button
                      key={platform}
                      type="button"
                      onClick={() => togglePlatform(platform)}
                      aria-pressed={active}
                      className={cn(
                        'rounded-full border px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] transition-colors',
                        active ? 'border-accent/60 bg-accent/15 text-accent' : 'border-line/12 text-muted hover:border-line/30 hover:text-ink',
                      )}
                    >
                      {PLATFORM_LABELS[platform]}
                    </button>
                  );
                })}
              </div>
              {err('platforms') ? <p className="mt-1.5 text-xs text-danger">{err('platforms')}</p> : null}
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Release date" htmlFor="app-release-date" error={err('releaseDate')}>
                <input id="app-release-date" type="date" value={form.releaseDate} onChange={(event) => set('releaseDate', event.target.value)} className="input" />
              </Field>
              <Field label="File size" htmlFor="app-filesize" error={err('fileSizeBytes') ?? fileSizeError ?? undefined} hint="Optional fallback when a mirror omits size.">
                <FileSizeInput
                  id="app-filesize"
                  value={form.fileSizeBytes}
                  onChange={(bytes) => set('fileSizeBytes', bytes)}
                  onValidationChange={setFileSizeError}
                />
              </Field>
              <Field label="Published date" htmlFor="app-published-at" error={err('publishedAt')} hint="Leave empty to use the publish time.">
                <input id="app-published-at" type="date" value={form.publishedAt} onChange={(event) => set('publishedAt', event.target.value)} className="input" />
              </Field>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">Descriptions</h3>
            <Field label="Short description (Uzbek)" htmlFor="app-short" error={err('shortDescription')} required>
              <textarea id="app-short" value={form.shortDescription} onChange={(event) => set('shortDescription', event.target.value)} rows={2} className="textarea resize-y" placeholder="10–300 characters shown on cards and headers." />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Short description (English)" htmlFor="app-short-en" error={err('shortDescriptionEn')}>
                <textarea id="app-short-en" value={form.shortDescriptionEn} onChange={(event) => set('shortDescriptionEn', event.target.value)} rows={2} className="textarea resize-y" />
              </Field>
              <Field label="Short description (Russian)" htmlFor="app-short-ru" error={err('shortDescriptionRu')}>
                <textarea id="app-short-ru" value={form.shortDescriptionRu} onChange={(event) => set('shortDescriptionRu', event.target.value)} rows={2} className="textarea resize-y" />
              </Field>
            </div>
            <Field label="Full description (Uzbek, Markdown)" htmlFor="app-desc" error={err('description')} required>
              <textarea id="app-desc" value={form.description} onChange={(event) => set('description', event.target.value)} rows={7} className="textarea resize-y font-mono text-[12.5px] leading-relaxed" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full description (English)" htmlFor="app-desc-en" error={err('descriptionEn')}>
                <textarea id="app-desc-en" value={form.descriptionEn} onChange={(event) => set('descriptionEn', event.target.value)} rows={5} className="textarea resize-y font-mono text-[12.5px] leading-relaxed" />
              </Field>
              <Field label="Full description (Russian)" htmlFor="app-desc-ru" error={err('descriptionRu')}>
                <textarea id="app-desc-ru" value={form.descriptionRu} onChange={(event) => set('descriptionRu', event.target.value)} rows={5} className="textarea resize-y font-mono text-[12.5px] leading-relaxed" />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Changelog (Uzbek, Markdown)" htmlFor="app-changelog" error={err('changelog')}>
                <textarea id="app-changelog" value={form.changelog} onChange={(event) => set('changelog', event.target.value)} rows={4} className="textarea resize-y font-mono text-xs" placeholder="Highlights of the latest release" />
              </Field>
              <Field label="System requirements (Uzbek, Markdown)" htmlFor="app-requirements" error={err('systemRequirements')}>
                <textarea id="app-requirements" value={form.systemRequirements} onChange={(event) => set('systemRequirements', event.target.value)} rows={4} className="textarea resize-y font-mono text-xs" placeholder="OS version, RAM, disk space…" />
              </Field>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">Media & links</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <ImageUpload
                value={form.logoUrl}
                onImagesChange={urls => set('logoUrl', urls[0] ?? '')}
                placeholder="Application logo"
                maxSize={5 * 1024 * 1024} // 5MB
                showRemove={form.logoUrl !== ''}
                removeLabel="Remove logo"
              />
              <ImageUpload
                value={form.promoImageUrl}
                onImagesChange={urls => set('promoImageUrl', urls[0] ?? '')}
                placeholder="Promotional image"
                maxSize={5 * 1024 * 1024} // 5MB
                showRemove={form.promoImageUrl !== ''}
                removeLabel="Remove promo image"
              />
              <ImageUpload
                value={form.screenshots}
                onImagesChange={urls => {
                  // Screenshots keep the admin-defined order (drag to reorder).
                  const urlsArray = urls.filter((u: string) => u.trim()).slice(0, 30);
                  set('screenshots', urlsArray.join('\n'));
                }}
                placeholder="Application screenshots"
                maxSize={5 * 1024 * 1024} // 5MB
                maxFiles={30}
                reorderable
                showRemove={form.screenshots.trim() !== ''}
                removeLabel="Remove screenshots"
              />
              <Field
                label="Installation video (YouTube)"
                htmlFor="app-install-video"
                error={err('installationVideoUrl')}
                hint="Optional. Watch, youtu.be or embed link; shown above the screenshots."
              >
                <input
                  id="app-install-video"
                  value={form.installationVideoUrl}
                  onChange={(event) => set('installationVideoUrl', event.target.value)}
                  placeholder="https://www.youtube.com/watch?v=…"
                  className="input"
                />
              </Field>
              <Field label="Developer name" htmlFor="app-developer" error={err('developerName')}>
                <input id="app-developer" value={form.developerName} onChange={(event) => set('developerName', event.target.value)} className="input" />
              </Field>
              <Field label="Developer URL" htmlFor="app-developer-url" error={err('developerUrl')}>
                <input id="app-developer-url" value={form.developerUrl} onChange={(event) => set('developerUrl', event.target.value)} placeholder="https://…" className="input" />
              </Field>
              <Field label="GitHub / source URL" htmlFor="app-github" error={err('githubUrl')}>
                <input id="app-github" value={form.githubUrl} onChange={(event) => set('githubUrl', event.target.value)} placeholder="https://github.com/…" className="input" />
              </Field>
              <Field label="Live demo / website URL" htmlFor="app-demo" error={err('demoUrl')}>
                <input id="app-demo" value={form.demoUrl} onChange={(event) => set('demoUrl', event.target.value)} placeholder="https://…" className="input" />
              </Field>
            </div>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <Toggle id="app-featured" checked={form.featured} onChange={(next) => set('featured', next)} label="Featured application" description="Featured apps are highlighted on the homepage." />
            <Toggle id="app-published" checked={form.published} onChange={(next) => set('published', next)} label="Published" description="Drafts are hidden from visitors." />
            <Field label="Sort order" htmlFor="app-order" error={err('sortOrder')} hint="Lower numbers appear first.">
              <input id="app-order" type="number" min={0} value={form.sortOrder} onChange={(event) => set('sortOrder', Number(event.target.value))} className="input" />
            </Field>
          </section>
        </form>
      </Modal>

      <ApplicationManageModal application={manageTarget} initialTab="sources" onClose={() => setManageTarget(null)} />

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.type === 'trash' ? 'Move application to trash?' : confirmAction?.type === 'restore' ? 'Restore application?' : 'Delete permanently?'}
        message={
          confirmAction?.type === 'trash' ? (
            <>
              <span className="font-medium text-ink">{confirmAction.application.name}</span> will be unpublished and moved to trash together with its versions and mirrors. You can restore it later.
            </>
          ) : confirmAction?.type === 'restore' ? (
            <>
              <span className="font-medium text-ink">{confirmAction.application.name}</span> will be restored from trash. It stays a draft until you publish it again.
            </>
          ) : (
            <>
              <span className="font-medium text-ink">{confirmAction?.application.name}</span> will be permanently deleted with its versions, mirrors and download history. This cannot be undone.
            </>
          )
        }
        confirmLabel={confirmAction?.type === 'trash' ? 'Move to trash' : confirmAction?.type === 'restore' ? 'Restore application' : 'Delete permanently'}
        destructive={confirmAction?.type !== 'restore'}
        loading={actionMutation.isPending}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => confirmAction && actionMutation.mutate(confirmAction)}
      />
    </div>
  );
}
