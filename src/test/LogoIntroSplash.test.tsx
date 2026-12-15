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

  it('renders fullscreen 100dvh overlay, locks scroll, restores overflow, and fades on onEnded', async () => {
    vi.useFakeTimers();
    const onExitStart = vi.fn();
    const onExitComplete = vi.fn();

    const { unmount } = render(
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

    const video = screen.getByLabelText('Citizen Complaint Platform logo animation');
    expect(video).toHaveAttribute('src', '/assets/logo-intro.mp4');
    expect(video).toHaveAttribute('poster', '/assets/logo-intro-poster.jpg');
    expect(video).toHaveAttribute('playsinline');
    expect(video).toHaveAttribute('autoplay');
    expect(video).not.toHaveAttribute('controls');
    expect((video as HTMLVideoElement).muted).toBe(true);
    expect(video.className).toContain('w-full');
    expect(video.className).toContain('h-full');

    expect(screen.queryByRole('button', { name: /Skip/i })).not.toBeInTheDocument();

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

  it('uses 3-second fallback timeout when autoplay never starts playback', async () => {
    vi.useFakeTimers();
    const onExitStart = vi.fn();
    const onExitComplete = vi.fn();

    render(<LogoIntroSplash onExitStart={onExitStart} onExitComplete={onExitComplete} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2900);
    });
    expect(onExitStart).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });
    expect(onExitStart).toHaveBeenCalledTimes(1);
    expect(hasSeenLogoIntro()).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(380);
    });
    expect(onExitComplete).toHaveBeenCalledTimes(1);
  });

  it('continues past 3s once video playback starts and does not exit on Escape/Enter', async () => {
    vi.useFakeTimers();
    const onExitStart = vi.fn();
    const onExitComplete = vi.fn();

    render(<LogoIntroSplash onExitStart={onExitStart} onExitComplete={onExitComplete} />);

    const video = screen.getByLabelText('Citizen Complaint Platform logo animation');
    fireEvent.playing(video);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3500);
    });
    expect(onExitStart).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onExitStart).not.toHaveBeenCalled();

    fireEvent.ended(video);
    expect(onExitStart).toHaveBeenCalledTimes(1);
    expect(hasSeenLogoIntro()).toBe(true);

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
