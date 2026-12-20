import { describe, expect, it } from 'vitest';
import { normalizeYouTubeUrl, parseYouTubeVideoId, youTubeEmbedUrl } from '@portfolio/shared';

const ID = 'dQw4w9WgXcQ';

describe('YouTube URL handling', () => {
  it.each([
    [`https://www.youtube.com/watch?v=${ID}`, `https://www.youtube.com/watch?v=${ID}`],
    [`https://www.youtube.com/watch?v=${ID}&t=42s`, `https://www.youtube.com/watch?v=${ID}`],
    [`https://youtu.be/${ID}?si=abc`, `https://www.youtube.com/watch?v=${ID}`],
    [`https://www.youtube.com/embed/${ID}`, `https://www.youtube.com/watch?v=${ID}`],
    [`https://www.youtube.com/shorts/${ID}`, `https://www.youtube.com/watch?v=${ID}`],
    [`https://m.youtube.com/watch?v=${ID}`, `https://www.youtube.com/watch?v=${ID}`],
    [`https://www.youtube-nocookie.com/embed/${ID}`, `https://www.youtube.com/watch?v=${ID}`],
  ])('normalizes %s', (input, expected) => {
    expect(parseYouTubeVideoId(input)).toBe(ID);
    expect(normalizeYouTubeUrl(input)).toBe(expected);
    expect(youTubeEmbedUrl(input)).toBe(`https://www.youtube-nocookie.com/embed/${ID}`);
  });

  it.each([
    '',
    'not a url',
    'https://evil.example/watch?v=dQw4w9WgXcQ',
    'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ',
    'javascript:alert(1)',
    'https://www.youtube.com/watch?v=short',
    'https://youtu.be/',
  ])('rejects %s', (input) => {
    expect(parseYouTubeVideoId(input)).toBeNull();
    expect(normalizeYouTubeUrl(input)).toBeNull();
    expect(youTubeEmbedUrl(input)).toBeNull();
  });
});
