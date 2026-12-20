import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { DOWNLOAD_PROVIDER_LABELS, PLATFORMS, PLATFORM_LABELS, type Platform } from '@portfolio/shared';
import { publicApi } from '@/lib/api';
import { useSite } from '@/contexts/SiteContext';
import { useSeo } from '@/hooks/useSeo';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useT } from '@/i18n';
import { pickField, cn } from '@/lib/utils';
import { PageHeader, ApplicationCard } from '@/components/public/cards';
import { CardSkeleton, EmptyState, ErrorState, Pagination } from '@/components/ui';
import type { Application, Category, Paginated } from '@/types/api';

const SORTS = ['featured', 'newest', 'popular', 'downloads', 'name'] as const;
const SORT_LABEL_KEYS: Record<(typeof SORTS)[number], string> = {
  featured: 'apps.sort.default',
  newest: 'apps.sort.newest',
  popular: 'apps.sort.popular',
  downloads: 'apps.sort.popular',
  name: 'apps.sort.name',
};

export default function ApplicationsPage() {
  const { locale } = useSite();
  const { t } = useT();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1);
  const category = params.get('category') ?? '';
  const platform = params.get('platform') ?? '';
  const sortParam = params.get('sort') ?? 'featured';
  const sort = SORTS.includes(sortParam as (typeof SORTS)[number]) ? sortParam : 'featured';
  const [searchInput, setSearchInput] = useState(params.get('search') ?? '');
  const search = useDebouncedValue(searchInput.trim(), 350);

  useSeo({
    route: '/applications',
    title: t('apps.title'),
    description: t('apps.description'),
  });

  useEffect(() => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (search) next.set('search', search);
        else next.delete('search');
        next.delete('page');
        return next;
      },
      { replace: true },
    );
  }, [search, setParams]);

  const update = (key: string, value: string) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== 'page') next.delete('page');
        return next;
      },
      { replace: true },
    );
  };

  const categoriesQuery = useQuery({
    queryKey: ['public', 'categories', 'APPLICATION'],
    queryFn: () => publicApi.get<{ items: Category[] }>('/categories', { kind: 'APPLICATION' }),
    staleTime: 120_000,
  });

  const listQuery = useQuery({
    queryKey: ['public', 'applications', { page, search, category, platform, sort }],
    queryFn: () =>
      publicApi.get<Paginated<Application>>('/applications', {
        page,
        limit: 9,
        search: search || undefined,
        category: category || undefined,
        platform: platform || undefined,
        sort,
      }),
    placeholderData: keepPreviousData,
  });

  const hasFilters = Boolean(search || category || platform || sort !== 'featured');
  const clearAll = () => {
    setSearchInput('');
    setParams(new URLSearchParams(), { replace: true });
  };

  return (
    <>
      <PageHeader eyebrow={t('apps.eyebrow')} title={t('apps.title')} description={t('apps.description')}>
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={t('apps.searchPlaceholder')}
                aria-label={t('common.search')}
                className="input h-12 rounded-full pl-11 pr-10"
              />
              {searchInput ? (
                <button type="button" onClick={() => setSearchInput('')} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted hover:text-ink" aria-label={t('common.clear')}>
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>
            <select value={platform} onChange={(event) => update('platform', event.target.value)} className="select h-12 rounded-full sm:w-48" aria-label={t('apps.platforms')}>
              <option value="">{t('apps.allPlatforms')}</option>
              {PLATFORMS.map((item: Platform) => (
                <option key={item} value={item}>
                  {PLATFORM_LABELS[item]}
                </option>
              ))}
            </select>
            <select value={sort} onChange={(event) => update('sort', event.target.value)} className="select h-12 rounded-full sm:w-52" aria-label="Sort applications">
              {SORTS.map((option) => (
                <option key={option} value={option}>
                  {t(SORT_LABEL_KEYS[option])}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => update('category', '')} className={cn('chip', !category && 'chip-active')}>
              {t('apps.allCategories')}
            </button>
            {(categoriesQuery.data?.items ?? []).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => update('category', item.slug)}
                className={cn('chip', category === item.slug && 'chip-active')}
              >
                {pickField(item as unknown as Record<string, unknown>, 'name', locale)}
              </button>
            ))}
            {hasFilters ? (
              <button type="button" onClick={clearAll} className="ml-auto inline-flex items-center gap-1 text-xs text-muted hover:text-ink">
                <X className="h-3 w-3" /> {t('common.clear')}
              </button>
            ) : null}
          </div>
        </div>
      </PageHeader>

      <section className="container-x py-12 sm:py-16">
        {listQuery.isLoading ? (
          <CardSkeleton count={6} />
        ) : listQuery.isError ? (
          <ErrorState message={t('error.text')} onRetry={() => void listQuery.refetch()} />
        ) : (listQuery.data?.items.length ?? 0) === 0 ? (
          <EmptyState
            title={t('apps.empty.title')}
            text={t('apps.empty.text')}
            action={
              <button type="button" className="btn-secondary btn-sm" onClick={clearAll}>
                {t('common.clear')}
              </button>
            }
          />
        ) : (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span>{t('common.results', { count: listQuery.data!.pagination.total })}</span>
              <span className="hidden items-center gap-2 sm:inline-flex">
                Mirrors: {Object.values(DOWNLOAD_PROVIDER_LABELS).join(' · ')}
              </span>
            </div>
            <div className={cn('grid gap-5 sm:grid-cols-2 lg:grid-cols-3', listQuery.isFetching && 'opacity-70 transition-opacity')}>
              {listQuery.data!.items.map((application, index) => (
                <ApplicationCard key={application.id} application={application} index={index} />
              ))}
            </div>
            <Pagination
              className="mt-12"
              page={listQuery.data!.pagination.page}
              totalPages={listQuery.data!.pagination.totalPages}
              total={listQuery.data!.pagination.total}
              onPage={(next) => update('page', String(next))}
            />
          </>
        )}
      </section>
    </>
  );
}
