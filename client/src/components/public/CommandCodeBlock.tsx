import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useT } from '@/i18n';
import { cn } from '@/lib/utils';

/**
 * Copy a value to the clipboard. Falls back to a hidden textarea on browsers
 * that do not expose the async Clipboard API (e.g. non-secure contexts).
 */
export async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Plain-text command block with a copy button. The command is rendered as a
 * text node inside <pre><code> - it is never executed and never injected as HTML.
 */
export function CommandCodeBlock({ code, className, compact = false }: { code: string; className?: string; compact?: boolean }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  async function handleCopy() {
    const ok = await copyText(code);
    if (!ok) return;
    setCopied(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className={cn('group relative overflow-hidden rounded-xl border border-line/10 bg-black/40', className)}>
      <pre className={cn('overflow-x-auto p-4 pr-14 font-mono text-[12.5px] leading-relaxed text-ink/90', compact && 'max-h-40')}>
        <code className="whitespace-pre">{code}</code>
      </pre>
      <button
        type="button"
        onClick={() => void handleCopy()}
        className="absolute right-2 top-2 inline-flex items-center gap-1.5 rounded-lg border border-line/15 bg-surface/90 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted backdrop-blur transition-colors hover:border-accent/40 hover:text-ink"
        aria-label={t('commands.copy')}
      >
        {copied ? <Check className="h-3 w-3 text-accent" /> : <Copy className="h-3 w-3" />}
        {copied ? t('commands.copied') : t('commands.copy')}
      </button>
    </div>
  );
}
