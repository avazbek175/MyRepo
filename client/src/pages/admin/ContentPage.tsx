import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Braces, Check, Code2, FileText, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { LOCALES } from '@portfolio/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { formatRelative, cn } from '@/lib/utils';
import { ConfirmDialog, Field, InlineError, Modal, PageLoader, Spinner, Toggle } from '@/components/ui';
import { AdminHeader, AdminQueryError, errorMessage } from '@/components/admin/AdminShell';
import type { ContentBlock, Localized } from '@/types/api';

const BLOCK_META: Record<string, { label: string; description: string }> = {
  hero: { label: 'Hero section', description: 'Headline, calls to action and stats on the homepage.' },
  about: { label: 'About', description: 'Bio, philosophy, quote and highlights on the About page.' },
  home: { label: 'Homepage sections', description: 'Eyebrows, headings and descriptions for each homepage section.' },
  contact: { label: 'Contact page', description: 'Form labels, validation copy and confirmation message.' },
  seoDefaults: { label: 'SEO defaults', description: 'Title suffix and default description used when no page override exists.' },
  privacy: { label: 'Privacy policy', description: 'Markdown content of the privacy page.' },
  terms: { label: 'Terms of use', description: 'Markdown content of the terms page.' },
};

const CORE_KEYS = ['hero', 'home'];

function humanize(key: string): string {
  const special: Record<string, string> = {
    cta: 'CTA',
    seo: 'SEO',
    url: 'URL',
    urls: 'URLs',
    id: 'ID',
  };
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase())
    .split(' ')
    .map((part) => special[part.toLowerCase()] ?? part)
    .join(' ');
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isLocalized(value: unknown): value is Localized {
  if (!isPlainObject(value)) return false;
  const keys = Object.keys(value);
  return keys.length === 3 && LOCALES.every((locale) => typeof value[locale] === 'string');
}

function emptyLocalized(): Localized {
  return { uz: '', en: '', ru: '' };
}

function newArrayItem(fieldKey: string): unknown {
  if (fieldKey === 'stats') return { value: '', label: emptyLocalized() };
  if (fieldKey === 'highlights') return { title: emptyLocalized(), description: emptyLocalized() };
  return emptyLocalized();
}

function LocaleInput({
  label,
  value,
  onChange,
  multiline,
  rows = 3,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center gap-2 font-mono text-[9.5px] font-medium uppercase tracking-[0.18em] text-muted">
        <span className="rounded bg-line/[0.07] px-1.5 py-0.5 text-accent">{label}</span>
      </span>
      {multiline ? (
        <textarea value={value} onChange={(event) => onChange(event.target.value)} rows={rows} placeholder={placeholder} className="textarea resize-y text-[13px] leading-relaxed" />
      ) : (
        <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="input text-[13.5px]" />
      )}
    </label>
  );
}

function LocalizedEditor({
  label,
  value,
  onChange,
  multiline,
}: {
  label?: string;
  value: Localized;
  onChange: (next: Localized) => void;
  multiline?: boolean;
}) {
  return (
    <div>
      {label ? <p className="label">{label}</p> : null}
      <div className={cn('grid gap-3', multiline ? 'lg:grid-cols-3' : 'md:grid-cols-3')}>
        {LOCALES.map((locale) => (
          <LocaleInput
            key={locale}
            label={locale}
            value={value[locale] ?? ''}
            onChange={(next) => onChange({ ...value, [locale]: next })}
            multiline={multiline}
            rows={label && /body|bio|philosophy|description/i.test(label) ? 5 : 3}
          />
        ))}
      </div>
    </div>
  );
}

