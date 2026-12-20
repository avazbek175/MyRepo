import { useEffect } from 'react';
import { useSite } from '@/contexts/SiteContext';
import { absoluteUrl } from '@/lib/utils';

export interface SeoInput {
  /** Route key used to look up a PageSeo override (e.g. `/projects`). */
  route?: string;
  title: string;
  description?: string;
  image?: string | null;
  type?: 'website' | 'article' | 'product';
  noIndex?: boolean;
  jsonLd?: Record<string, unknown> | null;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string | null): void {
  const selector = `meta[${attr}="${key}"]`;
  let tag = document.head.querySelector<HTMLMetaElement>(selector);
  if (!content) {
    tag?.remove();
    return;
  }
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertLink(rel: string, href: string | null): void {
  const selector = `link[rel="${rel}"]`;
  let tag = document.head.querySelector<HTMLLinkElement>(selector);
  if (!href) {
    tag?.remove();
    return;
  }
  if (!tag) {
    tag = document.createElement('link');
    tag.setAttribute('rel', rel);
    document.head.appendChild(tag);
  }
  tag.setAttribute('href', href);
}

/**
 * Keeps document title, meta description, Open Graph/Twitter tags, canonical
 * and optional JSON-LD in sync with the current page and the CMS SEO overrides.
 */
export function useSeo({ route, title, description, image, type = 'website', noIndex = false, jsonLd }: SeoInput): void {
  const { settings, pageSeo } = useSite();
  const override = route ? pageSeo.find((entry) => entry.route === route) : undefined;

  useEffect(() => {
    const siteName = settings?.siteName ?? 'Portfolio';
    const finalTitle = override?.title || `${title} — ${siteName}`;
    const finalDescription = override?.description || description || settings?.seoDescription || settings?.siteDescription || '';
    const finalImage = absoluteUrl(override?.ogImageUrl || image || settings?.ogImageUrl || settings?.profileImageUrl);
    const canonical = override?.canonicalUrl || (typeof window !== 'undefined' ? window.location.origin + window.location.pathname : undefined);
    const shouldNoIndex = noIndex || Boolean(override?.noIndex);

    document.title = finalTitle;
    upsertMeta('name', 'description', finalDescription);
    upsertMeta('name', 'keywords', override?.keywords || settings?.seoKeywords || null);
    upsertMeta('name', 'robots', shouldNoIndex ? 'noindex, nofollow' : 'index, follow');
    upsertMeta('property', 'og:title', finalTitle);
    upsertMeta('property', 'og:description', finalDescription);
    upsertMeta('property', 'og:type', type);
    upsertMeta('property', 'og:site_name', siteName);
    upsertMeta('property', 'og:url', canonical ?? null);
    upsertMeta('property', 'og:image', finalImage ?? null);
    upsertMeta('name', 'twitter:card', finalImage ? 'summary_large_image' : 'summary');
    upsertMeta('name', 'twitter:title', finalTitle);
    upsertMeta('name', 'twitter:description', finalDescription);
    upsertMeta('name', 'twitter:image', finalImage ?? null);
    upsertMeta('name', 'twitter:site', settings?.twitterHandle ? `@${settings.twitterHandle.replace(/^@/, '')}` : null);
    upsertLink('canonical', canonical ?? null);

    const scriptId = 'pv-jsonld';
    document.getElementById(scriptId)?.remove();
    if (jsonLd) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }
  }, [override, title, description, image, type, noIndex, jsonLd, settings, route]);
}
