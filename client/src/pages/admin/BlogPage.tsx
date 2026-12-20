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
import type { BlogPost, Category, Paginated } from '@/types/api';

interface PostForm {
  slug: string;
  title: string;
  titleEn: string;
  titleRu: string;
  excerpt: string;
  excerptEn: string;
  excerptRu: string;
  content: string;
  contentEn: string;
  contentRu: string;
  coverImageUrl: string;
  categoryId: string;
  tags: string;
  readingMinutes: string;
  featured: boolean;
  published: boolean;
  publishedAt: string;
}

const EMPTY_FORM: PostForm = {
  slug: '',
  title: '',
  titleEn: '',
  titleRu: '',
  excerpt: '',
  excerptEn: '',
  excerptRu: '',
  content: '',
  contentEn: '',
  contentRu: '',
  coverImageUrl: '',
  categoryId: '',
  tags: '',
  readingMinutes: '',
  featured: false,
  published: false,
  publishedAt: '',
};

type ConfirmAction = { type: 'trash' | 'restore' | 'permanent'; post: BlogPost } | null;

export default function AdminBlogPage() {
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
  const [form, setForm] = useState<PostForm>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  const params = useMemo(
    () => ({ page, limit: 10, ...(search ? { search } : {}), ...(status ? { status } : {}) }),
    [page, search, status],
  );

  const listQuery = useQuery({
    queryKey: ['admin', 'blog', params],
    queryFn: () => {
      const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
      return api.get<Paginated<BlogPost>>(`/admin/blog?${qs}`, { auth: true });
    },
    placeholderData: keepPreviousData,
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'categories', 'BLOG', 'all'],
    queryFn: () => api.get<Paginated<Category>>('/admin/categories?kind=BLOG&limit=100', { auth: true }),
  });
  const categories = categoriesQuery.data?.items ?? [];

  function set<K extends keyof PostForm>(key: K, value: PostForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(post: BlogPost) {
    setEditingId(post.id);
    setForm({
      slug: post.slug,
      title: post.title,
      titleEn: post.titleEn ?? '',
      titleRu: post.titleRu ?? '',
      excerpt: post.excerpt,
      excerptEn: post.excerptEn ?? '',
      excerptRu: post.excerptRu ?? '',
      content: post.content,
      contentEn: post.contentEn ?? '',
      contentRu: post.contentRu ?? '',
      coverImageUrl: post.coverImageUrl ?? '',
      categoryId: post.categoryId ?? '',
      tags: post.tags.join(', '),
      readingMinutes: post.readingMinutes === null || post.readingMinutes === undefined ? '' : String(post.readingMinutes),
      featured: post.featured,
      published: post.published,
      publishedAt: toDateInput(post.publishedAt),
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
        excerpt: form.excerpt.trim(),
        excerptEn: form.excerptEn.trim(),
        excerptRu: form.excerptRu.trim(),
        content: form.content.trim(),
        contentEn: form.contentEn.trim(),
        contentRu: form.contentRu.trim(),
        coverImageUrl: form.coverImageUrl.trim(),
        categoryId: form.categoryId || null,
        tags: form.tags
          .split(/[\n,]+/)
          .map((tag) => tag.trim())
          .filter(Boolean),
        readingMinutes: form.readingMinutes.trim() === '' ? null : Number(form.readingMinutes),
        featured: form.featured,
        published: form.published,
        publishedAt: form.publishedAt || null,
      };
      if (editingId) return api.put<BlogPost>(`/admin/blog/${editingId}`, payload, { auth: true });
      return api.post<BlogPost>('/admin/blog', payload, { auth: true });
    },
    onSuccess: () => {
      toast.success(editingId ? 'Article updated' : 'Article created');
      setModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'blog'] });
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
      if (action.type === 'trash') await api.delete(`/admin/blog/${action.post.id}`, { auth: true });
      else if (action.type === 'restore') await api.post(`/admin/blog/${action.post.id}/restore`, undefined, { auth: true });
      else await api.delete(`/admin/blog/${action.post.id}/permanent`, { auth: true });
    },
    onSuccess: (_data, action) => {
      toast.success(action.type === 'trash' ? 'Article moved to trash' : action.type === 'restore' ? 'Article restored' : 'Article permanently deleted');
      setConfirmAction(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'blog'] });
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
        title="Blog"
        description="Long-form articles written in Markdown, available in Uzbek, English and Russian."
        actions={
          canWrite ? (
            <button type="button" className="btn-primary btn-sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" /> Write article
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
              placeholder="Search articles…"
              className="input input-sm pl-9"
              aria-label="Search articles"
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
              title="No articles found"
              text={search || status ? 'Try another search term or status filter.' : 'Write your first article to start publishing on the blog.'}
              action={
                canWrite ? (
                  <button type="button" className="btn-primary btn-sm" onClick={openCreate}>
                    <Plus className="h-3.5 w-3.5" /> Write article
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
                  <th className="table-th">Article</th>
                  <th className="table-th">Topic</th>
                  <th className="table-th">Status</th>
                  <th className="table-th">Views</th>
                  <th className="table-th">Published</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((post) => (
                  <tr key={post.id} className="border-b border-line/[0.06] last:border-0 hover:bg-line/[0.02]">
                    <td className="table-td">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line/10 bg-line/[0.04] text-[9px] font-bold uppercase text-muted">
                          {post.coverImageUrl ? <img src={post.coverImageUrl} alt="" className="h-full w-full object-cover" /> : 'IMG'}
                        </span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 truncate font-medium text-ink">
                            {post.title}
                            {post.featured ? <Star className="h-3 w-3 shrink-0 fill-accent text-accent" /> : null}
                          </p>
                          <p className="mt-0.5 truncate font-mono text-[10.5px] text-muted">/{post.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-td">
                      <span className="text-xs text-muted">{post.category?.name ?? '—'}</span>
                    </td>
                    <td className="table-td">
                      {post.deletedAt ? (
                        <Badge tone="danger">Trash</Badge>
                      ) : post.published ? (
                        <Badge tone="success">Published</Badge>
                      ) : (
                        <Badge tone="warn">Draft</Badge>
                      )}
                    </td>
                    <td className="table-td">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted">
                        <Eye className="h-3.5 w-3.5" /> {post.views}
                      </span>
                    </td>
                    <td className="table-td">
                      <span className="font-mono text-[10.5px] text-muted">{post.publishedAt ? formatDate(post.publishedAt) : '—'}</span>
                    </td>
                    <td className="table-td text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {post.published && !post.deletedAt ? (
                          <a href={`/blog/${post.slug}`} target="_blank" rel="noopener noreferrer" className="icon-btn h-8 w-8" title="View on site" aria-label={`View ${post.title} on site`}>
                            <Eye className="h-3.5 w-3.5" />
                          </a>
                        ) : null}
                        {post.deletedAt ? (
                          <>
                            {canWrite ? (
                              <button
                                type="button"
                                className="icon-btn h-8 w-8 hover:border-accent/40 hover:text-accent"
                                onClick={() => setConfirmAction({ type: 'restore', post })}
                                title="Restore"
                                aria-label={`Restore ${post.title}`}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                            {canDelete ? (
                              <button
                                type="button"
                                className="icon-btn h-8 w-8 hover:border-danger/40 hover:text-danger"
                                onClick={() => setConfirmAction({ type: 'permanent', post })}
                                title="Delete permanently"
                                aria-label={`Delete ${post.title} permanently`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                          </>
                        ) : (
                          <>
                            {canWrite ? (
                              <button type="button" className="icon-btn h-8 w-8" onClick={() => openEdit(post)} title="Edit" aria-label={`Edit ${post.title}`}>
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                            {canWrite ? (
                              <button
                                type="button"
                                className="icon-btn h-8 w-8 hover:border-danger/40 hover:text-danger"
                                onClick={() => setConfirmAction({ type: 'trash', post })}
                                title="Move to trash"
                                aria-label={`Move ${post.title} to trash`}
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit article' : 'Write article'}
        description="Content is rendered as GitHub-flavoured Markdown. Reading time is estimated automatically when left empty."
        size="xl"
        footer={
          <>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setModalOpen(false)} disabled={saveMutation.isPending}>
              Cancel
            </button>
            <button type="button" className="btn-primary btn-sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? <Spinner /> : null} {editingId ? 'Save changes' : 'Create article'}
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
            <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">Article details</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title (Uzbek)" htmlFor="post-title" error={err('title')} required>
                <input id="post-title" value={form.title} onChange={(event) => set('title', event.target.value)} placeholder="Maqola sarlavhasi" className="input" />
              </Field>
              <Field label="Slug" htmlFor="post-slug" error={err('slug')} hint="Used in /blog/:slug." required>
                <input id="post-slug" value={form.slug} onChange={(event) => set('slug', event.target.value)} placeholder="my-article" className="input font-mono text-xs" />
              </Field>
              <Field label="Title (English)" htmlFor="post-title-en" error={err('titleEn')}>
                <input id="post-title-en" value={form.titleEn} onChange={(event) => set('titleEn', event.target.value)} className="input" />
              </Field>
              <Field label="Title (Russian)" htmlFor="post-title-ru" error={err('titleRu')}>
                <input id="post-title-ru" value={form.titleRu} onChange={(event) => set('titleRu', event.target.value)} className="input" />
              </Field>
              <Field label="Topic" htmlFor="post-category" error={err('categoryId')}>
                <select id="post-category" value={form.categoryId} onChange={(event) => set('categoryId', event.target.value)} className="select">
                  <option value="">No topic</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Tags" htmlFor="post-tags" error={err('tags')} hint="Comma separated, up to 15 tags.">
                <input id="post-tags" value={form.tags} onChange={(event) => set('tags', event.target.value)} placeholder="TypeScript, Architecture" className="input" />
              </Field>
              <ImageUpload
                value={form.coverImageUrl}
                onImagesChange={urls => set('coverImageUrl', urls[0] ?? '')}
                placeholder="Article cover image"
                maxSize={5 * 1024 * 1024} // 5MB
                showRemove={form.coverImageUrl !== ''}
                removeLabel="Remove cover"
              />
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">Excerpts</h3>
            <Field label="Excerpt (Uzbek)" htmlFor="post-excerpt" error={err('excerpt')} required hint="10–400 characters shown on cards and at the top of the article.">
              <textarea id="post-excerpt" value={form.excerpt} onChange={(event) => set('excerpt', event.target.value)} rows={2} className="textarea resize-y" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Excerpt (English)" htmlFor="post-excerpt-en" error={err('excerptEn')}>
                <textarea id="post-excerpt-en" value={form.excerptEn} onChange={(event) => set('excerptEn', event.target.value)} rows={2} className="textarea resize-y" />
              </Field>
              <Field label="Excerpt (Russian)" htmlFor="post-excerpt-ru" error={err('excerptRu')}>
                <textarea id="post-excerpt-ru" value={form.excerptRu} onChange={(event) => set('excerptRu', event.target.value)} rows={2} className="textarea resize-y" />
              </Field>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">Content (Markdown)</h3>
            <Field label="Content (Uzbek)" htmlFor="post-content" error={err('content')} required>
              <textarea id="post-content" value={form.content} onChange={(event) => set('content', event.target.value)} rows={12} className="textarea resize-y font-mono text-[12.5px] leading-relaxed" />
            </Field>
            <div className="grid gap-4 lg:grid-cols-2">
              <Field label="Content (English)" htmlFor="post-content-en" error={err('contentEn')}>
                <textarea id="post-content-en" value={form.contentEn} onChange={(event) => set('contentEn', event.target.value)} rows={10} className="textarea resize-y font-mono text-[12.5px] leading-relaxed" />
              </Field>
              <Field label="Content (Russian)" htmlFor="post-content-ru" error={err('contentRu')}>
                <textarea id="post-content-ru" value={form.contentRu} onChange={(event) => set('contentRu', event.target.value)} rows={10} className="textarea resize-y font-mono text-[12.5px] leading-relaxed" />
              </Field>
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <Field label="Reading time (minutes)" htmlFor="post-reading" error={err('readingMinutes')} hint="Leave empty to estimate automatically from the content.">
              <input id="post-reading" type="number" min={1} max={240} value={form.readingMinutes} onChange={(event) => set('readingMinutes', event.target.value)} className="input" placeholder="Auto" />
            </Field>
            <Field label="Published date" htmlFor="post-published-at" error={err('publishedAt')} hint="Leave empty to use the publish time.">
              <input id="post-published-at" type="date" value={form.publishedAt} onChange={(event) => set('publishedAt', event.target.value)} className="input" />
            </Field>
            <Toggle id="post-featured" checked={form.featured} onChange={(next) => set('featured', next)} label="Featured article" description="Featured articles are highlighted in the blog listing." />
            <Toggle id="post-published" checked={form.published} onChange={(next) => set('published', next)} label="Published" description="Drafts stay hidden from visitors." />
          </section>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.type === 'trash' ? 'Move article to trash?' : confirmAction?.type === 'restore' ? 'Restore article?' : 'Delete permanently?'}
        message={
          confirmAction?.type === 'trash' ? (
            <>
              <span className="font-medium text-ink">{confirmAction.post.title}</span> will be unpublished and moved to trash. You can restore it later.
            </>
          ) : confirmAction?.type === 'restore' ? (
            <>
              <span className="font-medium text-ink">{confirmAction.post.title}</span> will be restored from trash. It stays a draft until you publish it again.
            </>
          ) : (
            <>
              <span className="font-medium text-ink">{confirmAction?.post.title}</span> will be permanently deleted. This cannot be undone.
            </>
          )
        }
        confirmLabel={confirmAction?.type === 'trash' ? 'Move to trash' : confirmAction?.type === 'restore' ? 'Restore article' : 'Delete permanently'}
        destructive={confirmAction?.type !== 'restore'}
        loading={actionMutation.isPending}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => confirmAction && actionMutation.mutate(confirmAction)}
      />
    </div>
  );
}
