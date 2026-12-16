import React from 'react';
import { m, useReducedMotion } from 'motion/react';
import { CheckCircle2, Droplets, Lightbulb, Trash2, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '@/components/BrandLogo';
import { HERO_DRIFT_TRANSITION, MOTION_EASE_OUT } from '@/tokens/motion';

export interface AuthSplitHeroProps {
  subtitle?: string;
}

/**
 * Branded hero panel for auth split screens:
 * - Responsive compact banner below 768px (`md:hidden`)
 * - Full-height split hero on desktop (`md+`) with gradient keyword highlight,
 *   a 2x2 grid of floating glassmorphic feature cards, a trust indicator strip,
 *   and layered translucent waves along the bottom edge.
 */
export const AuthSplitHero: React.FC<AuthSplitHeroProps> = ({ subtitle }) => {
  const { t } = useTranslation();
  const reduce = Boolean(useReducedMotion());

  const featureCards = [
    {
      key: 'streetlight',
      label: t('auth.heroFeatureStreetlight', 'Streetlight'),
      tileClass: 'civic-tile-sun',
      icon: Lightbulb,
      delay: 0,
      offsetClass: '',
    },
    {
      key: 'water',
      label: t('auth.heroFeatureWater', 'Water'),
      tileClass: 'civic-tile-sky',
      icon: Droplets,
      delay: 0.45,
      offsetClass: 'md:mt-3',
    },
    {
      key: 'repair',
      label: t('auth.heroFeatureRepair', 'Repair'),
      tileClass: 'civic-tile-coral',
      icon: Wrench,
      delay: 0.9,
      offsetClass: '',
    },
    {
      key: 'waste',
      label: t('auth.heroFeatureWaste', 'Waste'),
      tileClass: 'civic-tile-mint',
      icon: Trash2,
      delay: 1.35,
      offsetClass: 'md:mt-3',
    },
  ];

  const headlinePrefix = t('auth.heroTitlePrefix', 'Report civic issues in');
  const headlineHighlight = t('auth.heroTitleHighlight', 'minutes');
  const trustCopy = t('auth.heroTrustRow', 'SLA tracking • Live updates • Field inspections');

  return (
    <section
      aria-label={t('nav.civicCare', 'CivicCare')}
      className="civic-hero flex h-full flex-col justify-between p-5 md:p-8"
    >
      {/* Decorative soft gradient glow & bottom layered wave illustration */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full opacity-45 dark:opacity-20"
        style={{
          background: 'radial-gradient(circle, rgba(255,77,28,0.22) 0%, transparent 72%)',
        }}
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 600 220"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 w-full opacity-75 dark:opacity-15 md:h-44"
      >
        <defs>
          <linearGradient id="authWaveGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#ff4d1c" stopOpacity="0.16" />
          </linearGradient>
        </defs>
        <path
          d="M0 128 C 140 72, 270 185, 420 112 C 505 70, 560 95, 600 84 L600 220 L0 220 Z"
          fill="url(#authWaveGrad)"
        />
        <path
          d="M0 156 C 180 118, 320 205, 600 132 L600 220 L0 220 Z"
          fill="#ffffff"
          fillOpacity="0.45"
        />
      </svg>

      {/* Top Brand Copy */}
      <div className="relative z-10 space-y-3 md:space-y-4">
        <span className="civic-tagline inline-flex items-center gap-1.5">
          <BrandLogo className="h-4 w-4" />
          {t('app.title', 'CivicCare')}
        </span>

        <m.h2
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: MOTION_EASE_OUT }}
          className="font-display text-2xl font-extrabold leading-[1.12] tracking-[-0.025em] text-ink md:text-[38px] lg:text-[42px]"
        >
          {headlinePrefix}{' '}
          <span className="bg-gradient-to-r from-[#ff4d1c] via-[#f04416] to-[#d93a0b] bg-clip-text text-transparent dark:from-[#ff835e] dark:to-[#ff4d1c]">
            {headlineHighlight}
          </span>
        </m.h2>

        {subtitle && (
          <p className="hidden max-w-[44ch] text-[15px] leading-relaxed text-ink-muted md:block">
            {subtitle}
          </p>
        )}
      </div>

      {/* Middle 2x2 Floating Feature Cards (compact horizontal pills <768px, 2x2 floating grid md+) */}
      <div className="relative z-10 my-4 md:my-6">
        <div className="flex flex-wrap gap-2 md:hidden">
          {featureCards.map(({ key, label, tileClass, icon: Icon }) => (
            <span
              key={key}
              className="inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/80 px-3 py-1.5 text-xs font-semibold text-ink shadow-xs backdrop-blur-sm dark:border-white/[0.1] dark:bg-[#1a2436]/80"
            >
              <span className={`${tileClass} flex h-5 w-5 items-center justify-center rounded-md`}>
                <Icon className="h-3 w-3" aria-hidden="true" />
              </span>
              <span>{label}</span>
            </span>
          ))}
        </div>

        <div className="hidden grid-cols-2 gap-3.5 md:grid">
          {featureCards.map(({ key, label, tileClass, icon: Icon, delay, offsetClass }) => (
            <m.div
              key={key}
              animate={reduce ? undefined : { y: [-3.5, 3.5] }}
              transition={{ ...HERO_DRIFT_TRANSITION, delay }}
              className={`flex items-center gap-3 rounded-[20px] border border-white/75 bg-white/80 p-3.5 shadow-card backdrop-blur-md dark:border-white/[0.1] dark:bg-[#1a2436]/80 ${offsetClass}`}
            >
              <span
                className={`${tileClass} flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px]`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold leading-snug text-ink">{label}</span>
            </m.div>
          ))}
        </div>
      </div>

      {/* Bottom Trust Row */}
      <div className="relative z-10 flex items-center gap-2 rounded-full border border-white/70 bg-white/70 px-3.5 py-2 text-xs font-medium text-ink-muted shadow-xs backdrop-blur-md dark:border-white/[0.1] dark:bg-[#1a2436]/75">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
        <span className="leading-snug">{trustCopy}</span>
      </div>
    </section>
  );
};
