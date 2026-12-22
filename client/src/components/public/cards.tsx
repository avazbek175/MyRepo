import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Clock, Download, Eye, Layers, Star } from 'lucide-react';
import { pickField, formatDate, formatNumber, formatBytes, decorativeGradient, platformLabel, cn } from '@/lib/utils';
import { useSite } from '@/contexts/SiteContext';
import { useT } from '@/i18n';
import { Badge } from '@/components/ui';
import type { Application, BlogPost, Project } from '@/types/api';

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  align = 'left',
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: { label: string; to: string };
  align?: 'left' | 'center';
}) {
  return (
    <div className={cn('flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between', align === 'center' && 'sm:flex-col sm:items-center sm:text-center')}>
      <div className={cn('max-w-2xl', align === 'center' && 'mx-auto')}>
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h2 className="display-title mt-3 text-balance text-3xl leading-[1.08] sm:text-4xl lg:text-[44px]">{title}</h2>
        {description ? <p className="mt-4 text-[15px] leading-relaxed text-muted sm:text-base">{description}</p> : null}
      </div>
      {action ? (
        <Link to={action.to} className="btn-secondary btn-sm shrink-0 self-start sm:self-auto">
          {action.label} <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      ) : null}
    </div>
  );
}

export function CoverArt({
  src,
  seed,
  alt,
  className,
  children,
}: {
  src?: string | null;
  seed: string;
  alt: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn('relative overflow-hidden bg-line/[0.04]', className)}>
      {src ? (
        <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
      ) : (
        <div className="flex h-full w-full items-center justify-center" style={{ background: decorativeGradient(seed) }}>
          <span className="font-display text-4xl font-bold uppercase tracking-tighter text-white/85">{seed.slice(0, 2)}</span>
        </div>
      )}
      {children}
    </div>
  );
}

export function ProjectCard({ project, index = 0 }: { project: Project; index?: number }) {
  const { locale } = useSite();
  const title = pickField(project, 'title', locale);
  const short = pickField(project, 'shortDescription', locale);
  const categoryName = project.category ? pickField(project.category, 'name', locale) : null;

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.45, delay: Math.min(index * 0.07, 0.3) }}
      className="group card relative flex h-full flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-accent/30 hover:shadow-[0_24px_60px_-32px_rgb(var(--c-accent)/0.35)]"
    >
      <Link to={`/projects/${project.slug}`} className="flex h-full flex-col" aria-label={title}>
        <CoverArt src={project.coverImageUrl} seed={project.title} alt={title} className="aspect-[16/10] w-full">
          {project.featured ? (
            <span className="absolute left-4 top-4 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-accent backdrop-blur">
              <Star className="h-3 w-3 fill-current" /> Featured
            </span>
          ) : null}
          {categoryName ? (
            <span className="absolute right-4 top-4 rounded-full bg-black/55 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white/85 backdrop-blur">
              {categoryName}
            </span>
          ) : null}
        </CoverArt>
        <div className="flex flex-1 flex-col p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-xl font-semibold tracking-tight text-ink transition-colors group-hover:text-accent">{title}</h3>
            <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line/12 text-muted transition-all group-hover:border-accent group-hover:bg-accent group-hover:text-accent-ink">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-muted">{short}</p>
          <div className="mt-5 flex flex-wrap gap-1.5">
            {project.technologies.slice(0, 5).map((tech) => (
              <span key={tech} className="tag">
                {tech}
              </span>
            ))}
            {project.technologies.length > 5 ? <span className="tag">+{project.technologies.length - 5}</span> : null}
          </div>
          <div className="mt-auto flex items-center gap-4 pt-6 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Eye className="h-3.5 w-3.5" /> {formatNumber(project.views, locale)}
            </span>
            {project.publishedAt ? <span>{formatDate(project.publishedAt, locale, { month: 'short', year: 'numeric' })}</span> : null}
          </div>
        </div>
      </Link>
    </motion.article>
  );
}

