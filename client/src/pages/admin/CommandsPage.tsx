import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Pencil, Plus, Search, Terminal, Trash2 } from 'lucide-react';
import { youTubeEmbedUrl } from '@portfolio/shared';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { AdminHeader, AdminQueryError, errorMessage } from '@/components/admin/AdminShell';
import { Badge, ConfirmDialog, EmptyState, Field, InlineError, Modal, Pagination, Spinner, Toggle } from '@/components/ui';
import { formatDate } from '@/lib/utils';
import type { AdminCommand, CommandCategory, Paginated } from '@/types/api';

interface CommandForm {
  categoryId: string;
  slug: string;
  title: string;
  titleEn: string;
  titleRu: string;
  description: string;
  descriptionEn: string;
  descriptionRu: string;
  command: string;
  instructions: string;
  instructionsEn: string;
  instructionsRu: string;
  prerequisites: string;
  prerequisitesEn: string;
  prerequisitesRu: string;
  warning: string;
  warningEn: string;
  warningRu: string;
  tutorialVideoUrl: string;
  tags: string;
  seoTitle: string;
  seoDescription: string;
  featured: boolean;
  published: boolean;
  sortOrder: number;
}

const EMPTY_FORM: CommandForm = {
  categoryId: '',
  slug: '',
  title: '',
  titleEn: '',
  titleRu: '',
  description: '',
  descriptionEn: '',
  descriptionRu: '',
  command: '',
  instructions: '',
  instructionsEn: '',
  instructionsRu: '',
  prerequisites: '',
  prerequisitesEn: '',
  prerequisitesRu: '',
  warning: '',
  warningEn: '',
  warningRu: '',
  tutorialVideoUrl: '',
  tags: '',
  seoTitle: '',
  seoDescription: '',
  featured: false,
  published: false,
  sortOrder: 0,
};

