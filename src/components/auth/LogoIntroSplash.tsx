import React, { useCallback, useEffect, useRef, useState } from 'react';

export const INTRO_SEEN_STORAGE_KEY = 'civiccare_intro_seen';
const AUTOPLAY_BLOCKED_FALLBACK_MS = 3000;
const DEFAULT_MAX_PLAYBACK_MS = 6500;
const INTRO_PLAYBACK_RATE = 2.0;
const FADE_OUT_DURATION_MS = 350;

export function prefersReducedMotionIntro(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function hasSeenLogoIntro(): boolean {
  if (typeof window === 'undefined') return true;
  if (prefersReducedMotionIntro()) return true;
  try {
    return window.sessionStorage.getItem(INTRO_SEEN_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markLogoIntroSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(INTRO_SEEN_STORAGE_KEY, '1');
  } catch {
    // Ignore storage quota/privacy-mode errors
  }
}

export interface LogoIntroSplashProps {
  /** Called immediately when exiting starts */
  onExitStart?: () => void;
  /** Called after the 350ms CSS fade-out completes (or immediately on failsafe) to unmount */
  onExitComplete: () => void;
  /** Optional src override for tests */
  videoSrc?: string;
  /** Optional poster override for tests */
  posterSrc?: string;
}

/**
 * Full-screen intro overlay playing /assets/logo-intro.mp4 once per browser session,
 * with portrait radial-feathered zoom, scroll lock, 3s autoplay failsafe, and (duration + 1s) cap.
 */
export const LogoIntroSplash: React.FC<LogoIntroSplashProps> = ({
  onExitStart,
  onExitComplete,
  videoSrc = '/assets/logo-intro.mp4',
  posterSrc = '/assets/logo-intro-poster.jpg',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const exitedRef = useRef(false);
  const playingStartedRef = useRef(false);
  const fadeTimerRef = useRef<number | null>(null);
  const hardMaxTimerRef = useRef<number | null>(null);
  const [fadingOut, setFadingOut] = useState(false);

  const removeImmediately = useCallback(() => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    markLogoIntroSeen();
    onExitStart?.();
    onExitComplete();
  }, [onExitComplete, onExitStart]);

  const beginFadeExit = useCallback(() => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    markLogoIntroSeen();
    onExitStart?.();
    setFadingOut(true);
    fadeTimerRef.current = window.setTimeout(() => {
      onExitComplete();
    }, FADE_OUT_DURATION_MS);
  }, [onExitComplete, onExitStart]);

  // Skip immediately if user prefers reduced motion
  useEffect(() => {
    if (prefersReducedMotionIntro()) {
      removeImmediately();
    }
  }, [removeImmediately]);

  // Lock page scroll while intro is visible and restore afterwards
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
    };
  }, []);

  // Cleanup fade + hard-max timers on unmount
  useEffect(() => {
    return () => {
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
      if (hardMaxTimerRef.current !== null) {
        window.clearTimeout(hardMaxTimerRef.current);
      }
    };
  }, []);

  // Autoplay + 3s blocked/error failsafe + hard max duration cap
  useEffect(() => {
    const videoEl = videoRef.current;
    if (videoEl) {
      videoEl.muted = true;
      try {
        videoEl.defaultPlaybackRate = INTRO_PLAYBACK_RATE;
        videoEl.playbackRate = INTRO_PLAYBACK_RATE;
      } catch {
        // Ignore in stubbed environments
      }
      if (typeof videoEl.play === 'function') {
        try {
          const playPromise = videoEl.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              // Handled cleanly by the 3s fallback timeout if autoplay is blocked
            });
          }
        } catch {
          // Handled cleanly by the 3s fallback timeout
        }
      }
    }

    const blockedTimer = window.setTimeout(() => {
      if (!playingStartedRef.current) {
        removeImmediately();
      }
    }, AUTOPLAY_BLOCKED_FALLBACK_MS);

    hardMaxTimerRef.current = window.setTimeout(() => {
      beginFadeExit();
    }, DEFAULT_MAX_PLAYBACK_MS);

    return () => {
      window.clearTimeout(blockedTimer);
    };
  }, [beginFadeExit, removeImmediately]);

  const handleLoadedMetadata = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const v = e.currentTarget;
    try {
      v.playbackRate = INTRO_PLAYBACK_RATE;
    } catch {
      // Ignore in stubbed environments
    }
    if (Number.isFinite(v.duration) && v.duration > 0) {
      const effectiveMs = Math.ceil((v.duration / INTRO_PLAYBACK_RATE) * 1000) + 1000;
      if (hardMaxTimerRef.current !== null) {
        window.clearTimeout(hardMaxTimerRef.current);
      }
      hardMaxTimerRef.current = window.setTimeout(() => {
        beginFadeExit();
      }, effectiveMs);
    }
  };

  const handlePlaying = () => {
    playingStartedRef.current = true;
  };

  return (
    <div
      data-testid="logo-intro-splash"
      role="dialog"
      aria-modal="true"
      aria-label="CivicCare intro animation"
      style={{
        background:
          'radial-gradient(ellipse 88% 48% at 50% 50%, #f2f2f2 0%, #eaeaea 55%, #e3e3e3 100%)',
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
      className={`fixed inset-0 z-[9999] h-[100dvh] w-screen overflow-hidden transition-opacity duration-[350ms] ease-out ${
        fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <video
        ref={videoRef}
        poster={posterSrc}
        autoPlay
        muted
        playsInline
        preload="auto"
        onLoadedMetadata={handleLoadedMetadata}
        onPlaying={handlePlaying}
        onTimeUpdate={handlePlaying}
        onEnded={beginFadeExit}
        onError={removeImmediately}
        className="civic-intro-video select-none"
        aria-label="Citizen Complaint Platform logo animation"
      >
        <source src={videoSrc} type="video/mp4" />
      </video>
    </div>
  );
};

export default LogoIntroSplash;
