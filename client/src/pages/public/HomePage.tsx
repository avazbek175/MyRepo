import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowRight, ArrowUpRight, Briefcase, CheckCircle2, Download, MapPin, Sparkles, Terminal } from 'lucide-react';
import { publicApi } from '@/lib/api';
import { useSite } from '@/contexts/SiteContext';
import { useSeo } from '@/hooks/useSeo';
import { useT } from '@/i18n';
import { pick, pickField, formatMonthYear, groupBy } from '@/lib/utils';
import { SectionHeading, ProjectCard, ApplicationCard, PostCard, SkillBar, CoverArt } from '@/components/public/cards';
import { CardSkeleton, ErrorState } from '@/components/ui';
import type { AboutContent, HeroContent, HomeContent, HomeData } from '@/types/api';

export default function HomePage() {
  const { settings, bootstrap, locale } = useSite();
  const { t } = useT();
  const content = bootstrap?.content;
  // Content blocks are optional: a fresh CMS database has none yet. Missing
  // blocks fall back to site settings/translations instead of an error state.
  const hero = (content?.hero ?? {}) as HeroContent;
  const home = (content?.home ?? {}) as HomeContent;
  const about = content?.about as AboutContent | undefined;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['public', 'home'],
    queryFn: () => publicApi.get<HomeData>('/home'),
    staleTime: 30_000,
  });

  useSeo({
    route: '/',
    title: settings?.seoTitle ?? settings?.siteName ?? 'Portfolio',
    description: settings?.seoDescription ?? settings?.siteDescription,
    image: settings?.ogImageUrl ?? settings?.profileImageUrl,
    jsonLd: settings
      ? {
          '@context': 'https://schema.org',
          '@type': 'Person',
          name: settings.profileName,
          jobTitle: settings.profileTitle,
          email: `mailto:${settings.email}`,
          address: settings.location,
          url: typeof window !== 'undefined' ? window.location.origin : undefined,
          sameAs: bootstrap?.socialLinks?.filter((s) => s.isActive).map((s) => s.url),
        }
      : null,
  });

  const skillGroups = Object.entries(groupBy(data?.skills ?? [], (skill) => skill.category));
  const experiences = (data?.experiences ?? []).slice(0, 3);
  const stats = hero?.stats ?? [];
  const heroTitle = pick(hero?.title, locale) || settings?.profileName || settings?.siteName || '';
  const heroAccent = pick(hero?.titleAccent, locale);
  const primaryCta = pick(hero?.primaryCta, locale) || t('home.heroProjects');
  const secondaryCta = pick(hero?.secondaryCta, locale) || t('home.heroApps');
  const scrollHint = pick(hero?.scrollHint, locale);
  const ctaTitle = pick(home?.ctaTitle, locale);
  const ctaDescription = pick(home?.ctaDescription, locale);
  const ctaButton = pick(home?.ctaButton, locale) || t('nav.contact');
  const showCta = Boolean(ctaTitle || ctaDescription || ctaButton || settings?.resumeUrl);

  return (
    <>
      {/* ------------------------------- hero ------------------------------- */}
      <section className="relative overflow-hidden pb-20 pt-14 sm:pt-20 lg:pb-28 lg:pt-24">
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-70 [mask-image:radial-gradient(75%_65%_at_50%_25%,black,transparent)]" />
        <div
          className="pointer-events-none absolute -right-40 top-0 h-[560px] w-[560px] rounded-full opacity-[0.16] blur-[120px]"
          style={{ background: 'rgb(var(--c-accent))' }}
        />
        <div className="container-x relative">
          <div className="grid items-center gap-14 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
                <span className="inline-flex items-center gap-2.5 rounded-full border border-line/12 bg-line/[0.03] py-1.5 pl-2 pr-3.5 text-xs text-muted backdrop-blur">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
                  </span>
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-ink/85">{settings?.availabilityLabel}</span>
                </span>
              </motion.div>

              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.05 }}
                className="eyebrow mt-7"
              >
                {pick(hero?.eyebrow, locale) || settings?.siteTagline || ''}
              </motion.p>

              <motion.h1
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.1 }}
                className="display-title mt-5 text-balance text-[42px] leading-[1.02] sm:text-6xl lg:text-[76px]"
              >
                {heroTitle}{' '}
                <span className="relative inline-block text-accent">
                  {pick(hero.titleAccent, locale)}
                  <svg className="absolute -bottom-2 left-0 h-2.5 w-full text-accent/70" viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M2 7 C 45 1, 120 1, 198 6" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                  </svg>
                </span>
              </motion.h1>

              <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.18 }}>
                <p className="mt-7 font-display text-lg font-medium text-ink/90 sm:text-xl">{pick(hero?.subtitle, locale) || settings?.profileTitle || ''}</p>
                <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted sm:text-base">{pick(hero?.description, locale) || settings?.siteDescription || ''}</p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.25 }}
                className="mt-9 flex flex-wrap items-center gap-3"
              >
                <Link to="/projects" className="btn-primary px-6 py-3.5">
                  {primaryCta} <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/applications" className="btn-secondary px-6 py-3.5">
                  <Download className="h-4 w-4 text-accent" /> {secondaryCta}
                </Link>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6, delay: 0.4 }}
                className="mt-12 flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted"
              >
                <ArrowDown className="h-3.5 w-3.5 animate-bounce text-accent" />
                {pick(hero.scrollHint, locale)}
              </motion.div>
            </div>

            {/* Hero visual card */}
            <motion.div
              initial={{ opacity: 0, y: 24, rotate: 1.5 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ duration: 0.65, delay: 0.15, ease: 'easeOut' }}
              className="relative mx-auto w-full max-w-[460px]"
            >
              <div className="absolute -inset-4 -z-10 rounded-[36px] bg-gradient-to-br from-accent/20 via-transparent to-transparent blur-2xl" />
              <div className="panel overflow-hidden border-line/12 shadow-panel">
                <div className="flex items-center justify-between border-b border-line/[0.08] px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-danger/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-warn/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-success/80" />
                  </div>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                    <Terminal className="h-3 w-3" /> profile.tsx
                  </span>
                </div>
                <CoverArt src={settings?.profileImageUrl} seed={settings?.profileName ?? 'Avazbek'} alt={settings?.profileName ?? ''} className="aspect-[5/4] w-full">
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent p-5 pt-16 text-white">
                    <p className="font-display text-2xl font-semibold tracking-tight">{settings?.profileName}</p>
                    <p className="mt-0.5 text-sm text-white/75">{settings?.profileTitle}</p>
                  </div>
                  <span className="absolute right-4 top-4 rounded-full border border-white/20 bg-black/40 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white/85 backdrop-blur">
                    {settings?.availabilityStatus === 'AVAILABLE' ? 'Available' : settings?.availabilityStatus === 'OPEN_TO_WORK' ? 'Open to work' : 'Not available'}
                  </span>
                </CoverArt>
                <div className="space-y-2.5 p-5 font-mono text-[12px] leading-relaxed">
                  <p className="text-muted">
                    <span className="text-accent">const</span> <span className="text-ink">engineer</span> = {'{'}
                  </p>
                  <p className="pl-4 text-muted">
                    role: <span className="text-ink">“{settings?.profileTitle}”</span>,
                  </p>
                  <p className="flex items-center gap-1.5 pl-4 text-muted">
                    <MapPin className="h-3 w-3 text-accent" /> base: <span className="text-ink">“{settings?.location}”</span>,
                  </p>
                  <p className="pl-4 text-muted">
                    stack: <span className="text-ink">[“TypeScript”, “React”, “Node”, “PostgreSQL”]</span>,
                  </p>
                  <p className="pl-4 text-muted">
                    shipping: <span className="text-accent">true</span>,
                  </p>
                  <p className="text-muted">{'};'}</p>
                </div>
              </div>
              {stats[0] ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.55, duration: 0.35 }}
                  className="absolute -bottom-6 -left-4 hidden rounded-2xl border border-line/12 bg-surface/95 px-4 py-3 shadow-panel backdrop-blur sm:block"
                >
                  <p className="font-display text-2xl font-bold tracking-tight text-accent">{stats[0].value}</p>
                  <p className="mt-0.5 max-w-[130px] text-[11px] leading-snug text-muted">{pick(stats[0].label, locale)}</p>
                </motion.div>
              ) : null}
            </motion.div>
          </div>

          {stats.length > 0 ? (
            <div className="mt-20 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line/[0.08] bg-line/[0.08] sm:mt-24 lg:grid-cols-4">
              {stats.map((stat, index) => (
                <motion.div
                  key={`${stat.value}-${index}`}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.06 }}
                  className="bg-surface px-5 py-6 sm:px-7"
                >
                  <p className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                    {stat.value}
                    <span className="text-accent">.</span>
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted sm:text-sm">{pick(stat.label, locale)}</p>
                </motion.div>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {/* ----------------------------- projects ----------------------------- */}
      <section className="container-x py-20 sm:py-24">
        <SectionHeading
          eyebrow={pick(home.projectsEyebrow, locale)}
          title={pick(home.projectsTitle, locale)}
          description={pick(home.projectsDescription, locale)}
          action={{ label: t('common.viewAll'), to: '/projects' }}
        />
        <div className="mt-10">
          {isLoading ? (
            <CardSkeleton count={3} />
          ) : isError ? (
            <ErrorState message={t('error.text')} onRetry={refetch} />
          ) : (data?.featuredProjects?.length ?? 0) > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data!.featuredProjects.map((project, index) => (
                <ProjectCard key={project.id} project={project} index={index} />
              ))}
            </div>
          ) : (
            <div className="panel flex flex-col items-center gap-2 px-6 py-12 text-center">
              <p className="text-sm text-muted">{t('home.projectsEmpty')}</p>
              <Link to="/projects" className="btn-secondary btn-sm mt-1">
                {t('common.viewAll')} <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* --------------------------- applications --------------------------- */}
      <section className="relative border-y border-line/[0.07] bg-surface/40 py-20 sm:py-24">
        <div className="container-x">
          <SectionHeading
            eyebrow={pick(home.appsEyebrow, locale)}
            title={pick(home.appsTitle, locale)}
            description={pick(home.appsDescription, locale)}
            action={{ label: t('common.viewAll'), to: '/applications' }}
          />
          <div className="mt-10">
            {isLoading ? (
              <CardSkeleton count={3} />
            ) : (data?.featuredApplications?.length ?? 0) > 0 ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {data!.featuredApplications.map((application, index) => (
                  <ApplicationCard key={application.id} application={application} index={index} />
                ))}
              </div>
            ) : (
              <div className="panel flex flex-col items-center gap-2 px-6 py-12 text-center">
                <p className="text-sm text-muted">{t('home.appsEmpty')}</p>
                <Link to="/applications" className="btn-secondary btn-sm mt-1">
                  {t('common.viewAll')} <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ------------------------------ skills ------------------------------ */}
      <section className="container-x py-20 sm:py-24">
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
            <p className="eyebrow">{pick(home.skillsEyebrow, locale)}</p>
            <h2 className="display-title mt-3 text-balance text-3xl leading-[1.08] sm:text-4xl lg:text-[44px]">{pick(home.skillsTitle, locale)}</h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted">{pick(home.skillsDescription, locale)}</p>
            <Link to="/about" className="btn-secondary btn-sm mt-7">
              {t('about.skills')} <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            {skillGroups.slice(0, 6).map(([category, skills]) => (
              <div key={category} className="card p-5 sm:p-6">
                <div className="mb-5 flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-accent" />
                  <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-ink/80">{category}</h3>
                </div>
                <div className="space-y-4">
                  {skills.map((skill) => (
                    <SkillBar key={skill.id} name={skill.name} level={skill.level} icon={skill.icon} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------- experience ---------------------------- */}
      {experiences.length > 0 || about ? (
        <section className="border-y border-line/[0.07] bg-surface/40 py-20 sm:py-24">
          <div className="container-x grid gap-14 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <p className="eyebrow">{pick(home.experienceEyebrow, locale)}</p>
              <h2 className="display-title mt-3 text-balance text-3xl leading-[1.08] sm:text-4xl lg:text-[44px]">{pick(home.experienceTitle, locale)}</h2>
              <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted">{pick(home.experienceDescription, locale)}</p>
              {about?.quote ? (
                <blockquote className="mt-8 border-l-2 border-accent pl-5">
                  <p className="font-display text-xl font-medium leading-snug tracking-tight text-ink/90">“{pick(about.quote, locale)}”</p>
                  <footer className="mt-2 font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">— {pick(about.quoteAuthor, locale)}</footer>
                </blockquote>
              ) : null}
              <Link to="/about" className="btn-secondary btn-sm mt-8">
                {t('about.timeline')} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="space-y-4">
              {experiences.map((exp, index) => (
                <motion.div
                  key={exp.id}
                  initial={{ opacity: 0, x: 18 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.08 }}
                  className="card group p-5 transition-colors hover:border-accent/25 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex gap-4">
                      <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line/10 bg-line/[0.04] text-accent">
                        <Briefcase className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="font-display text-lg font-semibold tracking-tight text-ink">{pickField(exp as unknown as Record<string, unknown>, 'role', locale)}</h3>
                        <p className="mt-0.5 text-sm text-accent">{exp.company}</p>
                      </div>
                    </div>
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
                      {formatMonthYear(exp.startDate, locale)} — {exp.isCurrent || !exp.endDate ? t('about.present') : formatMonthYear(exp.endDate, locale)}
                    </span>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-muted">{pickField(exp as unknown as Record<string, unknown>, 'description', locale)}</p>
                  {exp.highlights.length > 0 ? (
                    <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                      {exp.highlights.slice(0, 4).map((highlight) => (
                        <li key={highlight} className="flex items-start gap-2 text-[13px] leading-relaxed text-ink/80">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                          {highlight}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ------------------------------- blog ------------------------------- */}
      <section className="container-x py-20 sm:py-24">
        <SectionHeading
          eyebrow={pick(home.blogEyebrow, locale)}
          title={pick(home.blogTitle, locale)}
          description={pick(home.blogDescription, locale)}
          action={{ label: t('common.viewAll'), to: '/blog' }}
        />
        <div className="mt-10">
          {isLoading ? (
            <CardSkeleton count={3} />
          ) : (data?.latestPosts?.length ?? 0) > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data!.latestPosts.map((post, index) => (
                <PostCard key={post.id} post={post} index={index} />
              ))}
            </div>
          ) : (
            <div className="panel flex flex-col items-center gap-2 px-6 py-12 text-center">
              <p className="text-sm text-muted">{t('home.blogEmpty')}</p>
            </div>
          )}
        </div>
      </section>

      {/* -------------------------------- CTA ------------------------------- */}
      <section className="container-x pb-8">
        <div className="relative overflow-hidden rounded-[32px] border border-accent/25 bg-gradient-to-br from-accent/[0.14] via-surface to-surface px-6 py-14 sm:px-12 sm:py-16 lg:px-16">
          <div className="bg-grid pointer-events-none absolute inset-0 opacity-50" />
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-accent/25 blur-[90px]" />
          <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <p className="eyebrow">{t('home.nextStep')}</p>
              <h2 className="display-title mt-3 text-balance text-3xl leading-[1.08] sm:text-4xl lg:text-5xl">{pick(home.ctaTitle, locale)}</h2>
              <p className="mt-4 text-[15px] leading-relaxed text-muted sm:text-base">{pick(home.ctaDescription, locale)}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/contact" className="btn-primary px-6 py-3.5">
                {ctaButton} <ArrowRight className="h-4 w-4" />
              </Link>
              {settings?.resumeUrl ? (
                <a href={settings.resumeUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary px-6 py-3.5">
                  {pick(about?.resumeLabel, locale) || 'Resume'} <ArrowUpRight className="h-4 w-4" />
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
