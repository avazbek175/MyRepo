import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { ArrowUpRight, CheckCircle2, Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { contactMessageSchema, type ContactMessageInput } from '@portfolio/shared';
import { toast } from 'sonner';
import { ApiError, publicApi } from '@/lib/api';
import { useSite } from '@/contexts/SiteContext';
import { useSeo } from '@/hooks/useSeo';
import { useT } from '@/i18n';
import { pick } from '@/lib/utils';
import { SocialIcon } from '@/components/public/PublicLayout';
import { Field, Spinner } from '@/components/ui';
import type { ContactContent } from '@/types/api';

interface ContactResponse {
  ok: boolean;
  id?: string;
  createdAt?: string;
}

export default function ContactPage() {
  const { settings, bootstrap, socialLinks, locale } = useSite();
  const { t } = useT();
  const contact = (bootstrap?.content?.contact ?? null) as ContactContent | null;
  const startedAt = useRef(Date.now());
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useSeo({
    route: '/contact',
    title: contact ? pick(contact.heading, locale) : 'Contact',
    description: contact ? pick(contact.description, locale) : undefined,
  });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ContactMessageInput>({
    resolver: zodResolver(contactMessageSchema) as never,
    defaultValues: { name: '', email: '', subject: '', message: '', website: '' },
  });

  const c = (key: keyof ContactContent): string => (contact ? pick(contact[key] as never, locale) : '');

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await publicApi.post<ContactResponse>('/contact', {
        name: values.name,
        email: values.email,
        subject: values.subject,
        message: values.message,
        website: values.website ?? '',
        elapsedMs: Date.now() - startedAt.current,
      });
      setSent(true);
      reset();
      toast.success(c('successMessage') || 'Message sent');
    } catch (error) {
      if (error instanceof ApiError) {
        let matched = false;
        for (const [field, messages] of Object.entries(error.fieldErrors)) {
          if (field === 'name' || field === 'email' || field === 'subject' || field === 'message') {
            setError(field, { type: 'server', message: messages[0] });
            matched = true;
          }
        }
        if (!matched) setFormError(error.message);
      } else {
        setFormError(c('errorMessage') || t('error.text'));
      }
    }
  });

  return (
    <>
      <section className="relative overflow-hidden border-b border-line/[0.07] pb-12 pt-14 sm:pb-16 sm:pt-20">
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(70%_80%_at_35%_20%,black,transparent)]" />
        <div className="pointer-events-none absolute -right-24 -top-32 h-[420px] w-[420px] rounded-full bg-accent/20 blur-[110px]" />
        <div className="container-x relative">
          <p className="eyebrow">{t('nav.contact', { defaultValue: 'Contact' })}</p>
          <h1 className="display-title mt-4 max-w-3xl text-balance text-4xl leading-[1.04] sm:text-5xl lg:text-[64px]">
            {c('heading') || 'Let’s build something great together.'}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">{c('description')}</p>
        </div>
      </section>

      <section className="container-x py-12 sm:py-16">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
          {/* info */}
          <motion.aside initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className="space-y-5">
            <div className="card p-6">
              <h2 className="font-display text-xl font-semibold tracking-tight text-ink">{t('contact.infoTitle')}</h2>
              <ul className="mt-6 space-y-5">
                {settings?.email ? (
                  <li className="flex items-start gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-accent">
                      <Mail className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">{t('contact.email')}</p>
                      <a href={`mailto:${settings.email}`} className="mt-0.5 block truncate text-sm font-medium text-ink hover:text-accent">
                        {settings.email}
                      </a>
                    </div>
                  </li>
                ) : null}
                {settings?.phone ? (
                  <li className="flex items-start gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-accent">
                      <Phone className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">{t('contact.phone')}</p>
                      <a href={`tel:${settings.phone.replace(/\s+/g, '')}`} className="mt-0.5 block text-sm font-medium text-ink hover:text-accent">
                        {settings.phone}
                      </a>
                    </div>
                  </li>
                ) : null}
                {settings?.location ? (
                  <li className="flex items-start gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-accent">
                      <MapPin className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">{t('contact.location')}</p>
                      <p className="mt-0.5 text-sm font-medium text-ink">{settings.location}</p>
                    </div>
                  </li>
                ) : null}
                <li className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-accent">
                    <Clock className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">Response time</p>
                    <p className="mt-0.5 text-sm font-medium text-ink">{c('responseNote')}</p>
                  </div>
                </li>
              </ul>
            </div>

            {socialLinks.filter((social) => social.isActive).length > 0 ? (
              <div className="card p-6">
                <h3 className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">{t('contact.follow')}</h3>
                <div className="mt-4 flex flex-wrap gap-2">
                  {socialLinks
                    .filter((social) => social.isActive)
                    .sort((a, b) => a.sortOrder - b.sortOrder)
                    .map((social) => (
                      <a
                        key={social.id}
                        href={social.url}
                        target="_blank"
                        rel="noopener noreferrer me"
                        className="chip gap-2 py-2 pl-2.5 pr-3.5 hover:border-accent/50 hover:text-ink"
                      >
                        <SocialIcon icon={social.icon} className="h-3.5 w-3.5 text-accent" />
                        {social.label}
                        <ArrowUpRight className="h-3 w-3" />
                      </a>
                    ))}
                </div>
              </div>
            ) : null}
          </motion.aside>

          {/* form */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.08 }} className="card p-6 sm:p-8">
            {sent ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center text-center">
                <motion.span
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 240, damping: 18 }}
                  className="flex h-16 w-16 items-center justify-center rounded-full bg-accent/15 text-accent"
                >
                  <CheckCircle2 className="h-8 w-8" />
                </motion.span>
                <h2 className="display-title mt-6 text-3xl">{c('successMessage') || 'Your message has been sent.'}</h2>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">{t('contact.successDetail')}</p>
                <button
                  type="button"
                  className="btn-secondary btn-sm mt-7"
                  onClick={() => {
                    startedAt.current = Date.now();
                    setSent(false);
                  }}
                >
                  {t('contact.sendAnother')}
                </button>
              </div>
            ) : (
              <form onSubmit={onSubmit} noValidate className="space-y-5">
                <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">{c('formTitle') || 'Send a message'}</h2>
                {formError ? (
                  <p className="rounded-xl border border-danger/25 bg-danger/10 px-4 py-3 text-sm text-danger" role="alert">
                    {formError}
                  </p>
                ) : null}

                {/* Honeypot — hidden from humans and assistive tech. */}
                <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
                  <label htmlFor="website">Website</label>
                  <input id="website" type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label={c('nameLabel') || 'Name'} htmlFor="name" error={errors.name?.message ?? (errors.name ? t('contact.nameRequired') : undefined)} required>
                    <input id="name" type="text" autoComplete="name" placeholder={t('contact.namePlaceholder')} className="input" {...register('name')} aria-invalid={Boolean(errors.name)} />
                  </Field>
                  <Field label={c('emailLabel') || 'Email'} htmlFor="email" error={errors.email?.message ?? (errors.email ? t('contact.emailInvalid') : undefined)} required>
                    <input id="email" type="email" autoComplete="email" placeholder={t('contact.emailPlaceholder')} className="input" {...register('email')} aria-invalid={Boolean(errors.email)} />
                  </Field>
                </div>
                <Field label={c('subjectLabel') || 'Subject'} htmlFor="subject" error={errors.subject?.message ?? (errors.subject ? t('contact.subjectRequired') : undefined)} required>
                  <input id="subject" type="text" placeholder={t('contact.subjectPlaceholder')} className="input" {...register('subject')} aria-invalid={Boolean(errors.subject)} />
                </Field>
                <Field label={c('messageLabel') || 'Message'} htmlFor="message" error={errors.message?.message ?? (errors.message ? t('contact.messageRequired') : undefined)} required>
                  <textarea id="message" rows={7} placeholder={t('contact.messagePlaceholder')} className="textarea resize-y" {...register('message')} aria-invalid={Boolean(errors.message)} />
                </Field>
                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <p className="max-w-xs text-xs leading-relaxed text-muted">Your details are only used to reply to this message.</p>
                  <button type="submit" className="btn-primary min-w-[170px] px-6" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <>
                        <Spinner /> {t('contact.sending')}
                      </>
                    ) : (
                      <>
                        {c('submitLabel') || 'Send message'} <Send className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      </section>
    </>
  );
}
