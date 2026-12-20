import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { m, useReducedMotion } from 'motion/react';
import { CheckCircle2, Clock, FilePlus2, HelpCircle, MapPin, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { HeroPanel } from '@/components/ui/HeroPanel';
import { FADE_UP_IN_VIEW, MOTION_DURATIONS, MOTION_EASE_OUT } from '@/tokens/motion';

const TRACK_BAR_LABEL = 'public.trackComplaintLabel';

export const LandingPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [token, setToken] = useState('');
  const reduce = useReducedMotion();

  const handleTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = token.trim();
    if (cleaned) {
      navigate(`/track/${encodeURIComponent(cleaned)}`);
    }
  };

  const heroStagger = (idx: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: {
            opacity: 1,
            y: 0,
            transition: {
              duration: MOTION_DURATIONS.normal,
              ease: MOTION_EASE_OUT,
              delay: idx * 0.06,
            },
          },
        };

  const steps = [
    {
      tileClass: 'civic-tile-coral',
      icon: <MapPin className="h-5 w-5" aria-hidden="true" />,
      title: t('public.step1Title', '1. Pin & submit'),
      desc: t(
        'public.step1Desc',
        'Choose a category, confirm the map pin, and attach up to 3 photos.'
      ),
    },
    {
      tileClass: 'civic-tile-sky',
      icon: <Clock className="h-5 w-5" aria-hidden="true" />,
      title: t('public.step2Title', '2. Automatic SLA routing'),
      desc: t(
        'public.step2Desc',
        'Your report routes to the ward officer with live 75% and 90% escalation timers.'
      ),
    },
    {
      tileClass: 'civic-tile-mint',
      icon: <CheckCircle2 className="h-5 w-5" aria-hidden="true" />,
      title: t('public.step3Title', '3. Verified resolution'),
      desc: t(
        'public.step3Desc',
        'Officers must upload an AFTER photo before resolving; you can confirm closure or reopen.'
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-8 py-4 sm:space-y-10 sm:py-6">
      <HeroPanel
        tagline={t('public.heroTagline', 'Municipal Civic Resolution')}
        title={t('public.heroTitle', 'Report civic issues and track every SLA deadline.')}
        subtitle={t(
          'public.heroSubtitle',
          'Pin street lighting, road, water, or sanitation issues in your ward with transparent escalation timelines.'
        )}
        showCivicTiles
        actions={
          <>
            <Link to="/citizen/report" className="w-full sm:w-auto">
              <Button variant="primary" className="civic-btn-shine w-full sm:w-auto">
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                {t('citizen.reportIssueCta', 'Report an issue')}
              </Button>
            </Link>
            <Link to="/public/sla-report" className="w-full sm:w-auto">
              <Button variant="secondary" className="civic-btn-shine w-full sm:w-auto">
                {t('public.viewSlaReport', 'Public SLA report')}
              </Button>
            </Link>
            <Link to="/help" className="civic-text-link inline-flex min-h-[44px] items-center justify-center gap-1.5 px-2 text-sm sm:justify-start">
              <HelpCircle className="h-4 w-4 text-[var(--accent-solid)]" aria-hidden="true" />
              <span>{t('public.helpLink', 'Help & privacy')}</span>
            </Link>
          </>
        }
      >
        <m.div {...heroStagger(3)}>
          <form
            onSubmit={handleTrack}
            className="flex max-w-xl flex-col gap-3 rounded-[22px] border border-[var(--glass-border-strong)] bg-[var(--glass-bg-elevated)] p-4 shadow-[var(--glass-shadow)] backdrop-blur-md sm:flex-row sm:items-end sm:px-5"
          >
            <div className="min-w-0 flex-1">
              <Input
                id="landing-track-token"
                label={t(TRACK_BAR_LABEL, 'Track a complaint by token')}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="demo-track-1"
              />
            </div>
            <Button type="submit" variant="primary" className="civic-btn-shine w-full shrink-0 sm:w-auto">
              <Search className="h-4 w-4" aria-hidden="true" />
              {t('public.trackButton', 'Track')}
            </Button>
          </form>
        </m.div>
      </HeroPanel>

      <section aria-label={t('public.howItWorksTitle', 'How it works')} className="space-y-5">
        <h2 className="font-display text-[clamp(1.25rem,1.1rem+0.7vw,1.65rem)] font-bold tracking-tight text-ink">
          {t('public.howItWorksTitle', 'How it works')}
        </h2>
        <div className="grid gap-5 md:grid-cols-3">
          {steps.map((step, idx) => (
            <m.div
              key={step.title}
              initial={reduce ? false : FADE_UP_IN_VIEW.initial}
              whileInView={reduce ? undefined : FADE_UP_IN_VIEW.whileInView}
              viewport={FADE_UP_IN_VIEW.viewport}
              transition={{
                duration: MOTION_DURATIONS.normal,
                ease: MOTION_EASE_OUT,
                delay: reduce ? 0 : idx * 0.05,
              }}
              className="civic-card space-y-3 p-6 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-[var(--glass-border-strong)] hover:shadow-[var(--glass-shadow-hover)] motion-reduce:hover:translate-y-0"
            >
              <div
                className={`${step.tileClass} flex h-11 w-11 items-center justify-center rounded-[14px]`}
              >
                {step.icon}
              </div>
              <h3 className="font-display text-base font-bold text-ink">{step.title}</h3>
              <p className="text-sm leading-relaxed text-ink-muted">{step.desc}</p>
            </m.div>
          ))}
        </div>
      </section>
    </div>
  );
};
export default LandingPage;
