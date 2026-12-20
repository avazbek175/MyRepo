import { Link } from 'react-router-dom';
import { ArrowRight, FileQuestion } from 'lucide-react';
import { useSeo } from '@/hooks/useSeo';
import { useT } from '@/i18n';

export default function NotFoundPage() {
  const { t } = useT();
  useSeo({ title: t('notFound.title'), description: t('notFound.text'), noIndex: true });

  return (
    <section className="relative overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(60%_70%_at_50%_30%,black,transparent)]" />
      <div className="pointer-events-none absolute left-1/2 top-10 h-[380px] w-[380px] -translate-x-1/2 rounded-full bg-accent/15 blur-[110px]" />
      <div className="container-x relative flex min-h-[70vh] flex-col items-center justify-center py-20 text-center">
        <p className="font-display text-[120px] font-bold leading-none tracking-tighter text-ink/[0.07] sm:text-[180px]">404</p>
        <div className="-mt-16 sm:-mt-24">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-accent/30 bg-accent/10 text-accent">
            <FileQuestion className="h-6 w-6" />
          </span>
          <p className="eyebrow mt-6 justify-center">{t('notFound.eyebrow')}</p>
          <h1 className="display-title mt-4 max-w-2xl text-balance text-4xl leading-[1.06] sm:text-5xl">{t('notFound.title')}</h1>
          <p className="mx-auto mt-4 max-w-lg text-[15px] leading-relaxed text-muted">{t('notFound.text')}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/" className="btn-primary px-6">
              {t('notFound.home')} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/projects" className="btn-secondary">
              {t('notFound.projects')}
            </Link>
            <Link to="/applications" className="btn-secondary">
              {t('notFound.apps')}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
