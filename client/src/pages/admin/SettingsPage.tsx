import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Globe2, Palette, RotateCcw, Save, Share2, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import {
  AVAILABILITY_STATUSES,
  FONT_FAMILIES,
  LOCALES,
  type AvailabilityStatus,
  type FontFamily,
  type Locale,
} from '@portfolio/shared';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { Field, InlineError, PageLoader, Spinner, ImageUpload } from '@/components/ui';
import { AdminHeader, AdminQueryError, errorMessage } from '@/components/admin/AdminShell';
import type { SiteSettings } from '@/types/api';

type SettingsForm = Record<string, string | boolean>;

const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  AVAILABLE: 'Available for projects',
  OPEN_TO_WORK: 'Open to work',
  NOT_AVAILABLE: 'Not available',
};

const LOCALE_NAMES: Record<Locale, string> = { uz: "O'zbekcha (Uzbek)", en: 'English', ru: 'Русский (Russian)' };

const IMAGE_UPLOAD_FIELDS = {
  logoUrl: {
    label: 'Logo URL',
    placeholder: '/api/v1/media/… or https://…',
    maxSize: 5 * 1024 * 1024, // 5MB
  },
  faviconUrl: {
    label: 'Favicon URL',
    placeholder: '/favicon.svg',
    maxSize: 1 * 1024 * 1024, // 1MB
  },
  ogImageUrl: {
    label: 'Default OG image URL',
    placeholder: '/api/v1/media/… or https://…',
    maxSize: 5 * 1024 * 1024, // 5MB
  },
};

const TEXT_FIELDS: { key: keyof SiteSettings; label: string; hint?: string; textarea?: boolean; rows?: number; placeholder?: string; span?: boolean }[] = [
  { key: 'siteName', label: 'Site name', placeholder: 'Avazbek — Portfolio' },
  { key: 'siteTagline', label: 'Tagline', placeholder: 'Full-Stack Developer & Product Engineer' },
  { key: 'siteDescription', label: 'Site description', textarea: true, rows: 3, span: true, hint: 'Used for meta descriptions and in the footer.' },
  { key: 'seoTitle', label: 'Default SEO title', hint: 'Up to 80 characters. Page-level overrides in SEO take priority.' },
  { key: 'seoDescription', label: 'Default SEO description', textarea: true, rows: 2, hint: 'Up to 220 characters.' },
  { key: 'seoKeywords', label: 'SEO keywords', placeholder: 'full-stack, react, node.js' },
  { key: 'twitterHandle', label: 'Twitter / X handle', placeholder: '@avazbek' },
  { key: 'footerText', label: 'Footer text', textarea: true, rows: 2, span: true },
  { key: 'copyrightText', label: 'Copyright text', span: true, placeholder: '© 2026 Avazbek. All rights reserved.' },
];

function toForm(settings: SiteSettings): SettingsForm {
  const result: SettingsForm = {};
  for (const [key, value] of Object.entries(settings)) {
    if (typeof value === 'boolean') result[key] = value;
    else if (value === null || value === undefined) result[key] = '';
    else result[key] = String(value);
  }
  return result;
}

