import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';

export const INTRO_SEEN_STORAGE_KEY = 'civiccare_intro_seen';
const AUTOPLAY_BLOCKED_FALLBACK_MS = 3000;
const MAX_PLAYBACK_SAFETY_MS = 12000;
const FADE_OUT_DURATION_MS = 500;

export function hasSeenLogoIntro(): boolean {
  if (typeof window === 'undefined') return true;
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
  /** Called immediately when exiting so the parent can navigate to /login beneath the fade */
  onExitStart: () => void;
  /** Called after the 500ms CSS fade-out completes so the overlay unmounts */
  onExitComplete: () => void;
  /** Optional src override for tests */
  videoSrc?: string;
}

/**
 * Full-screen white splash intro playing /assets/logo-intro.mp4 once per browser session,
 * fading cleanly into /login on completion, Skip click, or 3s autoplay-blocked fallback.
 */
export const LogoIntroSplash: React.FC<LogoIntroSplashProps> = ({
  onExitStart,
  onExitComplete,
  videoSrc = '/assets/logo-intro.mp4',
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
    onExitStart();
    setFadingOut(true);
    fadeTimerRef.current = window.setTimeout(() => {
      onExitComplete();
    }, FADE_OUT_DURATION_MS);
  }, [onExitComplete, onExitStart]);

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
    };
  }, []);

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

    // Fallback timeout of 3 seconds if autoplay is blocked or fails to begin playback
    const blockedTimer = window.setTimeout(() => {
      if (!playingStartedRef.current) {
        beginExit();
      }
    }, AUTOPLAY_BLOCKED_FALLBACK_MS);

    // Absolute safety timeout in case video stalls mid-playback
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
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-[#FFFFFF] p-6 transition-opacity duration-500 ease-out ${
        fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <video
        ref={videoRef}
        src={videoSrc}
        autoPlay
        muted
        playsInline
        preload="auto"
        onPlaying={handlePlaying}
        onTimeUpdate={handlePlaying}
        onEnded={beginExit}
        onError={beginExit}
        className="h-auto w-full max-w-xs select-none object-contain md:max-w-md"
        aria-label="Citizen Complaint Platform logo animation"
      />

      <button
        type="button"
        onClick={beginExit}
        className="fixed bottom-6 right-6 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50/90 px-4 py-2 text-xs font-semibold text-slate-600 shadow-xs backdrop-blur transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <span>Skip</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};

export default LogoIntroSplash;
