import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { publicApi } from '@/lib/api';
import { useSite } from '@/contexts/SiteContext';
import { useSeo } from '@/hooks/useSeo';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useT } from '@/i18n';
import { pickField, cn } from '@/lib/utils';
import { PageHeader, ProjectCard } from '@/components/public/cards';
import { CardSkeleton, EmptyState, ErrorState, Pagination } from '@/components/ui';
import type { Category, Paginated, Project } from '@/types/api';

const SORTS = ['featured', 'newest', 'oldest', 'popular', 'title'] as const;

export default function ProjectsPage() {
  const { locale } = useSite();
  const { t } = useT();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1);
  const category = params.get('category') ?? '';
  const sort = SORTS.includes((params.get('sort') ?? '') as (typeof SORTS)[number]) ? (params.get('sort') as string) : 'featured';
  const [searchInput, setSearchInput] = useState(params.get('search') ?? '');
  const search = useDebouncedValue(searchInput.trim(), 350);

  useSeo({
    route: '/projects',
    title: t('projects.title'),
    description: t('projects.description'),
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
    queryKey: ['public', 'categories', 'PROJECT'],
    queryFn: () => publicApi.get<{ items: Category[] }>('/categories', { kind: 'PROJECT' }),
    staleTime: 120_000,
  });

  const listQuery = useQuery({
    queryKey: ['public', 'projects', { page, search, category, sort }],
    queryFn: () =>
      publicApi.get<Paginated<Project>>('/projects', {
        page,
        limit: 9,
        search: search || undefined,
        category: category || undefined,
        sort,
      }),
    placeholderData: keepPreviousData,
  });

  const hasFilters = Boolean(search || category || sort !== 'featured');
  const clearAll = () => {
    setSearchInput('');
    setParams(new URLSearchParams(), { replace: true });
  };

  return (
    <>
      <PageHeader eyebrow={t('projects.eyebrow')} title={t('projects.title')} description={t('projects.description')}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={t('projects.searchPlaceholder')}
                aria-label={t('common.search')}
                className="input h-12 rounded-full pl-11 pr-10"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted hover:text-ink"
                  aria-label={t('common.clear')}
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>
            <div className="relative sm:w-56">
              <SlidersHorizontal className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <select value={sort} onChange={(event) => update('sort', event.target.value)} className="select h-12 rounded-full pl-9" aria-label="Sort projects">
                {SORTS.map((option) => (
                  <option key={option} value={option}>
                    {t(`projects.sort.${option}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => update('category', '')} className={cn('chip', !category && 'chip-active')}>
              {t('projects.allCategories')}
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
            title={t('projects.empty.title')}
            text={t('projects.empty.text')}
            action={
              <button type="button" className="btn-secondary btn-sm" onClick={clearAll}>
                {t('common.clear')}
              </button>
            }
          />
        ) : (
          <>
            <div className={cn('grid gap-5 sm:grid-cols-2 lg:grid-cols-3', listQuery.isFetching && 'opacity-70 transition-opacity')}>
              {listQuery.data!.items.map((project, index) => (
                <ProjectCard key={project.id} project={project} index={index} />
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
