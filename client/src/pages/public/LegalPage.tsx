import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useSite } from '@/contexts/SiteContext';
import { useSeo } from '@/hooks/useSeo';
import { useT } from '@/i18n';
import { pick } from '@/lib/utils';
import { Markdown } from '@/components/Markdown';
import type { LegalContent } from '@/types/api';

export default function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const { bootstrap, locale } = useSite();
  const { t } = useT();
  const block = bootstrap?.content?.[kind] as LegalContent | undefined;
  const title = block ? pick(block.title, locale) : kind === 'privacy' ? 'Privacy Policy' : 'Terms of Use';
  const updated = block ? pick(block.updated, locale) : '';
  const intro = block ? pick(block.intro, locale) : '';
  const body = block ? pick(block.body, locale) : '';

  useSeo({
    route: kind === 'privacy' ? '/privacy' : '/terms',
    title,
    description: intro,
  });

  return (
    <div className="container-x max-w-3xl py-12 pt-16 sm:py-20">
      <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> {t('legal.back')}
      </Link>
      <p className="eyebrow mt-10">{kind === 'privacy' ? 'Legal · Privacy' : 'Legal · Terms'}</p>
      <h1 className="display-title mt-4 text-balance text-4xl leading-[1.05] sm:text-5xl">{title}</h1>
      {updated ? <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.16em] text-muted">{updated}</p> : null}
      {intro ? <p className="mt-8 border-l-2 border-accent pl-5 text-lg leading-relaxed text-ink/85">{intro}</p> : null}
      <div className="mt-10">
        <Markdown content={body} />
      </div>
    </div>
  );
}