export default function AdminCommandsPage() {
  const { can } = useAuth();
  const canWrite = can('content.write');
  const canDelete = can('content.delete');
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput.trim(), 350);
  const [status, setStatus] = useState('all');
  const [categoryId, setCategoryId] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CommandForm>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminCommand | null>(null);

  function set<K extends keyof CommandForm>(key: K, value: CommandForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'command-categories'],
    queryFn: () => api.get<{ items: CommandCategory[] }>('/admin/command-categories', { auth: true }),
  });
  const categories = categoriesQuery.data?.items ?? [];

  const params = new URLSearchParams({ page: String(page), limit: '20', status });
  if (search) params.set('search', search);
  if (categoryId) params.set('categoryId', categoryId);

  const listQuery = useQuery({
    queryKey: ['admin', 'commands', params.toString()],
    queryFn: () => api.get<Paginated<AdminCommand>>(`/admin/commands?${params.toString()}`, { auth: true }),
    placeholderData: keepPreviousData,
  });

  const items = listQuery.data?.items ?? [];
  const pagination = listQuery.data?.pagination;
  const err = (field: string) => fieldErrors[field]?.[0];

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(command: AdminCommand) {
    setEditingId(command.id);
    setForm({
      categoryId: command.categoryId ?? '',
      slug: command.slug,
      title: command.title,
      titleEn: command.titleEn ?? '',
      titleRu: command.titleRu ?? '',
      description: command.description,
      descriptionEn: command.descriptionEn ?? '',
      descriptionRu: command.descriptionRu ?? '',
      command: command.command,
      instructions: command.instructions ?? '',
      instructionsEn: command.instructionsEn ?? '',
      instructionsRu: command.instructionsRu ?? '',
      prerequisites: command.prerequisites ?? '',
      prerequisitesEn: command.prerequisitesEn ?? '',
      prerequisitesRu: command.prerequisitesRu ?? '',
      warning: command.warning ?? '',
      warningEn: command.warningEn ?? '',
      warningRu: command.warningRu ?? '',
      tutorialVideoUrl: command.tutorialVideoUrl ?? '',
      tags: command.tags.join(', '),
      seoTitle: command.seoTitle ?? '',
      seoDescription: command.seoDescription ?? '',
      featured: command.featured,
      published: command.published,
      sortOrder: command.sortOrder,
    });
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...form,
        categoryId: form.categoryId || null,
        tags: form.tags
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean),
      };
      if (editingId) return api.put<AdminCommand>(`/admin/commands/${editingId}`, payload, { auth: true });
      return api.post<AdminCommand>('/admin/commands', payload, { auth: true });
    },
    onSuccess: () => {
      toast.success(editingId ? 'Command updated' : 'Command created');
      setModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'commands'] });
      void queryClient.invalidateQueries({ queryKey: ['public', 'commands'] });
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setFieldErrors(error.fieldErrors);
        setFormError(error.message);
      } else setFormError(errorMessage(error));
    },
  });

  const publishMutation = useMutation({
    mutationFn: (command: AdminCommand) => api.put(`/admin/commands/${command.id}`, { published: !command.published }, { auth: true }),
    onSuccess: (_data, command) => {
      toast.success(command.published ? 'Command unpublished' : 'Command published');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'commands'] });
      void queryClient.invalidateQueries({ queryKey: ['public', 'commands'] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/commands/${id}`, { auth: true }),
    onSuccess: () => {
      toast.success('Command deleted');
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'commands'] });
      void queryClient.invalidateQueries({ queryKey: ['public', 'commands'] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <div>
      <AdminHeader
        title="Commands"
        description="Developer command library shown on /commands. Only published commands are public; command text is stored and displayed as plain text and is never executed."
        actions={
          canWrite ? (
            <button type="button" className="btn-primary btn-sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" /> Add command
            </button>
          ) : null
        }
      />

      <div className="admin-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line/[0.08] p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                setPage(1);
              }}
              placeholder="Search commands…"
              className="input input-sm pl-9"
              aria-label="Search commands"
            />
          </div>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="input input-sm lg:w-40"
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Drafts</option>
            <option value="featured">Featured</option>
          </select>
          <select
            value={categoryId}
            onChange={(event) => {
              setCategoryId(event.target.value);
              setPage(1);
            }}
            className="input input-sm lg:w-48"
            aria-label="Filter by category"
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <a href="/admin/command-categories" className="btn-secondary btn-sm lg:ml-auto">
            Manage categories
          </a>
        </div>

        {listQuery.isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner className="h-6 w-6 text-accent" />
          </div>
        ) : listQuery.isError ? (
          <div className="p-5">
            <AdminQueryError error={listQuery.error} onRetry={() => void listQuery.refetch()} />
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={<Terminal className="h-5 w-5" />} title="No commands yet" text="Create your first command or adjust the filters." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line/[0.08] bg-line/[0.02]">
                  <th className="table-th">Command</th>
                  <th className="table-th">Category</th>
                  <th className="table-th">Status</th>
                  <th className="table-th">Order</th>
                  <th className="table-th">Updated</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((command) => (
                  <tr key={command.id} className="border-b border-line/[0.06] last:border-0">
                    <td className="table-td">
                      <p className="font-medium text-ink">{command.title}</p>
                      <p className="mt-0.5 font-mono text-[10.5px] text-muted">/commands/{command.slug}</p>
                    </td>
                    <td className="table-td text-sm text-muted">{command.category?.name ?? '—'}</td>
                    <td className="table-td">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge tone={command.published ? 'success' : 'neutral'}>{command.published ? 'Published' : 'Draft'}</Badge>
                        {command.featured ? <Badge tone="accent">Featured</Badge> : null}
                      </div>
                    </td>
                    <td className="table-td font-mono text-xs text-muted">{command.sortOrder}</td>
                    <td className="table-td text-xs text-muted">{formatDate(command.updatedAt)}</td>
                    <td className="table-td">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          className="icon-btn h-8 w-8"
                          title={command.published ? 'Unpublish' : 'Publish'}
                          aria-label={command.published ? `Unpublish ${command.title}` : `Publish ${command.title}`}
                          disabled={!canWrite || publishMutation.isPending}
                          onClick={() => publishMutation.mutate(command)}
                        >
                          {command.published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                        <button type="button" className="icon-btn h-8 w-8" aria-label={`Edit ${command.title}`} disabled={!canWrite} onClick={() => openEdit(command)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          className="icon-btn h-8 w-8 hover:border-danger/40 hover:text-danger"
                          aria-label={`Delete ${command.title}`}
                          disabled={!canDelete}
                          onClick={() => setDeleteTarget(command)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination ? (
          <div className="border-t border-line/[0.08] p-4">
            <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} onPage={setPage} />
          </div>
        ) : null}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit command' : 'Add command'}
        description="Localized fields fall back to Uzbek when English or Russian is empty. Command text is rendered as plain text and never executed."
        size="xl"
        footer={
          <>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setModalOpen(false)} disabled={saveMutation.isPending}>
              Cancel
            </button>
            <button type="button" className="btn-primary btn-sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? <Spinner /> : null} {editingId ? 'Save command' : 'Create command'}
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
              <Field label="Title (Uzbek)" htmlFor="cmd-title" error={err('title')} required>
                <input id="cmd-title" value={form.title} onChange={(event) => set('title', event.target.value)} className="input" />
              </Field>
              <Field label="Slug" htmlFor="cmd-slug" error={err('slug')} required hint="Used in /commands/:slug.">
                <input id="cmd-slug" value={form.slug} onChange={(event) => set('slug', event.target.value)} className="input font-mono text-xs" placeholder="node-version" />
              </Field>
              <Field label="Category" htmlFor="cmd-category" error={err('categoryId')}>
                <select id="cmd-category" value={form.categoryId} onChange={(event) => set('categoryId', event.target.value)} className="select">
                  <option value="">No category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Sort order" htmlFor="cmd-order" error={err('sortOrder')}>
                <input id="cmd-order" type="number" min={0} value={form.sortOrder} onChange={(event) => set('sortOrder', Number(event.target.value))} className="input" />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Toggle id="cmd-published" checked={form.published} onChange={(next) => set('published', next)} label="Published" description="Visible on the public /commands pages." />
              <Toggle id="cmd-featured" checked={form.featured} onChange={(next) => set('featured', next)} label="Featured" description="Highlighted and sorted first." />
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">Content (uz / en / ru)</h3>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Title EN" htmlFor="cmd-title-en" error={err('titleEn')}>
                <input id="cmd-title-en" value={form.titleEn} onChange={(event) => set('titleEn', event.target.value)} className="input" />
              </Field>
              <Field label="Title RU" htmlFor="cmd-title-ru" error={err('titleRu')}>
                <input id="cmd-title-ru" value={form.titleRu} onChange={(event) => set('titleRu', event.target.value)} className="input" />
              </Field>
            </div>
            <Field label="Short description (Uzbek)" htmlFor="cmd-desc" error={err('description')} required>
              <textarea id="cmd-desc" rows={2} value={form.description} onChange={(event) => set('description', event.target.value)} className="textarea resize-y" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Short description EN" htmlFor="cmd-desc-en" error={err('descriptionEn')}>
                <textarea id="cmd-desc-en" rows={2} value={form.descriptionEn} onChange={(event) => set('descriptionEn', event.target.value)} className="textarea resize-y" />
              </Field>
              <Field label="Short description RU" htmlFor="cmd-desc-ru" error={err('descriptionRu')}>
                <textarea id="cmd-desc-ru" rows={2} value={form.descriptionRu} onChange={(event) => set('descriptionRu', event.target.value)} className="textarea resize-y" />
              </Field>
            </div>
            <Field label="Command text" htmlFor="cmd-text" error={err('command')} required hint="One or more lines. Rendered as plain text, never executed.">
              <textarea id="cmd-text" rows={4} value={form.command} onChange={(event) => set('command', event.target.value)} className="textarea resize-y font-mono text-xs" placeholder={'npm install\nnpm run dev'} />
            </Field>
            <Field label="Tags" htmlFor="cmd-tags" error={err('tags')} hint="Comma separated, e.g. node, version, cli.">
              <input id="cmd-tags" value={form.tags} onChange={(event) => set('tags', event.target.value)} className="input" />
            </Field>
            <Field
              label="YouTube tutorial video"
              htmlFor="cmd-video"
              error={err('tutorialVideoUrl')}
              hint="Optional. watch, youtu.be, embed or shorts link; shown on the public command page."
            >
              <input
                id="cmd-video"
                value={form.tutorialVideoUrl}
                onChange={(event) => set('tutorialVideoUrl', event.target.value)}
                placeholder="https://www.youtube.com/watch?v=…"
                className="input font-mono text-xs"
              />
            </Field>
            {form.tutorialVideoUrl.trim() ? (
              youTubeEmbedUrl(form.tutorialVideoUrl) ? (
                <div className="aspect-video w-full max-w-xl overflow-hidden rounded-xl border border-line/10 bg-black">
                  <iframe
                    src={youTubeEmbedUrl(form.tutorialVideoUrl) as string}
                    title="Tutorial video preview"
                    className="h-full w-full"
                    sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                    allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                </div>
              ) : (
                <p className="text-xs text-danger" role="alert">
                  Enter a valid YouTube URL (youtube.com/watch, youtu.be, embed or shorts).
                </p>
              )
            ) : null}
          </section>

          <section className="space-y-4">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">Instructions, prerequisites, warning</h3>
            {([['instructions', 'Instructions'], ['prerequisites', 'Prerequisites'], ['warning', 'Warning']] as const).map(([key, label]) => (
              <div key={key} className="grid gap-4 sm:grid-cols-3">
                <Field label={`${label} (Uzbek)`} htmlFor={`cmd-${key}`} error={err(key)}>
                  <textarea id={`cmd-${key}`} rows={3} value={form[key]} onChange={(event) => set(key, event.target.value)} className="textarea resize-y" />
                </Field>
                <Field label={`${label} EN`} htmlFor={`cmd-${key}-en`} error={err(`${key}En`)}>
                  <textarea id={`cmd-${key}-en`} rows={3} value={form[`${key}En`]} onChange={(event) => set(`${key}En`, event.target.value)} className="textarea resize-y" />
                </Field>
                <Field label={`${label} RU`} htmlFor={`cmd-${key}-ru`} error={err(`${key}Ru`)}>
                  <textarea id={`cmd-${key}-ru`} rows={3} value={form[`${key}Ru`]} onChange={(event) => set(`${key}Ru`, event.target.value)} className="textarea resize-y" />
                </Field>
              </div>
            ))}
          </section>

          <section className="space-y-4">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">SEO</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="SEO title" htmlFor="cmd-seo-title" error={err('seoTitle')}>
                <input id="cmd-seo-title" value={form.seoTitle} onChange={(event) => set('seoTitle', event.target.value)} className="input" />
              </Field>
              <Field label="SEO description" htmlFor="cmd-seo-desc" error={err('seoDescription')}>
                <textarea id="cmd-seo-desc" rows={2} value={form.seoDescription} onChange={(event) => set('seoDescription', event.target.value)} className="textarea resize-y" />
              </Field>
            </div>
          </section>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete command?"
        message={
          <>
            <span className="font-medium text-ink">{deleteTarget?.title}</span> will be permanently removed.
          </>
        }
        confirmLabel="Delete command"
        destructive
        loading={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
