import { useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil, Plus, RotateCcw, Search, Star, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatDate, toDateInput, cn } from '@/lib/utils';
import { AdminHeader, AdminQueryError, errorMessage } from '@/components/admin/AdminShell';
import { Badge, ConfirmDialog, EmptyState, Field, InlineError, Modal, Pagination, Spinner, Toggle, ImageUpload } from '@/components/ui';
import type { Category, Paginated, Project } from '@/types/api';

interface ProjectForm {
  slug: string;
  title: string;
  titleEn: string;
  titleRu: string;
  shortDescription: string;
  shortDescriptionEn: string;
  shortDescriptionRu: string;
  description: string;
  descriptionEn: string;
  descriptionRu: string;
  coverImageUrl: string;
  gallery: string;
  technologies: string;
  categoryId: string;
  githubUrl: string;
  liveUrl: string;
  featured: boolean;
  published: boolean;
  sortOrder: number;
  publishedAt: string;
}

const EMPTY_FORM: ProjectForm = {
  slug: '',
  title: '',
  titleEn: '',
  titleRu: '',
  shortDescription: '',
  shortDescriptionEn: '',
  shortDescriptionRu: '',
  description: '',
  descriptionEn: '',
  descriptionRu: '',
  coverImageUrl: '',
  gallery: '',
  technologies: '',
  categoryId: '',
  githubUrl: '',
  liveUrl: '',
  featured: false,
  published: false,
  sortOrder: 0,
  publishedAt: '',
};

type ConfirmAction = { type: 'trash' | 'restore' | 'permanent'; project: Project } | null;

