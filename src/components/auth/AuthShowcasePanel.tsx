import React from 'react';
import { m, useReducedMotion } from 'motion/react';
import {
  CheckCircle2,
  Droplets,
  Lightbulb,
  MapPin,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '@/components/BrandLogo';
import { MOTION_EASE_OUT } from '@/tokens/motion';

export interface AuthShowcasePanelProps {
  mode: 'login' | 'signup';
  fullName?: string;
  contact?: string;
  step?: 'REGISTER' | 'VERIFY';
  verified?: boolean;
  subtitle?: string;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'CC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const CONFETTI_SHARDS = [
  { x: -95, y: -55, rot: -115, color: '#fde047' },
  { x: -64, y: -88, rot: 45, color: '#4ade80' },
  { x: 0, y: -96, rot: 140, color: '#f472b6' },
  { x: 68, y: -82, rot: -65, color: '#38bdf8' },
  { x: 96, y: -42, rot: 95, color: '#fde047' },
  { x: 88, y: 38, rot: -135, color: '#4ade80' },
  { x: -86, y: 42, rot: 120, color: '#fb923c' },
  { x: 40, y: 74, rot: 60, color: '#a78bfa' },
];

/**
 * Interactive animated hero showcase for Login & Sign-up split pages:
 * - Login mode: vibrant gradient showcase with drifting civic issue tiles, avatar stack, and live SLA stats.
 * - Sign-up mode: floating "Live preview" citizen pass card that builds character-by-character as the user types.
 */
export const AuthShowcasePanel: React.FC<AuthShowcasePanelProps> = ({
  mode,
  fullName = '',
  contact = '',
  step = 'REGISTER',
  verified = false,
  subtitle,
}) => {
  const { t } = useTranslation();
  const reduce = Boolean(useReducedMotion());

  const cleanName = fullName.trim();
  const cleanContact = contact.trim();
  const initials = getInitials(cleanName);
  const progressPct = verified ? 100 : step === 'VERIFY' ? 80 : cleanName || cleanContact ? 45 : 18;

  return (
    <section
      aria-label={t('nav.civicCare', 'CivicCare')}
      className="relative flex h-full min-h-[220px] flex-col justify-between overflow-hidden rounded-[26px] border border-white/25 p-5 text-white shadow-[0_24px_60px_rgba(31,38,135,0.28)] backdrop-blur-xl md:min-h-[540px] md:p-7"
      style={{
        background:
          mode === 'login'
            ? 'linear-gradient(142deg, rgba(79,140,255,0.88) 0%, rgba(139,92,246,0.88) 52%, rgba(34,211,197,0.82) 100%)'
            : 'linear-gradient(142deg, rgba(79,140,255,0.88) 0%, rgba(139,92,246,0.88) 55%, rgba(244,114,182,0.84) 105%)',
      }}
    >
      {/* Ambient radial light blobs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-white/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -right-16 h-72 w-72 rounded-full bg-amber-300/25 blur-3xl"
      />

      {/* Top Bar: Brand + Live Pill */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-md">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white p-0.5 shadow-xs">
            <BrandLogo className="h-full w-full" />
          </span>
          <span>CivicCare Portal</span>
        </span>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/15 px-3 py-1 text-[11px] font-semibold backdrop-blur-md">
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${
              verified ? 'bg-emerald-400' : 'animate-pulse bg-amber-300'
            }`}
          />
          <span>
            {mode === 'login'
              ? t('auth.showcaseSimplePill', 'Easy 3-step reporting')
              : verified
                ? t('auth.showcaseVerified', 'Account verified!')
                : t('auth.showcaseLivePreview', 'Live preview')}
          </span>
        </span>
      </div>

      {/* Center Stage */}
      {mode === 'login' ? (
        <div className="relative z-10 my-5 flex flex-1 flex-col justify-center gap-4 md:my-6">
          {/* Drifting simple project-overview cards */}
          <div className="relative mx-auto grid w-full max-w-[340px] grid-cols-2 gap-3">
            <m.div
              animate={reduce ? undefined : { y: [-4, 4, -4], rotate: [-1.5, 0.5, -1.5] }}
              transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
              className="rounded-2xl border border-white/25 bg-white/15 p-3 shadow-lg backdrop-blur-md"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-400/90 text-slate-900">
                  <Lightbulb className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold">1. Report Issue</p>
                  <p className="text-[10px] text-white/85">Photo & map pin</p>
                </div>
              </div>
            </m.div>

            <m.div
              animate={reduce ? undefined : { y: [4, -4, 4], rotate: [1.5, -0.5, 1.5] }}
              transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
              className="mt-3 rounded-2xl border border-white/25 bg-white/15 p-3 shadow-lg backdrop-blur-md"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-sky-300/90 text-slate-900">
                  <Droplets className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold">2. Track Live</p>
                  <p className="text-[10px] text-white/85">Sent to ward officer</p>
                </div>
              </div>
            </m.div>

            <m.div
              animate={reduce ? undefined : { y: [-3, 5, -3] }}
              transition={{ duration: 5.6, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
              className="col-span-2 rounded-2xl border border-white/30 bg-white/95 p-3.5 text-slate-900 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                    <Wrench className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-slate-900">
                      {t('auth.showcaseSimpleCardTitle', 'What this app does')}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                      <MapPin className="mr-0.5 inline h-3 w-3 text-indigo-600" aria-hidden="true" />
                      {t(
                        'auth.showcaseSimpleCardBody',
                        'Report potholes, broken streetlights, water leaks or garbage, and follow updates until fixed.'
                      )}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  Free
                </span>
              </div>
            </m.div>
          </div>
        </div>
      ) : (
        <div className="relative z-10 my-4 flex flex-1 items-center justify-center md:my-6">
          {/* Corner floating badges (hidden on extra-compact phones to stay clean) */}
          <m.div
            aria-hidden="true"
            animate={reduce ? undefined : { y: [-5, 5, -5], rotate: [-4, -1, -4] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -left-1 top-2 hidden rounded-2xl border border-white/25 bg-white/15 px-3 py-2 text-[11px] font-semibold backdrop-blur-md lg:flex lg:items-center lg:gap-1.5"
          >
            <MapPin className="h-3.5 w-3.5 text-amber-300" />
            <span>Pin Location on Map</span>
          </m.div>

          <m.div
            aria-hidden="true"
            animate={reduce ? undefined : { y: [5, -5, 5], rotate: [3, 1, 3] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
            className="pointer-events-none absolute -right-1 bottom-2 hidden rounded-2xl border border-white/25 bg-white/15 px-3 py-2 text-[11px] font-semibold backdrop-blur-md lg:flex lg:items-center lg:gap-1.5"
          >
            <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
            <span>Track Until Fixed</span>
          </m.div>

          {/* Celebratory confetti burst on verified */}
          {verified && !reduce && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
              {CONFETTI_SHARDS.map((c, idx) => (
                <m.span
                  key={idx}
                  initial={{ x: 0, y: 0, opacity: 1, scale: 0.5, rotate: 0 }}
                  animate={{ x: c.x, y: c.y, opacity: 0, scale: 1.15, rotate: c.rot }}
                  transition={{ duration: 0.95, ease: 'easeOut' }}
                  style={{ backgroundColor: c.color }}
                  className="absolute h-2.5 w-2.5 rounded-xs"
                />
              ))}
            </div>
          )}

          {/* Live Citizen Pass Preview Card */}
          <m.div
            layout={!reduce}
            initial={reduce ? false : { opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.3, ease: MOTION_EASE_OUT }}
            className="w-full max-w-[330px] rounded-[24px] border border-white/80 bg-white/95 p-5 text-slate-900 shadow-[0_24px_55px_rgba(15,23,42,0.28)] backdrop-blur-xl"
          >
            <div className="flex items-center gap-3.5">
              <m.div
                key={initials}
                initial={reduce ? false : { scale: 0.85 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-base font-extrabold text-white shadow-md ${
                  verified
                    ? 'bg-gradient-to-br from-emerald-500 to-teal-600'
                    : 'bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500'
                }`}
              >
                <span>{initials}</span>
                {verified && (
                  <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  </span>
                )}
              </m.div>

              <div className="min-w-0 flex-1">
                <m.p
                  key={cleanName ? 'named' : 'placeholder'}
                  initial={reduce ? false : { opacity: 0.7, y: 2 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.14 }}
                  className={`truncate text-base font-extrabold ${
                    cleanName ? 'text-slate-900' : 'text-slate-400'
                  }`}
                >
                  {cleanName || t('auth.previewNamePlaceholder', 'Your name')}
                </m.p>
                <p className="truncate font-mono text-xs text-slate-500">
                  {cleanContact || t('auth.previewContactPlaceholder', 'citizen@civiccare.in')}
                </p>
                <span
                  className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    verified
                      ? 'bg-emerald-100 text-emerald-700'
                      : step === 'VERIFY'
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {verified
                    ? t('auth.previewStatusVerified', '✓ Verified citizen')
                    : step === 'VERIFY'
                      ? t('auth.previewStatusVerifying', 'Entering 6-digit code…')
                      : t('auth.previewStatusDraft', 'New citizen account')}
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-2.5 text-center">
              <div>
                <p className="font-mono text-xs font-bold text-slate-900">Snap</p>
                <p className="text-[10px] text-slate-500">Add photo</p>
              </div>
              <div>
                <p className="font-mono text-xs font-bold text-slate-900">Pin</p>
                <p className="text-[10px] text-slate-500">Pick on map</p>
              </div>
              <div>
                <p className="font-mono text-xs font-bold text-emerald-600">
                  {verified ? 'Ready' : 'Track'}
                </p>
                <p className="text-[10px] text-slate-500">See fixes</p>
              </div>
            </div>

            <div className="mt-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                <span>
                  {verified
                    ? t('auth.previewReady', 'Account ready! Sign in to report issues.')
                    : t('auth.previewBuilding', 'Your preview updates as you type')}
                </span>
                <span className="font-mono font-bold text-indigo-600">{progressPct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <m.div
                  animate={{ width: `${progressPct}%` }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                  className={`h-full rounded-full ${
                    verified
                      ? 'bg-emerald-500'
                      : 'bg-gradient-to-r from-indigo-600 via-purple-500 to-pink-500'
                  }`}
                />
              </div>
            </div>
          </m.div>
        </div>
      )}

      {/* Bottom Copy & Simple How-It-Works Summary */}
      <div className="relative z-10 space-y-3">
        <div>
          <h2 className="font-display text-xl font-extrabold leading-tight tracking-tight md:text-2xl">
            {mode === 'login'
              ? t('auth.showcaseLoginTitle', 'Report local civic problems in minutes.')
              : t('auth.showcaseSignupTitle', 'Create your free citizen account.')}
          </h2>
          <p className="mt-1 hidden text-xs leading-relaxed text-white/90 md:block">
            {subtitle ||
              t(
                'auth.showcaseSimpleSubtitle',
                'Take a photo of a street, water, or garbage issue, pin it on the map, and track live progress until your local officer fixes it.'
              )}
          </p>
        </div>

        <div className="hidden items-center gap-5 border-t border-white/20 pt-3 text-xs md:flex">
          <div>
            <p className="font-mono text-sm font-extrabold">1. Snap &amp; Pin</p>
            <p className="text-[11px] text-white/85">Add photo &amp; map location</p>
          </div>
          <div>
            <p className="font-mono text-sm font-extrabold">2. Ward Team</p>
            <p className="text-[11px] text-white/85">Sent to your local officer</p>
          </div>
          <div>
            <p className="font-mono text-sm font-extrabold">3. Fixed</p>
            <p className="text-[11px] text-white/85">Follow live status updates</p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default AuthShowcasePanel;
