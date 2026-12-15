import React, { useCallback, useEffect, useRef, useState } from 'react';

export const INTRO_SEEN_STORAGE_KEY = 'civiccare_intro_seen';
const AUTOPLAY_BLOCKED_FALLBACK_MS = 3000;
const MAX_PLAYBACK_SAFETY_MS = 12000;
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
  /** Called after the 350ms CSS fade-out completes so the overlay unmounts */
  onExitComplete: () => void;
  /** Optional src override for tests */
  videoSrc?: string;
  /** Optional poster override for tests */
  posterSrc?: string;
}

/**
 * Full-screen edge-to-edge intro overlay playing /assets/logo-intro.mp4 once per session,
 * with scroll lock and 350ms CSS fade-out on completion.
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
  const [fadingOut, setFadingOut] = useState(false);

  const beginExit = useCallback(() => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    markLogoIntroSeen();
    onExitStart?.();
    setFadingOut(true);
    fadeTimerRef.current = window.setTimeout(() => {
      onExitComplete();
    }, FADE_OUT_DURATION_MS);
  }, [onExitComplete, onExitStart]);

  // Skip immediately on mount if user prefers reduced motion
  useEffect(() => {
    if (prefersReducedMotionIntro()) {
      markLogoIntroSeen();
      onExitStart?.();
      onExitComplete();
      return undefined;
    }
    return undefined;
  }, [onExitComplete, onExitStart]);

  // Lock page scroll while the intro is visible and restore it afterwards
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

  // Cleanup fade timer on unmount
  useEffect(() => {
    return () => {
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
    };
  }, []);

  // Autoplay + 3s blocked/error failsafe
  useEffect(() => {
    const videoEl = videoRef.current;
    if (videoEl) {
      videoEl.muted = true;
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
        beginExit();
      }
    }, AUTOPLAY_BLOCKED_FALLBACK_MS);

    const safetyTimer = window.setTimeout(() => {
      beginExit();
    }, MAX_PLAYBACK_SAFETY_MS);

    return () => {
      window.clearTimeout(blockedTimer);
      window.clearTimeout(safetyTimer);
    };
  }, [beginExit]);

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
          'radial-gradient(ellipse 92% 64% at 50% 48%, #f1f2f2 0%, #e5e6e6 52%, #d6d7d7 100%)',
      }}
      className={`fixed inset-0 z-[9999] h-[100dvh] w-screen overflow-hidden transition-opacity duration-[350ms] ease-out ${
        fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <video
        ref={videoRef}
        src={videoSrc}
        poster={posterSrc}
        autoPlay
        muted
        playsInline
        preload="auto"
        onPlaying={handlePlaying}
        onTimeUpdate={handlePlaying}
        onEnded={beginExit}
        onError={beginExit}
        className="civic-intro-video h-full w-full select-none object-contain sm:object-cover"
        aria-label="Citizen Complaint Platform logo animation"
      />
    </div>
  );
};

export default LogoIntroSplash;