export default function AdminProjectsPage() {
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
  const [form, setForm] = useState<ProjectForm>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  const params = useMemo(
    () => ({ page, limit: 10, ...(search ? { search } : {}), ...(status ? { status } : {}) }),
    [page, search, status],
  );

  const listQuery = useQuery({
    queryKey: ['admin', 'projects', params],
    queryFn: () => {
      const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
      return api.get<Paginated<Project>>(`/admin/projects?${qs}`, { auth: true });
    },
    placeholderData: keepPreviousData,
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'categories', 'PROJECT', 'all'],
    queryFn: () => api.get<Paginated<Category>>('/admin/categories?kind=PROJECT&limit=100', { auth: true }),
  });
  const categories = categoriesQuery.data?.items ?? [];

  function set<K extends keyof ProjectForm>(key: K, value: ProjectForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(project: Project) {
    setEditingId(project.id);
    setForm({
      slug: project.slug,
      title: project.title,
      titleEn: project.titleEn ?? '',
      titleRu: project.titleRu ?? '',
      shortDescription: project.shortDescription,
      shortDescriptionEn: project.shortDescriptionEn ?? '',
      shortDescriptionRu: project.shortDescriptionRu ?? '',
      description: project.description,
      descriptionEn: project.descriptionEn ?? '',
      descriptionRu: project.descriptionRu ?? '',
      coverImageUrl: project.coverImageUrl ?? '',
      gallery: (project.gallery ?? []).join('\n'),
      technologies: project.technologies.join(', '),
      categoryId: project.categoryId ?? '',
      githubUrl: project.githubUrl ?? '',
      liveUrl: project.liveUrl ?? '',
      featured: project.featured,
      published: project.published,
      sortOrder: project.sortOrder,
      publishedAt: toDateInput(project.publishedAt),
    });
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        slug: form.slug.trim(),
        title: form.title.trim(),
        titleEn: form.titleEn.trim(),
        titleRu: form.titleRu.trim(),
        shortDescription: form.shortDescription.trim(),
        shortDescriptionEn: form.shortDescriptionEn.trim(),
        shortDescriptionRu: form.shortDescriptionRu.trim(),
        description: form.description.trim(),
        descriptionEn: form.descriptionEn.trim(),
        descriptionRu: form.descriptionRu.trim(),
        coverImageUrl: form.coverImageUrl.trim(),
        gallery: form.gallery
          .split(/[\n,]+/)
          .map((url) => url.trim())
          .filter(Boolean),
        technologies: form.technologies
          .split(/[\n,]+/)
          .map((tech) => tech.trim())
          .filter(Boolean),
        categoryId: form.categoryId || null,
        githubUrl: form.githubUrl.trim(),
        liveUrl: form.liveUrl.trim(),
        featured: form.featured,
        published: form.published,
        sortOrder: Number(form.sortOrder) || 0,
        publishedAt: form.publishedAt || null,
      };
      if (editingId) return api.put<Project>(`/admin/projects/${editingId}`, payload, { auth: true });
      return api.post<Project>('/admin/projects', payload, { auth: true });
    },
    onSuccess: () => {
      toast.success(editingId ? 'Project updated' : 'Project created');
      setModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'projects'] });
      void queryClient.invalidateQueries({ queryKey: ['public'] });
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
      if (action.type === 'trash') await api.delete(`/admin/projects/${action.project.id}`, { auth: true });
      else if (action.type === 'restore') await api.post(`/admin/projects/${action.project.id}/restore`, undefined, { auth: true });
      else await api.delete(`/admin/projects/${action.project.id}/permanent`, { auth: true });
    },
    onSuccess: (_data, action) => {
      toast.success(action.type === 'trash' ? 'Project moved to trash' : action.type === 'restore' ? 'Project restored' : 'Project permanently deleted');
      setConfirmAction(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'projects'] });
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
        title="Projects"
        description="Portfolio case studies. Unpublished projects and items in trash are hidden from the public site."
        actions={
          canWrite ? (
            <button type="button" className="btn-primary btn-sm" onClick={openCreate} data-testid="new-project-button">
              <Plus className="h-3.5 w-3.5" /> Add project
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
              placeholder="Search projects…"
              className="input input-sm pl-9"
              aria-label="Search projects"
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
              title="No projects found"
              text={search || status ? 'Try another search term or status filter.' : 'Create your first project to showcase it on the portfolio.'}
              action={
                canWrite ? (
                  <button type="button" className="btn-primary btn-sm" onClick={openCreate}>
                    <Plus className="h-3.5 w-3.5" /> Add project
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className={cn('overflow-x-auto', listQuery.isFetching && 'opacity-70 transition-opacity')}>
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line/[0.08] bg-line/[0.02]">
                  <th className="table-th">Project</th>
                  <th className="table-th">Category</th>
                  <th className="table-th">Status</th>
                  <th className="table-th">Views</th>
                  <th className="table-th">Updated</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((project) => (
                  <tr key={project.id} className="border-b border-line/[0.06] last:border-0 hover:bg-line/[0.02]">
                    <td className="table-td">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line/10 bg-line/[0.04] text-[10px] font-bold text-muted">
                          {project.coverImageUrl ? <img src={project.coverImageUrl} alt="" className="h-full w-full object-cover" /> : 'IMG'}
                        </span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 truncate font-medium text-ink">
                            {project.title}
                            {project.featured ? <Star className="h-3 w-3 shrink-0 fill-accent text-accent" /> : null}
                          </p>
                          <p className="mt-0.5 truncate font-mono text-[10.5px] text-muted">/{project.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-td">
                      <span className="text-xs text-muted">{project.category?.name ?? '—'}</span>
                    </td>
                    <td className="table-td">
                      {project.deletedAt ? (
                        <Badge tone="danger">Trash</Badge>
                      ) : project.published ? (
                        <Badge tone="success">Published</Badge>
                      ) : (
                        <Badge tone="warn">Draft</Badge>
                      )}
                    </td>
                    <td className="table-td">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted">
                        <Eye className="h-3.5 w-3.5" /> {project.views}
                      </span>
                    </td>
                    <td className="table-td">
                      <span className="font-mono text-[10.5px] text-muted">{formatDate(project.updatedAt)}</span>
                    </td>
                    <td className="table-td text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {project.published && !project.deletedAt ? (
                          <a href={`/projects/${project.slug}`} target="_blank" rel="noopener noreferrer" className="icon-btn h-8 w-8" title="View on site" aria-label="View on site">
                            <Eye className="h-3.5 w-3.5" />
                          </a>
                        ) : null}
                        {project.deletedAt ? (
                          <>
                            {canWrite ? (
                              <button type="button" className="icon-btn h-8 w-8 hover:border-accent/40 hover:text-accent" onClick={() => setConfirmAction({ type: 'restore', project })} title="Restore" aria-label="Restore project">
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                            {canDelete ? (
                              <button type="button" className="icon-btn h-8 w-8 hover:border-danger/40 hover:text-danger" onClick={() => setConfirmAction({ type: 'permanent', project })} title="Delete permanently" aria-label="Delete permanently">
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                          </>
                        ) : (
                          <>
                            {canWrite ? (
                              <button type="button" className="icon-btn h-8 w-8" onClick={() => openEdit(project)} title="Edit" aria-label={`Edit ${project.title}`} data-testid={`edit-project-${project.id}`}>
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                            {canWrite ? (
                              <button type="button" className="icon-btn h-8 w-8 hover:border-danger/40 hover:text-danger" onClick={() => setConfirmAction({ type: 'trash', project })} title="Move to trash" aria-label={`Move ${project.title} to trash`}>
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit project' : 'Add project'}
        description="All three languages share one slug. English and Russian text falls back to Uzbek when left empty."
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setModalOpen(false)} disabled={saveMutation.isPending}>
              Cancel
            </button>
            <button type="button" className="btn-primary btn-sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? <Spinner /> : null} {editingId ? 'Save changes' : 'Create project'}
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
              <Field label="Title (Uzbek)" htmlFor="project-title" error={err('title')} required>
                <input id="project-title" value={form.title} onChange={(event) => set('title', event.target.value)} placeholder="Loyiha nomi" className="input" />
              </Field>
              <Field label="Slug" htmlFor="project-slug" error={err('slug')} hint="Lowercase letters, numbers and hyphens. Used in /projects/:slug." required>
                <input id="project-slug" value={form.slug} onChange={(event) => set('slug', event.target.value)} placeholder="my-project" className="input font-mono text-xs" />
              </Field>
              <Field label="Title (English)" htmlFor="project-title-en" error={err('titleEn')}>
                <input id="project-title-en" value={form.titleEn} onChange={(event) => set('titleEn', event.target.value)} className="input" />
              </Field>
              <Field label="Title (Russian)" htmlFor="project-title-ru" error={err('titleRu')}>
                <input id="project-title-ru" value={form.titleRu} onChange={(event) => set('titleRu', event.target.value)} className="input" />
              </Field>
              <Field label="Category" htmlFor="project-category" error={err('categoryId')}>
                <select id="project-category" value={form.categoryId} onChange={(event) => set('categoryId', event.target.value)} className="select">
                  <option value="">No category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Published date" htmlFor="project-published-at" error={err('publishedAt')} hint="Leave empty to use the publish time.">
                <input id="project-published-at" type="date" value={form.publishedAt} onChange={(event) => set('publishedAt', event.target.value)} className="input" />
              </Field>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">Short description</h3>
            <Field label="Short description (Uzbek)" htmlFor="project-short" error={err('shortDescription')} required>
              <textarea id="project-short" value={form.shortDescription} onChange={(event) => set('shortDescription', event.target.value)} rows={2} className="textarea resize-y" placeholder="10–300 characters shown on cards." />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Short description (English)" htmlFor="project-short-en" error={err('shortDescriptionEn')}>
                <textarea id="project-short-en" value={form.shortDescriptionEn} onChange={(event) => set('shortDescriptionEn', event.target.value)} rows={2} className="textarea resize-y" />
              </Field>
              <Field label="Short description (Russian)" htmlFor="project-short-ru" error={err('shortDescriptionRu')}>
                <textarea id="project-short-ru" value={form.shortDescriptionRu} onChange={(event) => set('shortDescriptionRu', event.target.value)} rows={2} className="textarea resize-y" />
              </Field>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">Full case study (Markdown)</h3>
            <Field label="Description (Uzbek)" htmlFor="project-desc" error={err('description')} required>
              <textarea id="project-desc" value={form.description} onChange={(event) => set('description', event.target.value)} rows={7} className="textarea resize-y font-mono text-[12.5px] leading-relaxed" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Description (English)" htmlFor="project-desc-en" error={err('descriptionEn')}>
                <textarea id="project-desc-en" value={form.descriptionEn} onChange={(event) => set('descriptionEn', event.target.value)} rows={5} className="textarea resize-y font-mono text-[12.5px] leading-relaxed" />
              </Field>
              <Field label="Description (Russian)" htmlFor="project-desc-ru" error={err('descriptionRu')}>
                <textarea id="project-desc-ru" value={form.descriptionRu} onChange={(event) => set('descriptionRu', event.target.value)} rows={5} className="textarea resize-y font-mono text-[12.5px] leading-relaxed" />
              </Field>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">Media & links</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <ImageUpload
                value={form.coverImageUrl}
                onImagesChange={urls => set('coverImageUrl', urls[0] ?? '')}
                placeholder="Project cover image"
                maxSize={5 * 1024 * 1024} // 5MB
                showRemove={form.coverImageUrl !== ''}
                removeLabel="Remove cover"
              />
              <ImageUpload
                value={form.gallery}
                onImagesChange={urls => {
                  // Gallery: join URLs with newlines, max 16
                  const urlsArray = urls.filter((u: string) => u.trim()).slice(0, 16);
                  set('gallery', urlsArray.join('\n'));
                }}
                placeholder="Gallery image URLs"
                maxSize={5 * 1024 * 1024} // 5MB
                maxFiles={16}
                showRemove={form.gallery.trim() !== ''}
                removeLabel="Remove gallery"
              />
              <Field label="Technologies" htmlFor="project-tech" error={err('technologies')} hint="Comma separated, up to 20. Example: React, TypeScript, PostgreSQL." className="sm:col-span-2">
                <input id="project-tech" value={form.technologies} onChange={(event) => set('technologies', event.target.value)} className="input" placeholder="React, Node.js, PostgreSQL" />
              </Field>
              <Field label="GitHub / source URL" htmlFor="project-github" error={err('githubUrl')}>
                <input id="project-github" value={form.githubUrl} onChange={(event) => set('githubUrl', event.target.value)} placeholder="https://github.com/…" className="input" />
              </Field>
              <Field label="Live URL" htmlFor="project-live" error={err('liveUrl')}>
                <input id="project-live" value={form.liveUrl} onChange={(event) => set('liveUrl', event.target.value)} placeholder="https://…" className="input" />
              </Field>
            </div>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <Toggle id="project-featured" checked={form.featured} onChange={(next) => set('featured', next)} label="Featured project" description="Featured projects appear on the homepage." />
            <Toggle id="project-published" checked={form.published} onChange={(next) => set('published', next)} label="Published" description="Drafts stay hidden from visitors." />
            <Field label="Sort order" htmlFor="project-order" error={err('sortOrder')} hint="Lower numbers appear first.">
              <input id="project-order" type="number" min={0} value={form.sortOrder} onChange={(event) => set('sortOrder', Number(event.target.value))} className="input" />
            </Field>
          </section>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.type === 'trash' ? 'Move project to trash?' : confirmAction?.type === 'restore' ? 'Restore project?' : 'Delete permanently?'}
        message={
          confirmAction?.type === 'trash' ? (
            <>
              <span className="font-medium text-ink">{confirmAction.project.title}</span> will be unpublished and moved to trash. You can restore it later.
            </>
          ) : confirmAction?.type === 'restore' ? (
            <>
              <span className="font-medium text-ink">{confirmAction.project.title}</span> will be restored from trash. It stays a draft until you publish it again.
            </>
          ) : (
            <>
              <span className="font-medium text-ink">{confirmAction?.project.title}</span> will be permanently deleted together with its images. This cannot be undone.
            </>
          )
        }
        confirmLabel={confirmAction?.type === 'trash' ? 'Move to trash' : confirmAction?.type === 'restore' ? 'Restore project' : 'Delete permanently'}
        destructive={confirmAction?.type !== 'restore'}
        loading={actionMutation.isPending}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => confirmAction && actionMutation.mutate(confirmAction)}
      />
    </div>
  );
}
