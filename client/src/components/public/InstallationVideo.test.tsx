import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { InstallationVideo } from './InstallationVideo';

describe('InstallationVideo', () => {
  it('embeds a valid YouTube URL through youtube-nocookie', () => {
    render(<InstallationVideo url="https://youtu.be/dQw4w9WgXcQ" title="Test App" />);
    const iframe = screen.getByTestId('installation-video').querySelector('iframe') as HTMLIFrameElement;
    expect(iframe.src).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(iframe.getAttribute('src')).not.toContain('youtube.com/watch');
  });

  it('renders nothing when the URL is missing', () => {
    render(<InstallationVideo url={null} title="Test App" />);
    expect(screen.queryByTestId('installation-video')).not.toBeInTheDocument();
  });

  it('renders nothing for a non-YouTube URL', () => {
    render(<InstallationVideo url="https://evil.example/embed/dQw4w9WgXcQ" title="Test App" />);
    expect(screen.queryByTestId('installation-video')).not.toBeInTheDocument();
  });

  it('uses a custom localized heading', () => {
    render(<InstallationVideo url="https://youtu.be/dQw4w9WgXcQ" title="Test Command" heading="Foydalanish va o‘rnatish videosi" />);
    expect(screen.getByRole('heading', { name: 'Foydalanish va o‘rnatish videosi' })).toBeInTheDocument();
  });
});
