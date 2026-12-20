import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Languages, RotateCcw, Save, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { LOCALES, type Locale } from '@portfolio/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { cn } from '@/lib/utils';
import en from '@/i18n/locales/en';
import uz from '@/i18n/locales/uz';
import ru from '@/i18n/locales/ru';
import { Badge, PageLoader, Spinner } from '@/components/ui';
import { AdminHeader, AdminQueryError, errorMessage } from '@/components/admin/AdminShell';
import type { Paginated, Translation } from '@/types/api';

const BUNDLES: Record<Locale, Record<string, string>> = { en, uz, ru };
const LOCALE_LABELS: Record<Locale, string> = { uz: "O'zbekcha", en: 'English', ru: 'Русский' };
const ALL_KEYS = Object.keys(en);

export default function TranslationsPage() {
  const { can } = useAuth();
  const canWrite = can('content.write');
  const queryClient = useQueryClient();
  const [locale, setLocale] = useState<Locale>('en');
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput.trim().toLowerCase(), 300);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const query = useQuery({
    queryKey: ['admin', 'translations', 'all'],
    queryFn: async () => {
      const items: Translation[] = [];
      let page = 1;
      let totalPages = 1;
      do {
        const res = await api.get<Paginated<Translation>>(`/admin/translations?limit=100&page=${page}`, { auth: true });
        items.push(...res.items);
        totalPages = res.pagination.totalPages;
        page += 1;
      } while (page <= totalPages && page <= 25);
      return items;
    },
  });
  const savedItems = useMemo(() => query.data ?? [], [query.data]);

  const overrides = useMemo(() => {
    const map: Record<Locale, Record<string, string>> = { uz: {}, en: {}, ru: {} };
    for (const item of savedItems) {
      const loc = item.locale.toLowerCase() as Locale;
      if (map[loc]) map[loc][item.key] = item.value;
    }
    return map;
  }, [savedItems]);

  const rows = useMemo(() => {
    return ALL_KEYS.map((key) => {
      const override = overrides[locale][key] ?? '';
      const draft = drafts[`${locale}:${key}`];
      return {
        key,
        base: BUNDLES[locale][key] ?? BUNDLES.en[key] ?? '',
        english: BUNDLES.en[key] ?? '',
        override,
        value: draft !== undefined ? draft : override,
      };
    }).filter((row) => {
      if (!search) return true;
      return row.key.toLowerCase().includes(search) || row.base.toLowerCase().includes(search) || row.english.toLowerCase().includes(search);
    });
  }, [locale, overrides, drafts, search]);

  const dirtyItems = Object.entries(drafts)
    .map(([compound, value]) => {
      const [loc, key] = compound.split(':') as [Locale, string];
      const saved = overrides[loc]?.[key] ?? '';
      return { locale: loc, key, value: value.trim(), saved };
    })
    .filter((item) => item.value !== item.saved);

  const dirtyCount = dirtyItems.length;

  const bulkMutation = useMutation({
    mutationFn: async () => {
      // Cleared fields remove the existing override so the bundled default applies again.
      const removals = dirtyItems.filter((item) => item.value === '' && item.saved !== '');
      const upserts = dirtyItems.filter((item) => item.value !== '').map(({ locale: loc, key, value }) => ({ locale: loc, key, value }));
      if (removals.length === 0 && upserts.length === 0) throw new Error('Nothing to save');
      for (const removal of removals) {
        const existing = savedItems.find((entry) => entry.locale.toLowerCase() === removal.locale && entry.key === removal.key);
        if (existing) await api.delete(`/admin/translations/${existing.id}`, { auth: true });
      }
      if (upserts.length > 0) await api.post<{ items: Translation[] }>('/admin/translations/bulk', { items: upserts }, { auth: true });
      return { removed: removals.length, saved: upserts.length };
    },
    onSuccess: (result) => {
      const parts = [result.saved > 0 ? `${result.saved} override${result.saved === 1 ? '' : 's'} saved` : null, result.removed > 0 ? `${result.removed} removed` : null].filter(Boolean);
      toast.success(parts.join(' · ') || 'Translations updated');
      setDrafts({});
      void queryClient.invalidateQueries({ queryKey: ['admin', 'translations'] });
      void queryClient.invalidateQueries({ queryKey: ['bootstrap'] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  async function removeOverride(key: string) {
    const item = savedItems.find((entry) => entry.locale === locale.toUpperCase() && entry.key === key);
    if (!item) return;
    try {
      await api.delete(`/admin/translations/${item.id}`, { auth: true });
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[`${locale}:${key}`];
        return next;
      });
      toast.success('Override removed — default text restored');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'translations'] });
      void queryClient.invalidateQueries({ queryKey: ['public', 'translations'] });
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  function discard() {
    setDrafts({});
  }

  if (query.isLoading) return <PageLoader label="Loading translations…" />;
  if (query.isError) return <AdminQueryError error={query.error} onRetry={() => void query.refetch()} />;

  return (
    <div>
      <AdminHeader
        title="Translations"
        description="Override interface strings without a deploy. Every key ships with Uzbek, English and Russian defaults; overrides saved here take priority."
        actions={
          canWrite ? (
            <>
              <button type="button" className="btn-secondary btn-sm" disabled={dirtyCount === 0 || bulkMutation.isPending} onClick={discard}>
                <RotateCcw className="h-3.5 w-3.5" /> Discard {dirtyCount > 0 ? `(${dirtyCount})` : ''}
              </button>
              <button type="button" className="btn-primary btn-sm" disabled={dirtyCount === 0 || bulkMutation.isPending} onClick={() => bulkMutation.mutate()}>
                {bulkMutation.isPending ? <Spinner /> : <Save className="h-3.5 w-3.5" />} Save overrides
              </button>
            </>
          ) : null
        }
      />

      <div className="admin-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line/[0.08] p-4 lg:flex-row lg:items-center">
          <div className="flex gap-1 rounded-xl border border-line/10 bg-line/[0.03] p-1">
            {LOCALES.map((item) => {
              const count = ALL_KEYS.filter((key) => overrides[item][key]).length;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setLocale(item)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors',
                    locale === item ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink',
                  )}
                >
                  <Languages className="h-3.5 w-3.5" /> {LOCALE_LABELS[item]}
                  {count > 0 ? <span className="rounded-full bg-black/10 px-1.5 font-mono text-[9.5px]">{count}</span> : null}
                </button>
              );
            })}
          </div>
          <div className="relative flex-1 lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search keys or text…"
              className="input input-sm pl-9"
              aria-label="Search translation keys"
            />
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted lg:ml-auto">
            {rows.length} of {ALL_KEYS.length} keys
          </span>
        </div>

        {rows.length === 0 ? (
          <div className="px-5 py-14 text-center text-sm text-muted">No translation keys match “{searchInput}”.</div>
        ) : (
          <div className={cn('overflow-x-auto', !canWrite && 'opacity-80')}>
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line/[0.08] bg-line/[0.02]">
                  <th className="table-th w-[220px]">Key</th>
                  <th className="table-th">Default ({LOCALE_LABELS[locale]})</th>
                  <th className="table-th w-[42%]">Override</th>
                  <th className="table-th text-right">Reset</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const isDirty = row.value !== row.override;
                  return (
                    <tr key={row.key} className={cn('border-b border-line/[0.06] last:border-0', isDirty && 'bg-accent/[0.04]')}>
                      <td className="table-td align-top">
                        <span className="block break-all font-mono text-[11px] text-accent">{row.key}</span>
                        {row.override ? (
                          <span className="mt-1 inline-block">
                            <Badge tone="success">Overridden</Badge>
                          </span>
                        ) : null}
                      </td>
                      <td className="table-td align-top">
                        <p className="text-[12.5px] leading-relaxed text-ink/80">{row.base}</p>
                        {locale !== 'en' ? <p className="mt-1 text-[11px] leading-relaxed text-muted/70">EN: {row.english}</p> : null}
                      </td>
                      <td className="table-td align-top">
                        <textarea
                          value={row.value}
                          onChange={(event) => setDrafts((prev) => ({ ...prev, [`${locale}:${row.key}`]: event.target.value }))}
                          rows={2}
                          disabled={!canWrite}
                          placeholder={row.base}
                          className="textarea min-h-[58px] resize-y py-2 text-[12.5px] leading-relaxed"
                          aria-label={`Override for ${row.key}`}
                        />
                      </td>
                      <td className="table-td align-top text-right">
                        {canWrite && row.override ? (
                          <button
                            type="button"
                            className="icon-btn h-8 w-8 hover:border-danger/40 hover:text-danger"
                            title="Remove override and restore default"
                            aria-label={`Remove override for ${row.key}`}
                            onClick={() => void removeOverride(row.key)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
        Overrides apply on top of the bundled defaults for the selected language. Use the reset button on a row to remove an override and restore the default text. Empty override fields are not saved by the bulk action.
      </p>
    </div>
  );
}
