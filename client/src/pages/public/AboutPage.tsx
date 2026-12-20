import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  MapPin,
  Quote,
  Sparkles,
} from 'lucide-react';
import { publicApi } from '@/lib/api';
import { useSite } from '@/contexts/SiteContext';
import { useSeo } from '@/hooks/useSeo';
import { useT } from '@/i18n';
import { pick, pickField, formatMonthYear, formatDate, groupBy } from '@/lib/utils';
import { PageHeader, SkillBar, CoverArt } from '@/components/public/cards';
import { ErrorState, PageLoader } from '@/components/ui';
import type { AboutContent, AboutData } from '@/types/api';

export default function AboutPage() {
  const { settings, bootstrap, locale } = useSite();
  const { t } = useT();
  const about = (bootstrap?.content?.about ?? null) as AboutContent | null;

  const query = useQuery({
    queryKey: ['public', 'about'],
    queryFn: () => publicApi.get<AboutData>('/about'),
    staleTime: 30_000,
  });

  useSeo({
    route: '/about',
    title: about ? pick(about.heading, locale) : 'About',
    description: about ? pick(about.intro, locale) : settings?.siteDescription,
    image: settings?.profileImageUrl,
  });

  if (query.isLoading) return <PageLoader />;
  if (query.isError || !query.data || !about) {
    return (
      <div className="container-x py-24">
        <ErrorState message={t('error.text')} onRetry={() => void query.refetch()} />
      </div>
    );
  }

  const { experiences, education, certificates, skills } = query.data;
  const skillGroups = Object.entries(groupBy(skills, (skill) => skill.category));

  return (
    <>
      <PageHeader eyebrow={t('about.experience')} title={pick(about.heading, locale)} description={pick(about.intro, locale)} />

      {/* bio */}
      <section className="container-x py-14 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr]">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className="relative">
            <div className="overflow-hidden rounded-[28px] border border-line/12 shadow-panel">
              <CoverArt src={settings?.profileImageUrl} seed={settings?.profileName ?? 'About'} alt={settings?.profileName ?? 'Profile'} className="aspect-[4/5] w-full" />
            </div>
            <div className="panel absolute -bottom-5 left-4 right-4 flex items-center justify-between gap-3 px-4 py-3.5 shadow-panel backdrop-blur sm:left-6 sm:right-auto sm:min-w-[260px]">
              <div>
                <p className="font-display text-base font-semibold text-ink">{settings?.profileName}</p>
                <p className="text-[11.5px] text-muted">{settings?.profileTitle}</p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/15 text-accent">
                <Sparkles className="h-4 w-4" />
              </span>
            </div>
          </motion.div>

          <div className="pt-4 lg:pt-0">
            <p className="eyebrow">{t('about.bio')}</p>
            <div className="mt-4 space-y-5 text-[16px] leading-[1.85] text-ink/85">
              {pick(about.bio, locale)
                .split(/\n{2,}/)
                .filter(Boolean)
                .map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
            </div>
            {pick(about.quote, locale) ? (
              <blockquote className="mt-8 rounded-2xl border border-accent/25 bg-accent/[0.05] p-5 sm:p-6">
                <Quote className="h-5 w-5 text-accent" />
                <p className="mt-3 font-display text-xl font-medium leading-snug tracking-tight text-ink">“{pick(about.quote, locale)}”</p>
                <footer className="mt-2 font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">— {pick(about.quoteAuthor, locale)}</footer>
              </blockquote>
            ) : null}
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/contact" className="btn-primary">
                {t('about.contactCta')} <ArrowRight className="h-4 w-4" />
              </Link>
              {settings?.resumeUrl ? (
                <a href={settings.resumeUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                  {pick(about.resumeLabel, locale) || 'Resume'} <ArrowUpRight className="h-4 w-4" />
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* philosophy / highlights */}
      {about.highlights.length > 0 ? (
        <section className="border-y border-line/[0.07] bg-surface/40 py-16 sm:py-20">
          <div className="container-x">
            <p className="eyebrow">{t('about.highlights')}</p>
            <div className="mt-4 grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
              <div>
                <h2 className="display-title text-balance text-3xl leading-[1.08] sm:text-4xl">{pick(about.philosophyTitle, locale)}</h2>
                <p className="mt-4 text-[15px] leading-relaxed text-muted">{pick(about.philosophy, locale)}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {about.highlights.map((item, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.06 }}
                    className="card p-5"
                  >
                    <span className="font-mono text-[10.5px] tracking-[0.16em] text-accent">0{index + 1}</span>
                    <h3 className="mt-2.5 font-display text-lg font-semibold tracking-tight text-ink">{pick(item.title, locale)}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{pick(item.description, locale)}</p>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* skills */}
      {skillGroups.length > 0 ? (
        <section className="container-x py-16 sm:py-20">
          <p className="eyebrow">{t('about.toolkit')}</p>
          <h2 className="display-title mt-3 text-3xl sm:text-4xl">{t('about.skills')}</h2>
          <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {skillGroups.map(([category, list]) => (
              <div key={category} className="card p-5 sm:p-6">
                <h3 className="mb-5 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-ink/80">{category}</h3>
                <div className="space-y-4">
                  {list.map((skill) => (
                    <SkillBar key={skill.id} name={skill.name} level={skill.level} icon={skill.icon} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* experience */}
      {experiences.length > 0 ? (
        <section className="border-y border-line/[0.07] bg-surface/40 py-16 sm:py-20">
          <div className="container-x">
            <p className="eyebrow">{t('about.timeline')}</p>
            <h2 className="display-title mt-3 text-3xl sm:text-4xl">{t('about.experience')}</h2>
            <div className="relative mt-10 space-y-5 before:absolute before:bottom-4 before:left-[19px] before:top-4 before:w-px before:bg-line/10 lg:before:left-[23px]">
              {experiences.map((exp, index) => (
                <motion.div
                  key={exp.id}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.05 }}
                  className="relative flex gap-5 sm:gap-6"
                >
                  <span className="relative z-10 mt-5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-accent/40 bg-bg text-accent lg:h-12 lg:w-12">
                    <Briefcase className="h-4 w-4" />
                  </span>
                  <div className="card min-w-0 flex-1 p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display text-xl font-semibold tracking-tight text-ink">{pickField(exp as unknown as Record<string, unknown>, 'role', locale)}</h3>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
                          {exp.companyUrl ? (
                            <a href={exp.companyUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-accent hover:underline">
                              {exp.company} <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="font-medium text-accent">{exp.company}</span>
                          )}
                          {exp.location ? (
                            <span className="inline-flex items-center gap-1 text-xs text-muted">
                              <MapPin className="h-3 w-3" /> {exp.location}
                            </span>
                          ) : null}
                        </p>
                      </div>
                      <span className="rounded-full border border-line/12 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                        {formatMonthYear(exp.startDate, locale)} — {exp.isCurrent || !exp.endDate ? t('about.present') : formatMonthYear(exp.endDate, locale)}
                      </span>
                    </div>
                    <p className="mt-4 text-sm leading-relaxed text-muted">{pickField(exp as unknown as Record<string, unknown>, 'description', locale)}</p>
                    {exp.highlights.length > 0 ? (
                      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                        {exp.highlights.map((highlight) => (
                          <li key={highlight} className="flex items-start gap-2 text-[13.5px] leading-relaxed text-ink/80">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                            {highlight}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* education & certificates */}
      <section className="container-x grid gap-12 py-16 sm:py-20 lg:grid-cols-2">
        <div>
          <p className="eyebrow">Academics</p>
          <h2 className="display-title mt-3 flex items-center gap-2.5 text-3xl sm:text-4xl">
            <GraduationCap className="h-6 w-6 text-accent" /> {t('about.education')}
          </h2>
          <div className="mt-7 space-y-4">
            {education.length === 0 ? (
              <p className="text-sm text-muted">Education details will be added soon.</p>
            ) : (
              education.map((item) => (
                <div key={item.id} className="card p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold tracking-tight text-ink">{item.institution}</h3>
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
                      {formatMonthYear(item.startDate, locale)} — {item.endDate ? formatMonthYear(item.endDate, locale) : t('about.present')}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-accent">{pickField(item as unknown as Record<string, unknown>, 'degree', locale)}</p>
                  <p className="mt-1 text-xs text-muted">
                    {[item.fieldOfStudy, item.location].filter(Boolean).join(' · ')}
                  </p>
                  {item.description ? <p className="mt-3 text-sm leading-relaxed text-muted">{item.description}</p> : null}
                </div>
              ))
            )}
          </div>
        </div>

        <div>
          <p className="eyebrow">Credentials</p>
          <h2 className="display-title mt-3 flex items-center gap-2.5 text-3xl sm:text-4xl">
            <Award className="h-6 w-6 text-accent" /> {t('about.certificates')}
          </h2>
          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            {certificates.length === 0 ? (
              <p className="text-sm text-muted">Certificates will be added soon.</p>
            ) : (
              certificates.map((cert) => (
                <div key={cert.id} className="card flex h-full flex-col overflow-hidden">
                  {cert.imageUrl ? (
                    <img src={cert.imageUrl} alt={cert.title} loading="lazy" className="aspect-[16/10] w-full object-cover" />
                  ) : (
                    <div className="flex aspect-[16/10] w-full items-center justify-center border-b border-line/[0.08] bg-accent/[0.06]">
                      <Award className="h-9 w-9 text-accent/70" />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-display text-base font-semibold leading-snug tracking-tight text-ink">{cert.title}</h3>
                    <p className="mt-1 text-sm text-accent">{cert.issuer}</p>
                    <p className="mt-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
                      {t('about.issued')}: {formatDate(cert.issueDate, locale)}
                      {cert.expiryDate ? ` · ${t('about.expires')}: ${formatDate(cert.expiryDate, locale)}` : ''}
                    </p>
                    {cert.credentialId ? <p className="mt-1.5 break-all text-xs text-muted">{t('about.credential')}: {cert.credentialId}</p> : null}
                    {cert.credentialUrl ? (
                      <a href={cert.credentialUrl} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-medium text-accent hover:underline">
                        {t('about.verify')} <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="container-x pb-8">
        <div className="relative overflow-hidden rounded-[32px] border border-accent/25 bg-gradient-to-br from-accent/[0.12] to-surface px-6 py-12 text-center sm:px-12">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-accent/20 blur-[90px]" />
          <h2 className="display-title relative text-balance text-3xl sm:text-4xl">{t('about.contactCta')}</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-muted">{settings?.availabilityLabel}</p>
          <Link to="/contact" className="btn-primary relative mt-7 px-6">
            {t('projects.visit')} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </>
  );
}
