import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  FileText,
  Github,
  Globe,
  HardDrive,
  History,
  Monitor,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { PLATFORMS, PLATFORM_LABELS, type Platform } from '@portfolio/shared';
import { toast } from 'sonner';
import { apiRequest, getAccessToken, publicApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useSite } from '@/contexts/SiteContext';
import { useSeo } from '@/hooks/useSeo';
import { useT } from '@/i18n';
import {
  cn,
  decorativeGradient,
  formatBytes,
  formatDate,
  formatNumber,
  pickField,
  platformLabel,
  providerLabel,
} from '@/lib/utils';
import { Markdown } from '@/components/Markdown';
import { ApplicationCard, CoverArt } from '@/components/public/cards';
import { InstallationVideo } from '@/components/public/InstallationVideo';
import { Badge, ErrorState, Modal, PageLoader, Spinner } from '@/components/ui';
import type { ApplicationDetail, DownloadResolution, PublicDownloadSource } from '@/types/api';

export default function ApplicationDetailPage() {
  const { slug = '' } = useParams();
  const { locale } = useSite();
  const { t } = useT();
  const { admin } = useAuth();
  const [preview, setPreview] = useState(false);
  const [loadingSource, setLoadingSource] = useState<string | null>(null);
  const [showAllVersions, setShowAllVersions] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['public', 'application', slug],
    queryFn: () => publicApi.get<ApplicationDetail>(`/applications/${encodeURIComponent(slug)}`),
    enabled: Boolean(slug),
  });

  const app = query.data;
  const name = app ? pickField(app as unknown as Record<string, unknown>, 'name', locale) : t('apps.eyebrow');

  useSeo({
    route: '/applications/:slug',
    title: name,
    description: app ? pickField(app as unknown as Record<string, unknown>, 'shortDescription', locale) : undefined,
    image: app?.promoImageUrl ?? app?.logoUrl,
    type: 'product',
    jsonLd: app
      ? {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name,
          description: pickField(app as unknown as Record<string, unknown>, 'shortDescription', locale),
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: app.platforms.map(platformLabel).join(', '),
          softwareVersion: app.latestVersion,
          fileSize: app.fileSizeBytes ? formatBytes(app.fileSizeBytes, 'en') : undefined,
          datePublished: app.releaseDate ?? undefined,
          image: app.promoImageUrl ?? app.logoUrl ?? undefined,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        }
      : null,
  });

  // Preselect admin preview mode when landing with ?preview=1 while signed in.
  useEffect(() => {
    if (!admin) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('preview') === '1' || params.get('preview') === 'true') setPreview(true);
  }, [admin]);

  const grouped = useMemo(() => {
    const sources = app?.downloadSources ?? [];
    const sorted = [...sources].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder);
    const groups = new Map<Platform, PublicDownloadSource[]>();
    for (const source of sorted) {
      const list = groups.get(source.platform) ?? [];
      list.push(source);
      groups.set(source.platform, list);
    }
    const order = [...PLATFORMS];
    return [...groups.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  }, [app?.downloadSources]);

  async function handleDownload(source: PublicDownloadSource) {
    if (!app || loadingSource) return;
    setLoadingSource(source.id);
    try {
      const params = preview && admin ? { preview: '1' } : undefined;
      const useAuth = Boolean(preview && admin && getAccessToken());
      const result = await apiRequest<DownloadResolution>(
        `/public/applications/${encodeURIComponent(app.slug)}/download/${source.id}${params ? '?preview=1' : ''}`,
        { method: 'GET', auth: useAuth },
      );
      if (result.preview) {
        toast.info(t('apps.adminPreviewDone'));
      } else if (result.duplicate) {
        toast.message(t('apps.downloadDuplicate'));
      } else {
        toast.success(t('apps.downloadStarted', { provider: providerLabel(result.provider) }));
      }
      // Give the toast a tick to paint before leaving the page.
      window.setTimeout(() => {
        window.location.assign(result.url);
      }, 250);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('apps.downloadError'));
      setLoadingSource(null);
    }
  }

  if (query.isLoading) return <PageLoader />;
  if (query.isError || !app) {
    return (
      <div className="container-x py-24">
        <ErrorState title="Application not found" message={t('apps.empty.text')} onRetry={() => void query.refetch()} />
        <div className="mt-6 text-center">
          <Link to="/applications" className="btn-secondary btn-sm">
            <ArrowLeft className="h-3.5 w-3.5" /> {t('apps.back')}
          </Link>
        </div>
      </div>
    );
  }

  const shortDescription = pickField(app as unknown as Record<string, unknown>, 'shortDescription', locale);
  const description = pickField(app as unknown as Record<string, unknown>, 'description', locale);
  const categoryName = app.category ? pickField(app.category as unknown as Record<string, unknown>, 'name', locale) : null;
  const changelog = pickField(app as unknown as Record<string, unknown>, 'changelog', locale);
  const requirements = pickField(app as unknown as Record<string, unknown>, 'systemRequirements', locale);
  const developerName = pickField(app as unknown as Record<string, unknown>, 'developerName', locale);
  const visibleVersions = showAllVersions ? app.versions : app.versions.slice(0, 2);
  const hiddenVersions = Math.max(0, app.versions.length - 2);

  return (
    <div>
      {/* ------------------------------- header ------------------------------ */}
      <header className="relative overflow-hidden border-b border-line/[0.07] pb-12 pt-10 sm:pb-16 sm:pt-14">
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(65%_75%_at_40%_0%,black,transparent)]" />
        <div
          className="pointer-events-none absolute -left-32 top-10 h-[380px] w-[380px] rounded-full opacity-20 blur-[110px]"
          style={{ background: 'rgb(var(--c-accent))' }}
        />
        <div className="container-x relative">
          <Link to="/applications" className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> {t('apps.back')}
          </Link>
          <div className="mt-8 grid gap-8 lg:grid-cols-[auto_1fr_auto] lg:items-center">
            <div className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-[26px] border border-line/12 bg-surface shadow-panel sm:h-28 sm:w-28">
              {app.logoUrl ? (
                <img src={app.logoUrl} alt={`${name} logo`} className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center font-display text-4xl font-bold text-white" style={{ background: decorativeGradient(app.name) }}>
                  {app.name.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.16em] text-accent">
                  v{app.latestVersion}
                </span>
                {categoryName ? <Badge>{categoryName}</Badge> : null}
                {app.featured ? (
                  <Badge tone="accent">
                    <Star className="h-3 w-3 fill-current" /> {t('apps.featured')}
                  </Badge>
                ) : null}
                {app.platforms.map((platform) => (
                  <Badge key={platform}>{PLATFORM_LABELS[platform]}</Badge>
                ))}
              </div>
              <h1 className="display-title mt-4 text-balance text-4xl leading-[1.05] sm:text-5xl">{name}</h1>
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">{shortDescription}</p>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Download className="h-3.5 w-3.5" /> {t('apps.downloads', { count: formatNumber(app.downloadsCount, locale) })}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Eye className="h-3.5 w-3.5" /> {formatNumber(app.views, locale)}
                </span>
                {app.releaseDate ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" /> {formatDate(app.releaseDate, locale)}
                  </span>
                ) : null}
                {app.fileSizeBytes ? (
                  <span className="inline-flex items-center gap-1.5">
                    <HardDrive className="h-3.5 w-3.5" /> {formatBytes(app.fileSizeBytes, locale)}
                  </span>
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5 lg:flex-col">
              <a href="#download" className="btn-primary px-6">
                <Download className="h-4 w-4" /> {t('apps.download')}
              </a>
              {app.githubUrl ? (
                <a href={app.githubUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">
                  <Github className="h-3.5 w-3.5" /> {t('apps.github')}
                </a>
              ) : null}
              {app.demoUrl ? (
                <a href={app.demoUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">
                  <Globe className="h-3.5 w-3.5" /> {t('apps.demo')}
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <div className="container-x py-10 sm:py-14">
        <div className="grid gap-12 lg:grid-cols-[1fr_380px]">
          {/* --------------------------- main column --------------------------- */}
          <div className="min-w-0">
            {app.promoImageUrl || app.screenshots[0] ? (
              <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="overflow-hidden rounded-3xl border border-line/10">
                <CoverArt src={app.promoImageUrl ?? app.screenshots[0]} seed={app.name} alt={`${name} preview`} className="aspect-[16/9] w-full" />
              </motion.div>
            ) : null}

            <section className="mt-12">
              <p className="eyebrow">{t('apps.about')}</p>
              <h2 className="display-title mt-3 text-3xl sm:text-4xl">{t('apps.about')}</h2>
              <Markdown content={description} className="mt-5" />
            </section>

            <InstallationVideo url={app.installationVideoUrl} title={name} />

            {app.screenshots.length > 0 ? (
              <section className="mt-14">
                <h2 className="display-title text-2xl sm:text-3xl">{t('apps.screenshots')}</h2>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {app.screenshots.map((url, index) => (
                    <button
                      key={`${url}-${index}`}
                      type="button"
                      onClick={() => setLightbox(url)}
                      className="group overflow-hidden rounded-2xl border border-line/10 text-left"
                      aria-label={`Open screenshot ${index + 1}`}
                    >
                      <img
                        src={url}
                        alt={`${name} screenshot ${index + 1}`}
                        loading="lazy"
                        className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </button>
                  ))}
                </div>
              </section>
            ) : null}

            {requirements ? (
              <section className="mt-14">
                <h2 className="display-title flex items-center gap-2.5 text-2xl sm:text-3xl">
                  <Monitor className="h-5 w-5 text-accent" /> {t('apps.requirements')}
                </h2>
                <div className="card mt-5 p-5 sm:p-6">
                  <Markdown content={requirements} />
                </div>
              </section>
            ) : null}

            {changelog ? (
              <section className="mt-14">
                <h2 className="display-title flex items-center gap-2.5 text-2xl sm:text-3xl">
                  <FileText className="h-5 w-5 text-accent" /> {t('apps.changelog')}
                </h2>
                <div className="card mt-5 p-5 sm:p-6">
                  <Markdown content={changelog} />
                </div>
              </section>
            ) : null}

            {app.versions.length > 0 ? (
              <section className="mt-14">
                <h2 className="display-title flex items-center gap-2.5 text-2xl sm:text-3xl">
                  <History className="h-5 w-5 text-accent" /> {t('apps.versions')}
                </h2>
                <div className="mt-6 space-y-4">
                  {visibleVersions.map((version) => {
                    const notes = version.releaseNotes?.trim();
                    return (
                      <div key={version.id} className="card p-5 sm:p-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-display text-lg font-semibold tracking-tight text-ink">v{version.version}</span>
                            {version.isLatest || version.version === app.latestVersion ? (
                              <Badge tone="accent">
                                <Sparkles className="h-3 w-3" /> {t('apps.latest')}
                              </Badge>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap items-center gap-4 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
                            {version.releaseDate ? <span>{formatDate(version.releaseDate, locale)}</span> : null}
                            {version.fileSizeBytes ? <span>{formatBytes(version.fileSizeBytes, locale)}</span> : null}
                          </div>
                        </div>
                        {notes ? (
                          <Markdown content={notes} className="mt-4 text-[15px]" />
                        ) : (
                          <p className="mt-3 text-sm text-muted">{t('apps.noNotes')}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
                {hiddenVersions > 0 ? (
                  <button type="button" onClick={() => setShowAllVersions((value) => !value)} className="btn-secondary btn-sm mt-5">
                    <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', showAllVersions && 'rotate-180')} />
                    {showAllVersions ? t('apps.hideOlder') : t('apps.showOlder', { count: hiddenVersions })}
                  </button>
                ) : null}
              </section>
            ) : null}
          </div>

          {/* ------------------------- download sidebar ------------------------ */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div id="download" className="scroll-mt-28 overflow-hidden rounded-3xl border border-accent/25 bg-surface shadow-panel">
              <div className="relative border-b border-line/[0.08] bg-gradient-to-br from-accent/[0.14] to-transparent p-5 sm:p-6">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-ink">
                    <Download className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-semibold tracking-tight text-ink">{t('apps.downloadTitle')}</h2>
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                      {name} · v{app.latestVersion}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-[13px] leading-relaxed text-muted">{t('apps.downloadText')}</p>
              </div>

              <div className="space-y-5 p-5 sm:p-6">
                {admin ? (
                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line/10 bg-line/[0.03] p-3.5">
                    <input
                      type="checkbox"
                      checked={preview}
                      onChange={(event) => setPreview(event.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[rgb(var(--c-accent))]"
                    />
                    <span>
                      <span className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
                        <ShieldCheck className="h-3.5 w-3.5 text-accent" /> {t('apps.adminPreview')}
                      </span>
                      <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted">{t('apps.adminPreviewHint')}</span>
                    </span>
                  </label>
                ) : null}

                {grouped.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-line/15 px-4 py-7 text-center">
                    <AlertCircle className="mx-auto h-6 w-6 text-muted" />
                    <p className="mt-3 font-display text-base font-semibold text-ink">{t('apps.noSources.title')}</p>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{t('apps.noSources.text')}</p>
                    <Link to="/contact" className="btn-secondary btn-sm mt-4">
                      Contact <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ) : (
                  grouped.map(([platform, list]) => (
                    <div key={platform}>
                      <p className="mb-2.5 flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
                        <Monitor className="h-3.5 w-3.5" /> {platformLabel(platform)}
                        <span className="ml-auto normal-case tracking-normal text-muted/70">{list.length} {list.length === 1 ? 'mirror' : 'mirrors'}</span>
                      </p>
                      <div className="space-y-2.5">
                        {list.map((source) => {
                          const isLoading = loadingSource === source.id;
                          return (
                            <button
                              key={source.id}
                              type="button"
                              disabled={Boolean(loadingSource)}
                              onClick={() => void handleDownload(source)}
                              data-testid={`download-source-${source.id}`}
                              className={cn(
                                'group flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition-all disabled:cursor-wait disabled:opacity-70',
                                source.isPrimary
                                  ? 'border-accent/60 bg-accent text-accent-ink hover:brightness-105'
                                  : 'border-line/12 bg-line/[0.03] text-ink hover:border-accent/50 hover:bg-accent/[0.07]',
                              )}
                            >
                              <span
                                className={cn(
                                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                                  source.isPrimary ? 'bg-accent-ink/10 text-accent-ink' : 'bg-line/[0.06] text-accent',
                                )}
                              >
                                {isLoading ? <Spinner /> : <Download className="h-4 w-4" />}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-2">
                                  <span className="truncate text-sm font-semibold">{source.label}</span>
                                  {source.isPrimary ? (
                                    <span className="shrink-0 rounded-full bg-accent-ink/15 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em]">
                                      {t('apps.recommended')}
                                    </span>
                                  ) : null}
                                </span>
                                <span className={cn('mt-0.5 flex items-center gap-2 text-[11.5px]', source.isPrimary ? 'text-accent-ink/75' : 'text-muted')}>
                                  <span className="inline-flex items-center gap-1.5">
                                    <Star className="h-3 w-3" /> {providerLabel(source.provider)}
                                  </span>
                                  {source.fileSizeBytes ? <span>· {formatBytes(source.fileSizeBytes, locale)}</span> : null}
                                </span>
                              </span>
                              <ArrowUpRight className="h-4 w-4 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}

                {grouped.length > 0 ? (
                  <p className="flex items-start gap-2 border-t border-line/[0.08] pt-4 text-[11.5px] leading-relaxed text-muted">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                    Downloads are served directly by the selected provider. Repeated clicks within 10 seconds count once.
                  </p>
                ) : null}
              </div>
            </div>

            {(developerName || app.developerUrl || app.category) && (
              <div className="card mt-5 space-y-3 p-5 text-sm">
                {developerName ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted">{t('apps.developer')}</span>
                    {app.developerUrl ? (
                      <a href={app.developerUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-accent hover:underline">
                        {developerName} <ArrowUpRight className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="font-medium text-ink">{developerName}</span>
                    )}
                  </div>
                ) : null}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted">{t('apps.downloadsTotal')}</span>
                  <span className="font-medium text-ink">{formatNumber(app.downloadsCount, locale)}</span>
                </div>
                {app.releaseDate ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted">{t('apps.releaseDate')}</span>
                    <span className="font-medium text-ink">{formatDate(app.releaseDate, locale)}</span>
                  </div>
                ) : null}
                {categoryName ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted">{t('apps.category')}</span>
                    <span className="font-medium text-ink">{categoryName}</span>
                  </div>
                ) : null}
              </div>
            )}
          </aside>
        </div>

        {app.related.length > 0 ? (
          <section className="mt-20 border-t border-line/[0.08] pt-14">
            <h2 className="display-title text-3xl sm:text-4xl">{t('apps.related')}</h2>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {app.related.map((item, index) => (
                <ApplicationCard key={item.id} application={item} index={index} />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <Modal open={Boolean(lightbox)} onClose={() => setLightbox(null)} title={`${name} — ${t('apps.screenshots')}`} size="xl">
        {lightbox ? <img src={lightbox} alt={`${name} screenshot`} className="w-full rounded-xl border border-line/10" /> : null}
      </Modal>
    </div>
  );
}
