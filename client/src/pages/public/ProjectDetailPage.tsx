import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowUpRight, Calendar, Eye, Github, Globe, Layers } from 'lucide-react';
import { publicApi } from '@/lib/api';
import { useSite } from '@/contexts/SiteContext';
import { useSeo } from '@/hooks/useSeo';
import { useT } from '@/i18n';
import { pickField, formatDate, formatNumber, decorativeGradient } from '@/lib/utils';
import { Markdown } from '@/components/Markdown';
import { CoverArt, ProjectCard } from '@/components/public/cards';
import { ErrorState, PageLoader } from '@/components/ui';
import type { ProjectDetail } from '@/types/api';

export default function ProjectDetailPage() {
  const { slug = '' } = useParams();
  const { locale } = useSite();
  const { t } = useT();

  const query = useQuery({
    queryKey: ['public', 'project', slug],
    queryFn: () => publicApi.get<ProjectDetail>(`/projects/${encodeURIComponent(slug)}`),
    enabled: Boolean(slug),
  });

  const project = query.data;
  const title = project ? pickField(project as unknown as Record<string, unknown>, 'title', locale) : t('projects.eyebrow');

  useSeo({
    route: '/projects/:slug',
    title,
    description: project ? pickField(project as unknown as Record<string, unknown>, 'shortDescription', locale) : undefined,
    image: project?.coverImageUrl,
    type: 'article',
    jsonLd: project
      ? {
          '@context': 'https://schema.org',
          '@type': 'CreativeWork',
          name: title,
          description: pickField(project as unknown as Record<string, unknown>, 'shortDescription', locale),
          image: project.coverImageUrl ?? undefined,
          datePublished: project.publishedAt ?? undefined,
          keywords: project.technologies.join(', '),
        }
      : null,
  });

  if (query.isLoading) return <PageLoader />;
  if (query.isError || !project) {
    return (
      <div className="container-x py-24">
        <ErrorState title="Project not found" message={t('projects.empty.text')} onRetry={() => void query.refetch()} />
        <div className="mt-6 text-center">
          <Link to="/projects" className="btn-secondary btn-sm">
            <ArrowLeft className="h-3.5 w-3.5" /> {t('projects.back')}
          </Link>
        </div>
      </div>
    );
  }

  const categoryName = project.category ? pickField(project.category as unknown as Record<string, unknown>, 'name', locale) : null;
  const description = pickField(project as unknown as Record<string, unknown>, 'description', locale);
  const shortDescription = pickField(project as unknown as Record<string, unknown>, 'shortDescription', locale);

  return (
    <article>
      <header className="relative overflow-hidden border-b border-line/[0.07] pb-12 pt-10 sm:pb-16 sm:pt-14">
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(65%_70%_at_50%_0%,black,transparent)]" />
        <div className="container-x relative">
          <Link to="/projects" className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> {t('projects.back')}
          </Link>
          <div className="mt-8 flex flex-wrap items-center gap-2.5">
            {categoryName ? <span className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.16em] text-accent">{categoryName}</span> : null}
            {project.featured ? <span className="rounded-full border border-line/12 px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">Featured</span> : null}
          </div>
          <h1 className="display-title mt-5 max-w-4xl text-balance text-4xl leading-[1.04] sm:text-5xl lg:text-[64px]">{title}</h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">{shortDescription}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {project.liveUrl ? (
              <a href={project.liveUrl} target="_blank" rel="noopener noreferrer" className="btn-primary">
                <Globe className="h-4 w-4" /> {t('projects.live')} <ArrowUpRight className="h-4 w-4" />
              </a>
            ) : null}
            {project.githubUrl ? (
              <a href={project.githubUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                <Github className="h-4 w-4" /> {t('projects.source')} <ArrowUpRight className="h-4 w-4" />
              </a>
            ) : null}
            <div className="flex items-center gap-4 pl-1 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5" /> {formatNumber(project.views, locale)}
              </span>
              {project.publishedAt ? (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" /> {formatDate(project.publishedAt, locale)}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <div className="container-x py-10 sm:py-14">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="overflow-hidden rounded-3xl border border-line/10">
          <CoverArt src={project.coverImageUrl} seed={project.title} alt={title} className="aspect-[16/9] w-full sm:aspect-[21/9]" />
        </motion.div>

        <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0">
            <p className="eyebrow">{t('projects.caseStudy')}</p>
            <h2 className="display-title mt-3 text-3xl sm:text-4xl">Overview</h2>
            <Markdown content={description} className="mt-6" />

            {project.gallery.length > 0 ? (
              <section className="mt-14">
                <h2 className="display-title text-2xl sm:text-3xl">{t('projects.gallery')}</h2>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {project.gallery.map((url, index) => (
                    <a
                      key={`${url}-${index}`}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group overflow-hidden rounded-2xl border border-line/10"
                    >
                      <img
                        src={url}
                        alt={`${title} — screenshot ${index + 1}`}
                        loading="lazy"
                        className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </a>
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
            <div className="card p-5 sm:p-6">
              <h3 className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">{t('projects.technologies')}</h3>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {project.technologies.map((tech) => (
                  <span key={tech} className="tag">
                    {tech}
                  </span>
                ))}
              </div>
            </div>
            <div className="card space-y-3 p-5 text-sm sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">Published</span>
                <span className="font-medium text-ink">{formatDate(project.publishedAt, locale)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">Views</span>
                <span className="font-medium text-ink">{formatNumber(project.views, locale)}</span>
              </div>
              {categoryName ? (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted">{t('apps.category')}</span>
                  <span className="font-medium text-ink">{categoryName}</span>
                </div>
              ) : null}
            </div>
            <div className="relative overflow-hidden rounded-2xl border border-line/10 p-5" style={{ background: decorativeGradient(project.title) }}>
              <Layers className="h-5 w-5 text-white/80" />
              <p className="mt-3 font-display text-lg font-semibold leading-snug text-white">Have a similar idea?</p>
              <Link to="/contact" className="btn-primary btn-sm mt-4">
                Let’s talk <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </aside>
        </div>

        {project.related.length > 0 ? (
          <section className="mt-20 border-t border-line/[0.08] pt-14">
            <h2 className="display-title text-3xl sm:text-4xl">{t('projects.related')}</h2>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {project.related.map((item, index) => (
                <ProjectCard key={item.id} project={item} index={index} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </article>
  );
}
