import { Link } from 'react-router-dom';
import { ArrowRight, Terminal } from 'lucide-react';
import { useSite } from '@/contexts/SiteContext';
import { useT } from '@/i18n';
import { pickField } from '@/lib/utils';
import { Badge } from '@/components/ui';
import { CommandCodeBlock } from './CommandCodeBlock';
import type { CommandSummary } from '@/types/api';

export function CommandCard({ command }: { command: CommandSummary }) {
  const { locale } = useSite();
  const { t } = useT();
  const record = command as unknown as Record<string, unknown>;
  const title = pickField(record, 'title', locale);
  const description = pickField(record, 'description', locale);
  const categoryName = command.category
    ? pickField(command.category as unknown as Record<string, unknown>, 'name', locale)
    : null;

  return (
    <article className="card flex h-full min-w-0 flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <Link
          to={`/commands/${command.slug}`}
          className="font-display text-lg font-semibold tracking-tight text-ink transition-colors hover:text-accent"
        >
          {title}
        </Link>
        {categoryName ? (
          <Badge tone="accent" className="shrink-0">
            <Terminal className="mr-1 h-3 w-3" /> {categoryName}
          </Badge>
        ) : null}
      </div>
      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{description}</p>
      <CommandCodeBlock code={command.command} className="mt-4" compact />
      {command.tags.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {command.tags.slice(0, 6).map((tag) => (
            <span key={tag} className="tag">
              {tag}
            </span>
          ))}
        </div>
      ) : null}
      <Link
        to={`/commands/${command.slug}`}
        className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-medium text-accent hover:underline"
      >
        {t('commands.viewDetails')} <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </article>
  );
}
