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
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders centered responsive muted autoPlay playsInline video on white background and fades on onEnded', async () => {
    vi.useFakeTimers();
    const onExitStart = vi.fn();
    const onExitComplete = vi.fn();

    render(<LogoIntroSplash onExitStart={onExitStart} onExitComplete={onExitComplete} />);

    const splash = screen.getByTestId('logo-intro-splash');
    expect(splash.className).toContain('bg-[#FFFFFF]');
    expect(splash.className).toContain('opacity-100');

    const video = screen.getByLabelText('Citizen Complaint Platform logo animation');
    expect(video).toHaveAttribute('src', '/assets/logo-intro.mp4');
    expect(video).toHaveAttribute('playsinline');
    expect(video).toHaveAttribute('autoplay');
    expect((video as HTMLVideoElement).muted).toBe(true);
    expect(video.className).toContain('max-w-xs');
    expect(video.className).toContain('md:max-w-md');

    expect(hasSeenLogoIntro()).toBe(false);

    fireEvent.ended(video);

    expect(hasSeenLogoIntro()).toBe(true);
    expect(window.sessionStorage.getItem(INTRO_SEEN_STORAGE_KEY)).toBe('1');
    expect(onExitStart).toHaveBeenCalledTimes(1);
    expect(splash.className).toContain('opacity-0');
    expect(onExitComplete).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(520);
    });
    expect(onExitComplete).toHaveBeenCalledTimes(1);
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
      await vi.advanceTimersByTimeAsync(520);
    });
    expect(onExitComplete).toHaveBeenCalledTimes(1);
  });

  it('does not trigger 3s cutoff once video playback has started and supports Skip button', async () => {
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

    fireEvent.click(screen.getByRole('button', { name: /Skip/i }));
    expect(onExitStart).toHaveBeenCalledTimes(1);
    expect(hasSeenLogoIntro()).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(520);
    });
    expect(onExitComplete).toHaveBeenCalledTimes(1);
  });
});
