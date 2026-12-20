import React from 'react';
import { m, useReducedMotion } from 'motion/react';
import { Droplets, Lightbulb, Trash2, Wrench } from 'lucide-react';
import { MOTION_EASE_OUT } from '@/tokens/motion';

export interface HeroPanelProps {
  tagline?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  /** Optional compact floating cluster of pastel gradient civic icon tiles on the right */
  showCivicTiles?: boolean;
  children?: React.ReactNode;
  className?: string;
}

/**
 * Pale-aqua hero panel (`--hero-tint`) featuring soft white inline SVG swooshes,
 * configurable tagline (`--tagline-transform`), bold geometric display heading,
 * and an optional slow-drifting pastel gradient civic icon cluster.
 */
export const HeroPanel: React.FC<HeroPanelProps> = ({
  tagline,
  title,
  subtitle,
  badge,
  actions,
  showCivicTiles = false,
  children,
  className = '',
}) => {
  const reduce = Boolean(useReducedMotion());

  return (
    <section className={`civic-hero ${className}`}>
      {/* Soft inline SVG white brush-stroke swooshes */}
      <svg
        aria-hidden="true"
        viewBox="0 0 800 320"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-55 dark:opacity-10"
      >
        <path
          d="M-40 240 C 160 120, 380 300, 620 140 C 720 75, 790 110, 840 60"
          fill="none"
          stroke="#ffffff"
          strokeWidth="44"
          strokeLinecap="round"
        />
        <path
          d="M120 320 C 310 210, 520 290, 820 190"
          fill="none"
          stroke="#ffffff"
          strokeWidth="26"
          strokeLinecap="round"
        />
      </svg>

      <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
        <div className="min-w-0 max-w-2xl space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {tagline && <span className="civic-tagline">{tagline}</span>}
            {badge}
          </div>

          <m.div
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: MOTION_EASE_OUT }}
          >
            <h1 className="font-display text-[clamp(1.75rem,1.35rem+1.8vw,2.5rem)] font-extrabold leading-[1.15] tracking-[-0.02em] text-ink break-words">
              {title}
            </h1>
          </m.div>

          {subtitle && (
            <m.p
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.24, delay: reduce ? 0 : 0.08 }}
              className="max-w-[65ch] text-[clamp(0.95rem,0.9rem+0.25vw,1.0625rem)] leading-relaxed text-ink-muted"
            >
              {subtitle}
            </m.p>
          )}

          {actions && (
            <div className="flex flex-col items-stretch gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              {actions}
            </div>
          )}
        </div>

        {showCivicTiles && (
          <div
            aria-hidden="true"
            className="relative hidden shrink-0 grid-cols-2 gap-3.5 sm:grid lg:pr-2"
          >
            <m.div
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: MOTION_EASE_OUT }}
              className="civic-tile-sun flex h-14 w-14 items-center justify-center rounded-[14px]"
            >
              <Lightbulb className="h-6 w-6" />
            </m.div>
            <m.div
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: MOTION_EASE_OUT, delay: 0.05 }}
              className="civic-tile-sky mt-4 flex h-14 w-14 items-center justify-center rounded-[14px]"
            >
              <Droplets className="h-6 w-6" />
            </m.div>
            <m.div
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: MOTION_EASE_OUT, delay: 0.1 }}
              className="civic-tile-coral flex h-14 w-14 items-center justify-center rounded-[14px]"
            >
              <Wrench className="h-6 w-6" />
            </m.div>
            <m.div
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: MOTION_EASE_OUT, delay: 0.15 }}
              className="civic-tile-mint mt-4 flex h-14 w-14 items-center justify-center rounded-[14px]"
            >
              <Trash2 className="h-6 w-6" />
            </m.div>
          </div>
        )}
      </div>

      {children && <div className="relative z-10 mt-6">{children}</div>}
    </section>
  );
};
