import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search, Terminal, X } from 'lucide-react';
import { publicApi } from '@/lib/api';
import { useSite } from '@/contexts/SiteContext';
import { useSeo } from '@/hooks/useSeo';
import { useT } from '@/i18n';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { listingGridClass } from '@/lib/layout';
import { pickField, cn } from '@/lib/utils';
import { PageHeader } from '@/components/public/cards';
import { CommandCard } from '@/components/public/CommandCard';
import { CardSkeleton, EmptyState, ErrorState, Pagination } from '@/components/ui';
import type { CommandCategory, CommandSummary, Pagination as PaginationMeta } from '@/types/api';

export default function CommandsPage() {
  const { locale } = useSite();
  const { t } = useT();
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput.trim(), 300);
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);

  useSeo({
    route: '/commands',
    title: t('commands.title'),
    description: t('commands.description'),
  });

  const categoriesQuery = useQuery({
    queryKey: ['public', 'command-categories'],
    queryFn: () => publicApi.get<{ items: CommandCategory[] }>('/command-categories'),
  });

  const params = new URLSearchParams({ page: String(page), limit: '24' });
  if (search) params.set('search', search);
  if (category) params.set('category', category);

  const listQuery = useQuery({
    queryKey: ['public', 'commands', params.toString()],
    queryFn: () => publicApi.get<{ items: CommandSummary[]; pagination: PaginationMeta }>(`/commands?${params.toString()}`),
    placeholderData: keepPreviousData,
  });

  const items = listQuery.data?.items ?? [];
  const pagination = listQuery.data?.pagination;
  const hasFilters = Boolean(search || category);

  return (
    <div className="container-x py-14 sm:py-20">
      <PageHeader eyebrow={t('commands.eyebrow')} title={t('commands.title')} description={t('commands.description')} />

      <div className="mt-10 flex flex-col gap-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => {
              setSearchInput(event.target.value);
              setPage(1);
            }}
            placeholder={t('commands.searchPlaceholder')}
            className="input pl-9"
            aria-label={t('commands.searchPlaceholder')}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCategory('');
              setPage(1);
            }}
            className={cn('chip', !category && 'chip-active')}
          >
            {t('commands.allCategories')}
          </button>
          {(categoriesQuery.data?.items ?? []).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setCategory(item.slug);
                setPage(1);
              }}
              className={cn('chip', category === item.slug && 'chip-active')}
            >
              {pickField(item as unknown as Record<string, unknown>, 'name', locale)}
              {typeof item.commandCount === 'number' ? <span className="ml-1.5 font-mono text-[9.5px] opacity-60">{item.commandCount}</span> : null}
            </button>
          ))}
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setCategory('');
                setPage(1);
              }}
              className="ml-auto inline-flex items-center gap-1 text-xs text-muted hover:text-ink"
            >
              <X className="h-3 w-3" /> {t('common.clear')}
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-10">
        {listQuery.isLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="card p-5">
                <CardSkeleton count={1} />
              </div>
            ))}
          </div>
        ) : listQuery.isError ? (
          <ErrorState message={t('error.text')} onRetry={() => void listQuery.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Terminal className="h-5 w-5" />}
            title={t('commands.emptyTitle')}
            text={hasFilters ? t('commands.emptyFiltered') : t('commands.emptyText')}
          />
        ) : (
          <>
            <div className={listingGridClass(items.length)}>
              {items.map((command) => (
                <CommandCard key={command.id} command={command} />
              ))}
            </div>
            {pagination ? (
              <Pagination className="mt-12" page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} onPage={setPage} />
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
