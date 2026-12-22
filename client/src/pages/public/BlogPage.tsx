import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { publicApi } from '@/lib/api';
import { useSite } from '@/contexts/SiteContext';
import { useSeo } from '@/hooks/useSeo';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useT } from '@/i18n';
import { pickField, cn } from '@/lib/utils';
import { listingGridClass } from '@/lib/layout';
import { PageHeader, PostCard } from '@/components/public/cards';
import { CardSkeleton, EmptyState, ErrorState, Pagination } from '@/components/ui';
import type { BlogPost, Category, Paginated } from '@/types/api';

const SORTS = ['newest', 'oldest', 'popular'] as const;

export default function BlogPage() {
  const { locale } = useSite();
  const { t } = useT();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1);
  const category = params.get('category') ?? '';
  const tag = params.get('tag') ?? '';
  const sortParam = params.get('sort') ?? 'newest';
  const sort = SORTS.includes(sortParam as (typeof SORTS)[number]) ? sortParam : 'newest';
  const [searchInput, setSearchInput] = useState(params.get('search') ?? '');
  const search = useDebouncedValue(searchInput.trim(), 350);

  useSeo({ route: '/blog', title: t('blog.title'), description: t('blog.description') });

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
    queryKey: ['public', 'categories', 'BLOG'],
    queryFn: () => publicApi.get<{ items: Category[] }>('/categories', { kind: 'BLOG' }),
    staleTime: 120_000,
  });

  const listQuery = useQuery({
    queryKey: ['public', 'blog', { page, search, category, tag, sort }],
    queryFn: () =>
      publicApi.get<Paginated<BlogPost>>('/blog', {
        page,
        limit: 9,
        search: search || undefined,
        category: category || undefined,
        tag: tag || undefined,
        sort,
      }),
    placeholderData: keepPreviousData,
  });

  const hasFilters = Boolean(search || category || tag || sort !== 'newest');
  const clearAll = () => {
    setSearchInput('');
    setParams(new URLSearchParams(), { replace: true });
  };

  return (
    <>
      <PageHeader eyebrow={t('blog.eyebrow')} title={t('blog.title')} description={t('blog.description')}>
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={t('blog.searchPlaceholder')}
                aria-label={t('common.search')}
                className="input h-12 rounded-full pl-11 pr-10"
              />
              {searchInput ? (
                <button type="button" onClick={() => setSearchInput('')} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted hover:text-ink" aria-label={t('common.clear')}>
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>
            <select value={sort} onChange={(event) => update('sort', event.target.value)} className="select h-12 rounded-full sm:w-52" aria-label="Sort articles">
              {SORTS.map((option) => (
                <option key={option} value={option}>
                  {t(`blog.sort.${option}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => update('category', '')} className={cn('chip', !category && 'chip-active')}>
              {t('blog.allCategories')}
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
            {tag ? (
              <button type="button" onClick={() => update('tag', '')} className="chip chip-active">
                #{tag} <X className="h-3 w-3" />
              </button>
            ) : null}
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
            title={t('blog.empty.title')}
            text={t('blog.empty.text')}
            action={
              <button type="button" className="btn-secondary btn-sm" onClick={clearAll}>
                {t('common.clear')}
              </button>
            }
          />
        ) : (
          <>
            <div className={cn(listingGridClass(listQuery.data!.items.length), listQuery.isFetching && 'opacity-70 transition-opacity')}>
              {listQuery.data!.items.map((post, index) => (
                <PostCard
                  key={post.id}
                  post={post}
                  index={index}
                  featured={page === 1 && index === 0 && !hasFilters && listQuery.data!.items.length > 1}
                />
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
