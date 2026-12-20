import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowUpRight, Calendar, Clock, Eye, Tag as TagIcon } from 'lucide-react';
import { publicApi } from '@/lib/api';
import { useSite } from '@/contexts/SiteContext';
import { useSeo } from '@/hooks/useSeo';
import { useT } from '@/i18n';
import { pickField, formatDate, formatNumber } from '@/lib/utils';
import { Markdown } from '@/components/Markdown';
import { CoverArt, PostCard } from '@/components/public/cards';
import { ErrorState, PageLoader } from '@/components/ui';
import type { BlogPostDetail } from '@/types/api';

export default function BlogPostPage() {
  const { slug = '' } = useParams();
  const { locale, settings } = useSite();
  const { t } = useT();

  const query = useQuery({
    queryKey: ['public', 'post', slug],
    queryFn: () => publicApi.get<BlogPostDetail>(`/blog/${encodeURIComponent(slug)}`),
    enabled: Boolean(slug),
  });

  const post = query.data;
  const title = post ? pickField(post as unknown as Record<string, unknown>, 'title', locale) : t('blog.eyebrow');
  const description = post ? pickField(post as unknown as Record<string, unknown>, 'excerpt', locale) : undefined;

  useSeo({
    route: '/blog/:slug',
    title,
    description,
    image: post?.coverImageUrl,
    type: 'article',
    jsonLd: post
      ? {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: title,
          description,
          image: post.coverImageUrl ?? undefined,
          datePublished: post.publishedAt ?? undefined,
          dateModified: post.updatedAt,
          author: { '@type': 'Person', name: settings?.profileName ?? 'Author' },
          keywords: post.tags.join(', '),
          wordCount: post.content.split(/\s+/).length,
        }
      : null,
  });

  if (query.isLoading) return <PageLoader />;
  if (query.isError || !post) {
    return (
      <div className="container-x py-24">
        <ErrorState title="Article not found" message={t('blog.empty.text')} onRetry={() => void query.refetch()} />
        <div className="mt-6 text-center">
          <Link to="/blog" className="btn-secondary btn-sm">
            <ArrowLeft className="h-3.5 w-3.5" /> {t('blog.backToBlog')}
          </Link>
        </div>
      </div>
    );
  }

  const content = pickField(post as unknown as Record<string, unknown>, 'content', locale);
  const categoryName = post.category ? pickField(post.category as unknown as Record<string, unknown>, 'name', locale) : null;
  const minutes = post.readingMinutes ?? Math.max(1, Math.round(content.split(/\s+/).length / 200));

  return (
    <article>
      <header className="relative overflow-hidden border-b border-line/[0.07] pb-12 pt-10 sm:pb-16 sm:pt-14">
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(65%_70%_at_50%_0%,black,transparent)]" />
        <div className="container-x relative max-w-4xl">
          <Link to="/blog" className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> {t('blog.backToBlog')}
          </Link>
          <div className="mt-8 flex flex-wrap items-center gap-2.5">
            {categoryName ? (
              <Link to={`/blog?category=${post.category?.slug ?? ''}`} className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.16em] text-accent">
                {categoryName}
              </Link>
            ) : null}
            {post.featured ? <span className="rounded-full border border-line/12 px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">Featured</span> : null}
          </div>
          <h1 className="display-title mt-5 text-balance text-4xl leading-[1.06] sm:text-5xl lg:text-[60px]">{title}</h1>
          <p className="mt-5 text-lg leading-relaxed text-muted">{description}</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
            {post.publishedAt ? (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" /> {formatDate(post.publishedAt, locale)}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" /> {t('blog.minRead', { count: minutes })}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Eye className="h-3.5 w-3.5" /> {formatNumber(post.views, locale)}
            </span>
          </div>
        </div>
      </header>

      <div className="container-x max-w-4xl py-10 sm:py-14">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="overflow-hidden rounded-3xl border border-line/10">
          <CoverArt src={post.coverImageUrl} seed={post.title} alt={title} className="aspect-[16/9] w-full" />
        </motion.div>

        <div className="mt-10">
          <Markdown content={content} />
        </div>

        {post.tags.length > 0 ? (
          <div className="mt-12 flex flex-wrap items-center gap-2 border-t border-line/[0.08] pt-8">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">
              <TagIcon className="h-3.5 w-3.5" /> {t('blog.tags')}:
            </span>
            {post.tags.map((tag) => (
              <Link key={tag} to={`/blog?tag=${encodeURIComponent(tag)}`} className="chip">
                #{tag}
              </Link>
            ))}
          </div>
        ) : null}

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line/10 bg-surface p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border border-line/10 bg-accent/15 font-display text-lg font-bold text-accent">
              {(settings?.profileName ?? 'A').slice(0, 1)}
            </div>
            <div>
              <p className="font-display text-base font-semibold text-ink">{settings?.profileName}</p>
              <p className="text-xs text-muted">{settings?.profileTitle}</p>
            </div>
          </div>
          <Link to="/contact" className="btn-primary btn-sm">
            {t('about.contactCta')} <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {post.related.length > 0 ? (
          <section className="mt-16 border-t border-line/[0.08] pt-12">
            <h2 className="display-title text-3xl">{t('blog.related')}</h2>
            <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {post.related.map((item, index) => (
                <PostCard key={item.id} post={item} index={index} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </article>
  );
}
