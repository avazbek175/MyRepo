import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Badge, ConfirmDialog, EmptyState, Field, InlineError, Modal, PageLoader, Spinner, Toggle, ImageUpload } from '@/components/ui';
import { AdminHeader, AdminQueryError, errorMessage } from '@/components/admin/AdminShell';
import type { PageSeo } from '@/types/api';

interface SeoForm {
  route: string;
  title: string;
  description: string;
  keywords: string;
  ogImageUrl: string;
  canonicalUrl: string;
  noIndex: boolean;
}

const EMPTY_FORM: SeoForm = { route: '', title: '', description: '', keywords: '', ogImageUrl: '', canonicalUrl: '', noIndex: false };

const ROUTE_SUGGESTIONS = ['/', '/projects', '/applications', '/blog', '/about', '/contact', '/privacy', '/terms'];

export default function SeoPage() {
  const { can } = useAuth();
  const canWrite = can('content.write');
  const canDelete = can('content.delete');
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PageSeo | null>(null);
  const [form, setForm] = useState<SeoForm>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PageSeo | null>(null);

  const query = useQuery({
    queryKey: ['admin', 'seo'],
    queryFn: () => api.get<{ items: PageSeo[] }>('/admin/seo', { auth: true }),
  });

  const items = (query.data?.items ?? []).filter((item) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return [item.route, item.title, item.description, item.keywords].some((value) => value?.toLowerCase().includes(term));
  });

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(item: PageSeo) {
    setEditing(item);
    setForm({
      route: item.route,
      title: item.title ?? '',
      description: item.description ?? '',
      keywords: item.keywords ?? '',
      ogImageUrl: item.ogImageUrl ?? '',
      canonicalUrl: item.canonicalUrl ?? '',
      noIndex: item.noIndex,
    });
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        route: form.route.trim(),
        title: form.title.trim(),
        description: form.description.trim(),
        keywords: form.keywords.trim(),
        ogImageUrl: form.ogImageUrl.trim(),
        canonicalUrl: form.canonicalUrl.trim(),
        noIndex: form.noIndex,
      };
      if (editing) return api.put<PageSeo>(`/admin/seo/${editing.id}`, payload, { auth: true });
      return api.post<PageSeo>('/admin/seo', payload, { auth: true });
    },
    onSuccess: () => {
      toast.success(editing ? 'SEO entry updated' : 'SEO entry created');
      setModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'seo'] });
      void queryClient.invalidateQueries({ queryKey: ['bootstrap'] });
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setFieldErrors(error.fieldErrors);
        setFormError(error.message);
      } else setFormError(errorMessage(error));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/seo/${id}`, { auth: true }),
    onSuccess: () => {
      toast.success('SEO entry deleted');
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'seo'] });
      void queryClient.invalidateQueries({ queryKey: ['bootstrap'] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (query.isLoading) return <PageLoader label="Loading SEO entries…" />;
  if (query.isError) return <AdminQueryError error={query.error} onRetry={() => void query.refetch()} />;

  const err = (field: string) => fieldErrors[field]?.[0];
  const set = <K extends keyof SeoForm>(key: K, value: SeoForm[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <div>
      <AdminHeader
        title="SEO overrides"
        description="Per-route meta titles, descriptions, Open Graph images and indexing rules. Routes without an override fall back to defaults from Settings."
        actions={
          canWrite ? (
            <button type="button" className="btn-primary btn-sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" /> Add route override
            </button>
          ) : null
        }
      />

      <div className="admin-card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-line/[0.08] p-4">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter routes…" className="input input-sm pl-9" aria-label="Filter SEO routes" />
          </div>
          <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.14em] text-muted">{items.length} route{items.length === 1 ? '' : 's'}</span>
        </div>

        {items.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No SEO overrides"
              text={search ? 'No routes match your filter.' : 'All pages currently use the defaults from Site settings. Add an override for routes that need custom titles or descriptions.'}
              action={
                canWrite ? (
                  <button type="button" className="btn-primary btn-sm" onClick={openCreate}>
                    <Plus className="h-3.5 w-3.5" /> Add route override
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line/[0.08] bg-line/[0.02]">
                  <th className="table-th">Route</th>
                  <th className="table-th">Title</th>
                  <th className="table-th">Description</th>
                  <th className="table-th">Indexing</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-b border-line/[0.06] last:border-0 hover:bg-line/[0.02]">
                    <td className="table-td">
                      <span className="font-mono text-xs text-accent">{item.route}</span>
                    </td>
                    <td className="table-td">
                      <span className="line-clamp-1 max-w-[220px] text-[13px] text-ink">{item.title || <span className="text-muted">Default</span>}</span>
                      {item.title && item.title.length > 60 ? <span className="mt-0.5 block font-mono text-[10px] text-warn">{item.title.length} chars — long titles get truncated</span> : null}
                    </td>
                    <td className="table-td">
                      <span className="line-clamp-2 max-w-[300px] text-xs leading-relaxed text-muted">{item.description || 'Default'}</span>
                    </td>
                    <td className="table-td">{item.noIndex ? <Badge tone="warn">noindex</Badge> : <Badge tone="success">index</Badge>}</td>
                    <td className="table-td text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {canWrite ? (
                          <button type="button" className="icon-btn h-8 w-8" onClick={() => openEdit(item)} aria-label={`Edit SEO for ${item.route}`} title="Edit">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                        {canDelete ? (
                          <button
                            type="button"
                            className="icon-btn h-8 w-8 hover:border-danger/40 hover:text-danger"
                            onClick={() => setDeleteTarget(item)}
                            aria-label={`Delete SEO for ${item.route}`}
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
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit SEO — ${editing.route}` : 'Add SEO override'}
        description="Leave a field empty to fall back to the site defaults. Dynamic routes use patterns like /projects/:slug."
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setModalOpen(false)} disabled={saveMutation.isPending}>
              Cancel
            </button>
            <button type="button" className="btn-primary btn-sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? <Spinner /> : null} {editing ? 'Save changes' : 'Create override'}
            </button>
          </>
        }
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            saveMutation.mutate();
          }}
        >
          {formError ? <InlineError>{formError}</InlineError> : null}
          <Field label="Route" htmlFor="seo-route" error={err('route')} hint="Site path starting with /. Static routes or patterns with :params." required>
            <input id="seo-route" value={form.route} onChange={(event) => set('route', event.target.value)} placeholder="/projects/:slug" className="input font-mono text-xs" list="seo-route-suggestions" />
          </Field>
          <datalist id="seo-route-suggestions">
            {ROUTE_SUGGESTIONS.map((route) => (
              <option key={route} value={route} />
            ))}
          </datalist>
          <div className="flex flex-wrap gap-1.5">
            {ROUTE_SUGGESTIONS.map((route) => (
              <button key={route} type="button" className="chip font-mono" onClick={() => set('route', route)}>
                {route}
              </button>
            ))}
          </div>
          <Field label="Meta title" htmlFor="seo-title" error={err('title')} hint="Aim for 50–60 characters. Up to 120.">
            <input id="seo-title" value={form.title} onChange={(event) => set('title', event.target.value)} className="input" />
          </Field>
          <Field label="Meta description" htmlFor="seo-description" error={err('description')} hint="Aim for 140–160 characters. Up to 300.">
            <textarea id="seo-description" value={form.description} onChange={(event) => set('description', event.target.value)} rows={3} className="textarea resize-y" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Keywords" htmlFor="seo-keywords" error={err('keywords')}>
              <input id="seo-keywords" value={form.keywords} onChange={(event) => set('keywords', event.target.value)} className="input" />
            </Field>
            <Field label="Canonical URL" htmlFor="seo-canonical" error={err('canonicalUrl')}>
              <input id="seo-canonical" value={form.canonicalUrl} onChange={(event) => set('canonicalUrl', event.target.value)} placeholder="https://avazbeksobirov.uz/projects" className="input" />
            </Field>
<ImageUpload
  value={form.ogImageUrl}
  onImagesChange={urls => set('ogImageUrl', urls[0] ?? '')}
  placeholder="Open Graph image"
  maxSize={5 * 1024 * 1024} // 5MB
  showRemove={form.ogImageUrl !== ''}
  removeLabel="Remove OG image"
/>
          </div>
          <Toggle id="seo-noindex" checked={form.noIndex} onChange={(next) => set('noIndex', next)} label="Hide from search engines (noindex)" description="Adds noindex to robots meta and excludes the route from sitemap.xml." />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete SEO override?"
        message={
          <>
            The override for <code className="font-mono text-xs text-accent">{deleteTarget?.route}</code> will be removed and the route falls back to site defaults.
          </>
        }
        confirmLabel="Delete override"
        destructive
        loading={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
