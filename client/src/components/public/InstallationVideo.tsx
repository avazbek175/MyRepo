import { youTubeEmbedUrl } from '@portfolio/shared';
import { useT } from '@/i18n';

/**
 * Responsive YouTube embed. Renders nothing for missing or non-YouTube URLs,
 * and always uses the privacy-friendly youtube-nocookie embed origin (never a
 * raw iframe URL).
 */
export function InstallationVideo({
  url,
  title,
  heading,
  className,
}: {
  url: string | null | undefined;
  title: string;
  /** Section heading; defaults to the application installation video label. */
  heading?: string;
  className?: string;
}) {
  const { t } = useT();
  const embedUrl = youTubeEmbedUrl(url);
  if (!embedUrl) return null;

  return (
    <section className={`mt-14 ${className ?? ''}`} data-testid="installation-video">
      <h2 className="display-title text-2xl sm:text-3xl">{heading ?? t('apps.installationVideo')}</h2>
      <div className="mt-6 aspect-video overflow-hidden rounded-2xl border border-line/10 bg-black">
        <iframe
          src={embedUrl}
          title={`${title} — ${heading ?? t('apps.installationVideo')}`}
          className="h-full w-full"
          loading="lazy"
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
    </section>
  );
}

export default InstallationVideo;