export default function SettingsPage() {
  const { can, refreshAdmin } = useAuth();
  const canManage = can('settings.manage');
  const queryClient = useQueryClient();
  const [form, setForm] = useState<SettingsForm | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => api.get<SiteSettings>('/admin/settings', { auth: true }),
  });

  useEffect(() => {
    if (query.data) setForm(toForm(query.data));
  }, [query.data]);

  const dirty = Boolean(query.data && form && JSON.stringify(form) !== JSON.stringify(toForm(query.data)));

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!form) throw new Error('Settings are not loaded');
      const payload: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(form)) {
        if (key === 'id' || key === 'updatedAt') continue;
        payload[key] = typeof value === 'string' ? value.trim() : value;
      }
      // Optional fields: send null instead of empty strings.
      for (const key of ['logoUrl', 'faviconUrl', 'profileImageUrl', 'phone', 'location', 'resumeUrl', 'seoKeywords', 'ogImageUrl', 'twitterHandle']) {
        if (payload[key] === '') payload[key] = null;
      }
      return api.put<SiteSettings>('/admin/settings', payload, { auth: true });
    },
    onSuccess: (saved) => {
      toast.success('Site settings saved');
      setFieldErrors({});
      setFormError(null);
      setForm(toForm(saved));
      queryClient.setQueryData(['admin', 'settings'], saved);
      void queryClient.invalidateQueries({ queryKey: ['bootstrap'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      void refreshAdmin();
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setFieldErrors(error.fieldErrors);
        setFormError(error.message);
      } else setFormError(errorMessage(error));
    },
  });

  if (query.isLoading) return <PageLoader label="Loading settings…" />;
  if (query.isError || !query.data || !form) return <AdminQueryError error={query.error} onRetry={() => void query.refetch()} />;

  const set = (key: string, value: string | boolean) => setForm((prev) => ({ ...(prev ?? {}), [key]: value }));
  const err = (field: string) => fieldErrors[field]?.[0];

  return (
    <div>
      <AdminHeader
        title="Site settings"
        description="Brand identity, contact details, theme, defaults and SEO fallbacks used across the entire public website."
        actions={
          canManage ? (
            <>
              <button
                type="button"
                className="btn-secondary btn-sm"
                disabled={!dirty || saveMutation.isPending}
                onClick={() => setForm(toForm(query.data!))}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
              <button type="button" className="btn-primary btn-sm" disabled={!dirty || saveMutation.isPending} onClick={() => saveMutation.mutate()}>
                {saveMutation.isPending ? <Spinner /> : <Save className="h-3.5 w-3.5" />} Save settings
              </button>
            </>
          ) : null
        }
      />

      {!canManage ? (
        <div className="mb-5 rounded-xl border border-line/10 bg-line/[0.03] px-4 py-3 text-xs text-muted">
          Your role can view settings but not change them.
        </div>
      ) : null}

      <form
        className={cn('space-y-6', !canManage && 'pointer-events-none opacity-75')}
        onSubmit={(event) => {
          event.preventDefault();
          saveMutation.mutate();
        }}
      >
        {formError ? <InlineError>{formError}</InlineError> : null}

        {/* Brand & SEO */}
        <section className="admin-card p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/12 text-accent">
              <Globe2 className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-lg font-semibold tracking-tight text-ink">Brand & SEO defaults</h3>
              <p className="text-xs text-muted">Shown in the header, footer, search results and social previews.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {TEXT_FIELDS.slice(0, 2).map((field) => (
              <Field key={field.key} label={field.label} htmlFor={`set-${field.key}`} error={err(field.key)} hint={field.hint} required>
                <input id={`set-${field.key}`} value={String(form[field.key] ?? '')} onChange={(event) => set(field.key, event.target.value)} placeholder={field.placeholder} className="input" />
              </Field>
            ))}
            {TEXT_FIELDS.slice(2, 3).map((field) => (
              <Field key={field.key} label={field.label} htmlFor={`set-${field.key}`} error={err(field.key)} hint={field.hint} required className="sm:col-span-2">
                <textarea id={`set-${field.key}`} value={String(form[field.key] ?? '')} onChange={(event) => set(field.key, event.target.value)} rows={field.rows} className="textarea resize-y" />
              </Field>
            ))}
            <ImageUpload
              value={String(form.logoUrl ?? '')}
              onImagesChange={urls => set('logoUrl', urls[0] ?? '')}
              placeholder={IMAGE_UPLOAD_FIELDS.logoUrl.placeholder}
              maxSize={IMAGE_UPLOAD_FIELDS.logoUrl.maxSize}
              showRemove={form?.logoUrl !== ''}
              removeLabel="Remove logo"
            />
            <ImageUpload
              value={String(form.faviconUrl ?? '')}
              onImagesChange={urls => set('faviconUrl', urls[0] ?? '')}
              placeholder={IMAGE_UPLOAD_FIELDS.faviconUrl.placeholder}
              maxSize={IMAGE_UPLOAD_FIELDS.faviconUrl.maxSize}
              showRemove={form?.faviconUrl !== ''}
              removeLabel="Remove favicon"
            />
            <ImageUpload
              value={String(form.ogImageUrl ?? '')}
              onImagesChange={urls => set('ogImageUrl', urls[0] ?? '')}
              placeholder={IMAGE_UPLOAD_FIELDS.ogImageUrl.placeholder}
              maxSize={IMAGE_UPLOAD_FIELDS.ogImageUrl.maxSize}
              showRemove={form?.ogImageUrl !== ''}
              removeLabel="Remove OG image"
            />
            <Field label="Default SEO title" htmlFor="set-seoTitle" error={err('seoTitle')} hint="Up to 80 characters. Page-level overrides in SEO take priority." required>
              <input id="set-seoTitle" value={String(form.seoTitle ?? '')} onChange={(event) => set('seoTitle', event.target.value)} className="input" />
            </Field>
            <Field label="Default SEO description" htmlFor="set-seoDescription" error={err('seoDescription')} hint="Up to 220 characters." required>
              <textarea id="set-seoDescription" value={String(form.seoDescription ?? '')} onChange={(event) => set('seoDescription', event.target.value)} rows={2} className="textarea resize-y" />
            </Field>
            <Field label="SEO keywords" htmlFor="set-seoKeywords" error={err('seoKeywords')}>
              <input id="set-seoKeywords" value={String(form.seoKeywords ?? '')} onChange={(event) => set('seoKeywords', event.target.value)} placeholder="full-stack, react, node.js" className="input" />
            </Field>
            <Field label="Twitter / X handle" htmlFor="set-twitterHandle" error={err('twitterHandle')}>
              <input id="set-twitterHandle" value={String(form.twitterHandle ?? '')} onChange={(event) => set('twitterHandle', event.target.value)} placeholder="@avazbek" className="input" />
            </Field>
            <Field label="Footer text" htmlFor="set-footerText" error={err('footerText')} required className="sm:col-span-2">
              <textarea id="set-footerText" value={String(form.footerText ?? '')} onChange={(event) => set('footerText', event.target.value)} rows={2} className="textarea resize-y" />
            </Field>
            <Field label="Copyright text" htmlFor="set-copyrightText" error={err('copyrightText')} required className="sm:col-span-2">
              <input id="set-copyrightText" value={String(form.copyrightText ?? '')} onChange={(event) => set('copyrightText', event.target.value)} className="input" />
            </Field>
          </div>
        </section>

        {/* Profile & contact */}
        <section className="admin-card p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/12 text-accent">
              <UserRound className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-lg font-semibold tracking-tight text-ink">Profile & contact</h3>
              <p className="text-xs text-muted">Owner identity, contact channels and availability shown on the About and Contact pages.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Profile name" htmlFor="set-profileName" error={err('profileName')} required>
              <input id="set-profileName" value={String(form.profileName ?? '')} onChange={(event) => set('profileName', event.target.value)} className="input" />
            </Field>
            <Field label="Profile title" htmlFor="set-profileTitle" error={err('profileTitle')} required>
              <input id="set-profileTitle" value={String(form.profileTitle ?? '')} onChange={(event) => set('profileTitle', event.target.value)} className="input" />
            </Field>
<ImageUpload
  value={String(form.profileImageUrl ?? '')}
  onImagesChange={urls => set('profileImageUrl', urls[0] ?? '')}
  placeholder="Profile photo"
  maxSize={5 * 1024 * 1024} // 5MB
  cropAspect={5 / 4} // matches the homepage hero card aspect-[5/4]
  showRemove={form?.profileImageUrl !== ''}
  removeLabel="Remove photo"
/>
            <Field label="Resume / CV URL" htmlFor="set-resumeUrl" error={err('resumeUrl')}>
              <input id="set-resumeUrl" value={String(form.resumeUrl ?? '')} onChange={(event) => set('resumeUrl', event.target.value)} placeholder="/api/v1/media/… or https://…" className="input" />
            </Field>
            <Field label="Contact email" htmlFor="set-email" error={err('email')} required>
              <input id="set-email" type="email" value={String(form.email ?? '')} onChange={(event) => set('email', event.target.value)} className="input" />
            </Field>
            <Field label="Phone" htmlFor="set-phone" error={err('phone')}>
              <input id="set-phone" value={String(form.phone ?? '')} onChange={(event) => set('phone', event.target.value)} placeholder="+998 90 000 00 00" className="input" />
            </Field>
            <Field label="Location" htmlFor="set-location" error={err('location')}>
              <input id="set-location" value={String(form.location ?? '')} onChange={(event) => set('location', event.target.value)} placeholder="Tashkent, Uzbekistan" className="input" />
            </Field>
            <Field label="Availability status" htmlFor="set-availabilityStatus" error={err('availabilityStatus')} required>
              <select id="set-availabilityStatus" value={String(form.availabilityStatus ?? 'AVAILABLE')} onChange={(event) => set('availabilityStatus', event.target.value)} className="select">
                {AVAILABILITY_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {AVAILABILITY_LABELS[status]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Availability label" htmlFor="set-availabilityLabel" error={err('availabilityLabel')} hint="Shown next to the status dot in the header/hero." required className="sm:col-span-2">
              <input id="set-availabilityLabel" value={String(form.availabilityLabel ?? '')} onChange={(event) => set('availabilityLabel', event.target.value)} placeholder="Available for freelance & full-time roles" className="input" />
            </Field>
          </div>
        </section>

        {/* Appearance */}
        <section className="admin-card p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/12 text-accent">
              <Palette className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-lg font-semibold tracking-tight text-ink">Appearance & locale</h3>
              <p className="text-xs text-muted">Accent colour, display font and the defaults new visitors start with.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Accent colour" htmlFor="set-accentColor" error={err('accentColor')} hint="6-digit hex, e.g. #C6F24E" required>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(String(form.accentColor ?? '')) ? String(form.accentColor) : '#c6f24e'}
                  onChange={(event) => set('accentColor', event.target.value.toUpperCase())}
                  className="h-[42px] w-12 shrink-0 cursor-pointer rounded-xl border border-line/12 bg-transparent p-1"
                  aria-label="Pick accent colour"
                />
                <input id="set-accentColor" value={String(form.accentColor ?? '')} onChange={(event) => set('accentColor', event.target.value)} className="input font-mono text-xs uppercase" />
              </div>
            </Field>
            <Field label="Display font" htmlFor="set-fontFamily" error={err('fontFamily')} required>
              <select id="set-fontFamily" value={String(form.fontFamily ?? 'Manrope')} onChange={(event) => set('fontFamily', event.target.value as FontFamily)} className="select">
                {FONT_FAMILIES.map((font) => (
                  <option key={font} value={font}>
                    {font}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Default theme" htmlFor="set-defaultTheme" error={err('defaultTheme')} required>
              <select id="set-defaultTheme" value={String(form.defaultTheme ?? 'dark')} onChange={(event) => set('defaultTheme', event.target.value)} className="select">
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </select>
            </Field>
            <Field label="Default language" htmlFor="set-defaultLocale" error={err('defaultLocale')} required>
              <select id="set-defaultLocale" value={String(form.defaultLocale ?? 'uz')} onChange={(event) => set('defaultLocale', event.target.value)} className="select">
                {LOCALES.map((locale) => (
                  <option key={locale} value={locale}>
                    {LOCALE_NAMES[locale]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-line/10 bg-line/[0.02] p-4">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl font-display text-sm font-bold text-accent-ink"
              style={{ background: /^#[0-9a-fA-F]{6}$/.test(String(form.accentColor ?? '')) ? String(form.accentColor) : '#c6f24e' }}
            >
              Aa
            </span>
            <div>
              <p className="text-xs font-medium text-ink">Live preview</p>
              <p className="text-[11.5px] text-muted">Visitors see this accent colour and font immediately after saving.</p>
            </div>
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-accent">
              <Share2 className="h-3 w-3" /> {String(form.defaultLocale ?? 'uz').toUpperCase()} · {String(form.defaultTheme ?? 'dark')}
            </span>
          </div>
        </section>
      </form>
    </div>
  );
}
