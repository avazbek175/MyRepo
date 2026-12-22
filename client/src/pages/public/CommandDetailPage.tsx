import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Info,
  ShieldAlert,
  Tag,
  Terminal,
} from 'lucide-react';
import { publicApi } from '@/lib/api';
import { useSite } from '@/contexts/SiteContext';
import { useSeo } from '@/hooks/useSeo';
import { useT } from '@/i18n';
import { pickField } from '@/lib/utils';
import { Markdown } from '@/components/Markdown';
import { InstallationVideo } from '@/components/public/InstallationVideo';
import { CommandCodeBlock } from '@/components/public/CommandCodeBlock';
import { Badge, ErrorState, PageLoader } from '@/components/ui';
import type { CommandSummary } from '@/types/api';

export default function CommandDetailPage() {
  const { slug = '' } = useParams();
  const { locale } = useSite();
  const { t } = useT();

  const query = useQuery({
    queryKey: ['public', 'command', slug],
    queryFn: () => publicApi.get<CommandSummary>(`/commands/${encodeURIComponent(slug)}`),
    enabled: Boolean(slug),
  });

  const command = query.data;
  const record = (command ?? {}) as unknown as Record<string, unknown>;
  const title = command ? pickField(record, 'title', locale) : '';
  const description = command ? pickField(record, 'description', locale) : '';
  const instructions = command ? pickField(record, 'instructions', locale) : '';
  const prerequisites = command ? pickField(record, 'prerequisites', locale) : '';
  const warning = command ? pickField(record, 'warning', locale) : '';
  const categoryName = command?.category
    ? pickField(command.category as unknown as Record<string, unknown>, 'name', locale)
    : '';

  useSeo({
    route: '/commands/:slug',
    title: command?.seoTitle || title || t('commands.title'),
    description: command?.seoDescription || description,
    type: 'article',
  });

  if (query.isLoading) {
    return (
      <div className="container-x py-20">
        <PageLoader />
      </div>
    );
  }

  if (query.isError || !command) {
    return (
      <div className="container-x py-20">
        <ErrorState message={t('commands.notFound')} onRetry={() => void query.refetch()} />
        <div className="mt-6 text-center">
          <Link to="/commands" className="text-sm text-accent hover:underline">
            {t('commands.backToLibrary')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <article className="container-x py-14 sm:py-20">
      <Link to="/commands" className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.16em] text-muted transition-colors hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> {t('commands.backToLibrary')}
      </Link>

      <header className="mt-8 max-w-3xl">
        <div className="flex flex-wrap items-center gap-2">
          {categoryName ? (
            <Badge tone="accent">
              <Terminal className="mr-1 h-3 w-3" /> {categoryName}
            </Badge>
          ) : null}
          {command.featured ? <Badge tone="success">{t('commands.featured')}</Badge> : null}
        </div>
        <h1 className="display-title mt-4 text-balance text-4xl leading-[1.05] sm:text-5xl">{title}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{description}</p>
        {command.tags.length > 0 ? (
          <div className="mt-5 flex flex-wrap items-center gap-1.5">
            <Tag className="h-3.5 w-3.5 text-muted" />
            {command.tags.map((tag) => (
              <span key={tag} className="tag">
                {tag}
              </span>
            ))}
          </div>
        ) : null}
      </header>

      <section className="mt-10 max-w-4xl">
        <CommandCodeBlock code={command.command} />
      </section>

      {warning ? (
        <section className="mt-8 max-w-4xl rounded-2xl border border-danger/30 bg-danger/[0.07] p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
            <ShieldAlert className="h-5 w-5 text-danger" /> {t('commands.warning')}
          </h2>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink/85">{warning}</p>
        </section>
      ) : null}

      <InstallationVideo
        url={command.tutorialVideoUrl}
        title={title}
        heading={t('commands.tutorialVideo')}
        className="max-w-4xl"
      />

      <div className="mt-12 grid max-w-4xl gap-10 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight text-ink">
            <Clock3 className="h-4.5 w-4.5 text-accent" /> {t('commands.instructions')}
          </h2>
          {instructions ? (
            <Markdown content={instructions} className="mt-4" />
          ) : (
            <p className="mt-4 text-sm text-muted">{t('commands.noInstructions')}</p>
          )}
        </section>

        <aside className="space-y-6">
          <div className="card p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
              <CheckCircle2 className="h-4 w-4 text-accent" /> {t('commands.prerequisites')}
            </h2>
            {prerequisites ? (
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted">{prerequisites}</p>
            ) : (
              <p className="mt-3 text-sm text-muted">{t('commands.noPrerequisites')}</p>
            )}
          </div>

          <div className="card p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
              <Info className="h-4 w-4 text-accent" /> {t('commands.safety')}
            </h2>
            <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-muted">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
              {t('commands.safetyNote')}
            </p>
          </div>
        </aside>
      </div>
    </article>
  );
}
