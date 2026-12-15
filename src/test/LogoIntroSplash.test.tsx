import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import {
  INTRO_SEEN_STORAGE_KEY,
  LogoIntroSplash,
  hasSeenLogoIntro,
} from '@/components/auth/LogoIntroSplash';

describe('LogoIntroSplash', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders fullscreen 100dvh overlay without skip button, locks scroll, and fades on onEnded', async () => {
    vi.useFakeTimers();
    const onExitStart = vi.fn();
    const onExitComplete = vi.fn();

    const { container, unmount } = render(
      <LogoIntroSplash onExitStart={onExitStart} onExitComplete={onExitComplete} />
    );

    const splash = screen.getByTestId('logo-intro-splash');
    expect(splash.className).toContain('fixed');
    expect(splash.className).toContain('inset-0');
    expect(splash.className).toContain('z-[9999]');
    expect(splash.className).toContain('h-[100dvh]');
    expect(splash).toHaveAttribute('role', 'dialog');
    expect(splash).toHaveAttribute('aria-modal', 'true');
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    const video = screen.getByLabelText('Citizen Complaint Platform logo animation');
    expect(video).toHaveAttribute('poster', '/assets/logo-intro-poster.jpg');
    expect(video).toHaveAttribute('playsinline');
    expect(video).toHaveAttribute('autoplay');
    expect(video).not.toHaveAttribute('controls');
    expect((video as HTMLVideoElement).muted).toBe(true);
    expect(video.className).toContain('civic-intro-video');

    const sourceEl = container.querySelector('source');
    expect(sourceEl).toHaveAttribute('src', '/assets/logo-intro.mp4');

    expect(hasSeenLogoIntro()).toBe(false);

    fireEvent.ended(video);

    expect(hasSeenLogoIntro()).toBe(true);
    expect(window.sessionStorage.getItem(INTRO_SEEN_STORAGE_KEY)).toBe('1');
    expect(onExitStart).toHaveBeenCalledTimes(1);
    expect(splash.className).toContain('opacity-0');
    expect(onExitComplete).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(380);
    });
    expect(onExitComplete).toHaveBeenCalledTimes(1);

    unmount();
    expect(document.body.style.overflow).toBe('');
    expect(document.documentElement.style.overflow).toBe('');
  });

  it('removes intro immediately after 3s if autoplay fails to start playback or on error', async () => {
    vi.useFakeTimers();
    const onExitStart = vi.fn();
    const onExitComplete = vi.fn();

    render(<LogoIntroSplash onExitStart={onExitStart} onExitComplete={onExitComplete} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2900);
    });
    expect(onExitComplete).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });
    expect(onExitStart).toHaveBeenCalledTimes(1);
    expect(onExitComplete).toHaveBeenCalledTimes(1);
    expect(hasSeenLogoIntro()).toBe(true);
  });

  it('enforces hard maximum timer of (effective duration + 1s) once playback starts', async () => {
    vi.useFakeTimers();
    const onExitStart = vi.fn();
    const onExitComplete = vi.fn();

    render(<LogoIntroSplash onExitStart={onExitStart} onExitComplete={onExitComplete} />);

    const video = screen.getByLabelText(
      'Citizen Complaint Platform logo animation'
    ) as HTMLVideoElement;
    Object.defineProperty(video, 'duration', { configurable: true, value: 8 });
    fireEvent.loadedMetadata(video);
    fireEvent.playing(video);

    // 8s / 2.0 playbackRate = 4s; + 1s = 5s hard max
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4800);
    });
    expect(onExitStart).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(onExitStart).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(380);
    });
    expect(onExitComplete).toHaveBeenCalledTimes(1);
  });

  it('skips intro immediately when prefers-reduced-motion is reduce', () => {
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    try {
      expect(hasSeenLogoIntro()).toBe(true);
    } finally {
      window.matchMedia = origMatchMedia;
    }
  });
});
