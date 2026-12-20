const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

const YOUTUBE_HOSTS = new Set(['youtube.com', 'youtu.be', 'youtube-nocookie.com']);

/**
 * Extracts a YouTube video id from a watch, youtu.be, embed, shorts or live URL.
 * Returns null for anything that is not a supported YouTube URL.
 */
export function parseYouTubeVideoId(input: string | null | undefined): string | null {
  if (!input) return null;
  const value = input.trim();
  if (!value) return null;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, '');
  if (!YOUTUBE_HOSTS.has(host)) return null;

  const fromPath = (pattern: RegExp): string | null => {
    const match = url.pathname.match(pattern);
    return match && YOUTUBE_ID.test(match[1] ?? '') ? (match[1] as string) : null;
  };

  if (host === 'youtu.be') return fromPath(/^\/([A-Za-z0-9_-]{11})\/?$/);
  if (url.pathname === '/watch') {
    const id = url.searchParams.get('v');
    return id && YOUTUBE_ID.test(id) ? id : null;
  }
  return (
    fromPath(/^\/embed\/([A-Za-z0-9_-]{11})\/?$/) ??
    fromPath(/^\/shorts\/([A-Za-z0-9_-]{11})\/?$/) ??
    fromPath(/^\/live\/([A-Za-z0-9_-]{11})\/?$/)
  );
}

/** Canonical watch URL for storage, or null when the input is not a YouTube URL. */
export function normalizeYouTubeUrl(input: string | null | undefined): string | null {
  const id = parseYouTubeVideoId(input);
  return id ? `https://www.youtube.com/watch?v=${id}` : null;
}

/** Privacy-friendly embed URL, or null when the input is not a YouTube URL. */
export function youTubeEmbedUrl(input: string | null | undefined): string | null {
  const id = parseYouTubeVideoId(input);
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}