export function ApplicationCard({ application, index = 0 }: { application: Application; index?: number }) {
  const { locale } = useSite();
  const { t } = useT();
  const name = pickField(application as unknown as Record<string, unknown>, 'name', locale);
  const short = pickField(application as unknown as Record<string, unknown>, 'shortDescription', locale);
  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.45, delay: Math.min(index * 0.07, 0.3) }}
      className="group card flex h-full flex-col p-5 transition-all duration-300 hover:-translate-y-1 hover:border-accent/30 sm:p-6"
    >
      <div className="flex items-start gap-4">
        <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line/10 bg-line/[0.04]">
          {application.logoUrl ? (
            <img src={application.logoUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
          ) : (
            <span className="flex h-full w-full items-center justify-center font-display text-xl font-bold text-white" style={{ background: decorativeGradient(application.name) }}>
              {application.name.slice(0, 2).toUpperCase()}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate font-display text-lg font-semibold tracking-tight text-ink transition-colors group-hover:text-accent">{name}</h3>
            {application.featured ? <Star className="h-3.5 w-3.5 shrink-0 fill-accent text-accent" /> : null}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] text-muted">
            <span className="font-mono uppercase tracking-[0.1em] text-accent">v{application.latestVersion}</span>
            <span className="h-1 w-1 rounded-full bg-muted/50" />
            <span>{application.platforms.map(platformLabel).join(' · ')}</span>
          </div>
        </div>
      </div>
      <p className="mt-4 line-clamp-2 text-sm leading-relaxed text-muted">{short}</p>
      <div className="mt-auto flex items-center justify-between gap-3 pt-6">
        <div className="flex items-center gap-3 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Download className="h-3.5 w-3.5" /> {formatNumber(application.downloadsCount, locale)}
          </span>
          {application.fileSizeBytes ? <span>{formatBytes(application.fileSizeBytes, locale)}</span> : null}
        </div>
        <Link to={`/applications/${application.slug}`} className="btn-primary btn-sm">
          {t('apps.download')} <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </motion.article>
  );
}

export function PostCard({ post, index = 0, featured = false }: { post: BlogPost; index?: number; featured?: boolean }) {
  const { locale } = useSite();
  const { t } = useT();
  const title = pickField(post as unknown as Record<string, unknown>, 'title', locale);
  const excerpt = pickField(post as unknown as Record<string, unknown>, 'excerpt', locale);
  const categoryName = post.category ? pickField(post.category as unknown as Record<string, unknown>, 'name', locale) : null;
  const minutes = post.readingMinutes ?? Math.max(1, Math.round(post.content.split(/\s+/).length / 200));

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.45, delay: Math.min(index * 0.07, 0.3) }}
      className={cn('group card overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-accent/30')}
    >
      <Link to={`/blog/${post.slug}`} className={cn('flex h-full flex-col', featured && 'md:grid md:grid-cols-2')}>
        <CoverArt src={post.coverImageUrl} seed={post.title} alt={title} className={cn('aspect-[16/9] w-full', featured && 'h-full min-h-[240px] md:aspect-auto')}>
          {categoryName ? (
            <span className="absolute left-4 top-4 rounded-full bg-black/55 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white/85 backdrop-blur">
              {categoryName}
            </span>
          ) : null}
        </CoverArt>
        <div className={cn('flex flex-1 flex-col p-5 sm:p-6', featured && 'justify-center md:p-8')}>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
            {post.publishedAt ? <span>{formatDate(post.publishedAt, locale)}</span> : null}
            <span className="h-1 w-1 rounded-full bg-muted/50" />
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3 w-3" /> {t('blog.minRead', { count: minutes })}
            </span>
          </div>
          <h3 className={cn('mt-3 font-display font-semibold tracking-tight text-ink transition-colors group-hover:text-accent', featured ? 'text-2xl sm:text-3xl' : 'text-xl')}>
            {title}
          </h3>
          <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-muted">{excerpt}</p>
          <div className="mt-5 flex items-center justify-between pt-1">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-accent">
              {t('blog.readArticle')} <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
              <Eye className="h-3.5 w-3.5" /> {formatNumber(post.views, locale)}
            </span>
          </div>
        </div>
      </Link>
    </motion.article>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="relative overflow-hidden border-b border-line/[0.07] pb-14 pt-14 sm:pb-16 sm:pt-20">
      <div className="bg-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(70%_80%_at_30%_20%,black,transparent)]" />
      <div
        className="pointer-events-none absolute -right-32 -top-40 h-[460px] w-[460px] rounded-full opacity-25 blur-[110px]"
        style={{ background: 'rgb(var(--c-accent))' }}
      />
      <div className="container-x relative">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="display-title mt-4 max-w-4xl text-balance text-4xl leading-[1.04] sm:text-5xl lg:text-[64px]">{title}</h1>
        {description ? <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">{description}</p> : null}
        {children ? <div className="mt-8">{children}</div> : null}
      </div>
    </section>
  );
}

export function SkillBar({ name, level, icon }: { name: string; level: number; icon?: string | null }) {
  return (
    <div className="group">
      <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
        <span className="inline-flex items-center gap-2 font-medium text-ink">
          {icon ? <span className="text-accent">{icon}</span> : <Layers className="h-3.5 w-3.5 text-accent" />}
          {name}
        </span>
        <span className="font-mono text-[10.5px] tracking-[0.1em] text-muted">{level}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line/[0.07]">
        <motion.div
          initial={{ width: 0 }}
          whileInView={{ width: `${Math.min(100, Math.max(0, level))}%` }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="h-full rounded-full bg-gradient-to-r from-accent/60 to-accent"
        />
      </div>
    </div>
  );
}

export function Tag({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'accent' }) {
  return <Badge tone={tone}>{children}</Badge>;
}