function ValueEditor({
  fieldKey,
  value,
  onChange,
  depth = 0,
}: {
  fieldKey: string;
  value: unknown;
  onChange: (next: unknown) => void;
  depth?: number;
}) {
  const label = humanize(fieldKey);
  const long = /body|bio|philosophy|description|intro|quote|subtitle|responseNote/i.test(fieldKey);

  if (isLocalized(value)) {
    return <LocalizedEditor label={depth === 0 ? label : undefined} value={value} onChange={onChange} multiline={depth === 0 && long} />;
  }

  if (Array.isArray(value)) {
    const limit = fieldKey === 'stats' ? 4 : fieldKey === 'highlights' ? 6 : 12;
    const items = value;
    return (
      <div>
        {depth === 0 ? <p className="label">{label}</p> : null}
        <div className="space-y-3">
          {items.map((item, index) => (
            <div key={index} className="rounded-2xl border border-line/10 bg-line/[0.02] p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                  {label} · {String(index + 1).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-muted transition-colors hover:bg-danger/10 hover:text-danger"
                  onClick={() => onChange(items.filter((_, i) => i !== index))}
                >
                  <Trash2 className="h-3 w-3" /> Remove
                </button>
              </div>
              {isLocalized(item) ? (
                <LocalizedEditor value={item} onChange={(next) => onChange(items.map((entry, i) => (i === index ? next : entry)))} />
              ) : isPlainObject(item) ? (
                <div className="space-y-4">
                  {Object.entries(item).map(([key, val]) => (
                    <ValueEditor
                      key={key}
                      fieldKey={key}
                      value={val}
                      depth={depth + 1}
                      onChange={(next) => onChange(items.map((entry, i) => (i === index ? { ...(entry as Record<string, unknown>), [key]: next } : entry)))}
                    />
                  ))}
                </div>
              ) : (
                <input
                  value={String(item ?? '')}
                  onChange={(event) => onChange(items.map((entry, i) => (i === index ? event.target.value : entry)))}
                  className="input"
                />
              )}
            </div>
          ))}
          {items.length < limit ? (
            <button type="button" className="btn-secondary btn-sm" onClick={() => onChange([...items, newArrayItem(fieldKey)])}>
              <Plus className="h-3.5 w-3.5" /> Add {humanize(fieldKey).toLowerCase()}
            </button>
          ) : (
            <p className="text-[11px] text-muted">Maximum of {limit} items reached.</p>
          )}
        </div>
      </div>
    );
  }

  if (isPlainObject(value)) {
    return (
      <div className="space-y-4">
        {depth === 0 && label ? <p className="label">{label}</p> : null}
        <div className={cn('grid gap-4', depth === 0 && 'md:grid-cols-2')}>
          {Object.entries(value).map(([key, val]) => (
            <div key={key} className={cn(isLocalized(val) && depth === 0 && 'md:col-span-2')}>
              <ValueEditor fieldKey={key} value={val} depth={depth + 1} onChange={(next) => onChange({ ...value, [key]: next })} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (typeof value === 'boolean') {
    return <Toggle checked={value} onChange={onChange} label={label} />;
  }

  if (typeof value === 'number') {
    return (
      <label className="block">
        {depth === 0 ? <span className="label">{label}</span> : null}
        <input type="number" value={value} onChange={(event) => onChange(Number(event.target.value))} className="input" />
      </label>
    );
  }

  return (
    <label className="block">
      {depth === 0 ? <span className="label">{label}</span> : null}
      {long ? (
        <textarea value={String(value ?? '')} onChange={(event) => onChange(event.target.value)} rows={4} className="textarea resize-y" />
      ) : (
        <input value={String(value ?? '')} onChange={(event) => onChange(event.target.value)} className="input" />
      )}
    </label>
  );
}

export default function ContentPage() {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const canWrite = can('content.write');
  const canDelete = can('content.delete');

  const query = useQuery({
    queryKey: ['admin', 'content'],
    queryFn: () => api.get<{ items: ContentBlock[] }>('/admin/content', { auth: true }),
  });

  const blocks = useMemo(() => query.data?.items ?? [], [query.data]);
  const [selectedKey, setSelectedKey] = useState<string>('hero');
  const selected = useMemo(() => blocks.find((block) => block.key === selectedKey) ?? null, [blocks, selectedKey]);
  const [draft, setDraft] = useState<Record<string, unknown> | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContentBlock | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newJson, setNewJson] = useState('{\n  \n}');
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) {
      setDraft(null);
      return;
    }
    setDraft(JSON.parse(JSON.stringify(selected.value)) as Record<string, unknown>);
  }, [selected]);

  const dirty = Boolean(selected && draft && JSON.stringify(draft) !== JSON.stringify(selected.value));

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selected || !draft) throw new Error('Nothing to save');
      return api.put<ContentBlock>(`/admin/content/${selected.key}`, { value: draft }, { auth: true });
    },
    onSuccess: () => {
      toast.success('Content block saved');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'content'] });
      void queryClient.invalidateQueries({ queryKey: ['bootstrap'] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (key: string) => api.delete(`/admin/content/${key}`, { auth: true }),
    onSuccess: () => {
      toast.success('Content block deleted');
      setDeleteTarget(null);
      if (selectedKey === deleteTarget?.key) setSelectedKey('hero');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'content'] });
      void queryClient.invalidateQueries({ queryKey: ['bootstrap'] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(newJson);
      } catch {
        throw new Error('Value must be valid JSON');
      }
      if (!isPlainObject(parsed)) throw new Error('Value must be a JSON object');
      return api.put<ContentBlock>(`/admin/content/${newKey.trim()}`, { value: parsed }, { auth: true });
    },
    onSuccess: (created) => {
      toast.success('Content block created');
      setCreateOpen(false);
      setNewKey('');
      setNewJson('{\n  \n}');
      setCreateError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'content'] });
      setSelectedKey(created.key);
    },
    onError: (error) => setCreateError(errorMessage(error)),
  });

  if (query.isLoading) return <PageLoader label="Loading content…" />;
  if (query.isError) return <AdminQueryError error={query.error} onRetry={() => void query.refetch()} />;

  const meta = selected ? BLOCK_META[selected.key] : null;

  return (
    <div>
      <AdminHeader
        title="Content blocks"
        description="Every headline, paragraph and label on the public site. Edit the three languages side by side and save."
        actions={
          canWrite ? (
            <button type="button" className="btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> New block
            </button>
          ) : null
        }
      />

      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <aside className="space-y-2 lg:sticky lg:top-24 lg:self-start">
          {blocks.map((block) => {
            const itemMeta = BLOCK_META[block.key];
            const active = block.key === selectedKey;
            return (
              <div
                key={block.key}
                className={cn(
                  'group flex items-center gap-2 rounded-2xl border px-3 py-3 transition-colors',
                  active ? 'border-accent/40 bg-accent/[0.08]' : 'border-line/[0.08] bg-surface/70 hover:border-line/25',
                )}
              >
                <button
                  type="button"
                  onClick={() => setSelectedKey(block.key)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-xl', active ? 'bg-accent text-accent-ink' : 'bg-line/[0.05] text-muted')}>
                    {itemMeta ? <FileText className="h-3.5 w-3.5" /> : <Braces className="h-3.5 w-3.5" />}
                  </span>
                  <span className="min-w-0">
                    <span className={cn('block truncate text-[13px] font-medium', active ? 'text-ink' : 'text-ink/80')}>{itemMeta?.label ?? block.key}</span>
                    <span className="mt-0.5 block truncate font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">
                      {block.key} · {formatRelative(block.updatedAt)}
                    </span>
                  </span>
                </button>
                {canDelete && !CORE_KEYS.includes(block.key) ? (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(block)}
                    className="rounded-lg p-1.5 text-muted/60 opacity-0 transition-all hover:bg-danger/10 hover:text-danger group-hover:opacity-100 focus:opacity-100"
                    aria-label={`Delete ${block.key} content block`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            );
          })}
        </aside>

        <section className="admin-card min-w-0 p-5 sm:p-6">
          {!selected || !draft ? (
            <div className="py-16 text-center text-sm text-muted">Select a content block to edit it.</div>
          ) : (
            <>
              <div className="mb-6 flex flex-col gap-4 border-b border-line/[0.08] pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-xl font-semibold tracking-tight text-ink">{meta?.label ?? selected.key}</h3>
                    {meta ? <span className="tag">core</span> : <span className="tag">custom</span>}
                    {dirty ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-warn/10 px-2 py-0.5 text-[10.5px] font-medium text-warn">
                        <AlertTriangle className="h-3 w-3" /> Unsaved changes
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 text-sm text-muted">{meta?.description ?? 'Custom content block stored as JSON and available through the public content API.'}</p>
                </div>
                {canWrite ? (
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      disabled={!dirty || saveMutation.isPending}
                      onClick={() => setDraft(JSON.parse(JSON.stringify(selected.value)) as Record<string, unknown>)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Reset
                    </button>
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      disabled={!dirty || saveMutation.isPending}
                      onClick={() => saveMutation.mutate()}
                    >
                      {saveMutation.isPending ? <Spinner /> : <Save className="h-3.5 w-3.5" />} Save changes
                    </button>
                  </div>
                ) : null}
              </div>

              {!canWrite ? (
                <div className="mb-5 flex items-center gap-2 rounded-xl border border-line/10 bg-line/[0.03] px-3.5 py-2.5 text-xs text-muted">
                  <Check className="h-3.5 w-3.5 text-accent" /> You have read-only access to content blocks.
                </div>
              ) : null}

              <div className={cn('space-y-7', !canWrite && 'pointer-events-none opacity-80')}>
                {Object.entries(draft).map(([key, value]) => (
                  <ValueEditor key={key} fieldKey={key} value={value} onChange={(next) => setDraft((prev) => ({ ...(prev ?? {}), [key]: next }))} />
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete content block?"
        message={
          <>
            This permanently removes <code className="font-mono text-xs text-accent">{deleteTarget?.key}</code> from the CMS. Public pages that reference it fall back to bundled defaults. This cannot be undone.
          </>
        }
        confirmLabel="Delete block"
        loading={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.key)}
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create content block"
        description="Custom blocks are stored as JSON and exposed under /api/v1/public/content. Core blocks validate against a strict schema."
        footer={
          <>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </button>
            <button type="button" className="btn-primary btn-sm" disabled={createMutation.isPending || !newKey.trim()} onClick={() => createMutation.mutate()}>
              {createMutation.isPending ? <Spinner /> : <Plus className="h-3.5 w-3.5" />} Create block
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {createError ? <InlineError>{createError}</InlineError> : null}
          <Field label="Block key" htmlFor="new-block-key" hint="Lowercase letters, numbers, dots and dashes. Example: testimonials or home.faq.">
            <input id="new-block-key" value={newKey} onChange={(event) => setNewKey(event.target.value)} placeholder="testimonials" className="input font-mono text-xs" />
          </Field>
          <Field label="JSON value" htmlFor="new-block-json" hint="Must be a JSON object.">
            <div className="relative">
              <Code2 className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted" />
              <textarea
                id="new-block-json"
                value={newJson}
                onChange={(event) => setNewJson(event.target.value)}
                rows={9}
                spellCheck={false}
                className="textarea resize-y pl-10 font-mono text-xs leading-relaxed"
              />
            </div>
          </Field>
        </div>
      </Modal>
    </div>
  );
}
