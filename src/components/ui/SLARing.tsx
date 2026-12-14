import React, { useEffect, useId, useRef, useState } from 'react';
import { m, useReducedMotion } from 'motion/react';
import { PauseCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useServerClock } from '@/hooks/useServerClock';
import {
  MOTION_DURATIONS,
  MOTION_EASE_OUT,
  SLA_RING_SWEEP_DURATION_S,
} from '@/tokens/motion';
import {
  clampFraction,
  computeElapsedFraction,
  formatRemainingDuration,
} from '@/utils/slaMath';

export type SlaStateType = 'ON_TRACK' | 'WARNING_75' | 'URGENT_90' | 'BREACHED' | 'PAUSED';

export interface SLARingProps {
  slaState: SlaStateType;
  slaDueAt?: string | null;
  slaWindowSeconds?: number | null;
  slaPausedAt?: string | null;
  slaFraction?: number;
  size?: 'sm' | 'md' | 'lg';
  showTimer?: boolean;
  /** Optional level deadline caption (e.g. "L3 deadline") shown under countdown */
  deadlineSubLabel?: string;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 44, stroke: 4, text: 'text-[10px]' },
  md: { box: 64, stroke: 5, text: 'text-xs' },
  lg: { box: 84, stroke: 6, text: 'text-sm' },
} as const;

const STATE_STYLES: Record<SlaStateType, { stroke: string; text: string }> = {
  ON_TRACK: { stroke: 'var(--color-brand)', text: 'text-brand' },
  WARNING_75: { stroke: 'var(--color-amber)', text: 'text-amber-text' },
  URGENT_90: { stroke: 'var(--color-urgent)', text: 'text-urgent' },
  BREACHED: { stroke: 'var(--color-crimson)', text: 'text-crimson' },
  PAUSED: { stroke: 'var(--color-border-strong)', text: 'text-ink-muted' },
};

/**
 * Circular SLA progress ring.
 * Animates the radial stroke from 0 -> elapsed% over 800ms ease-out on initial mount
 * (synchronized with a counting percentage label), then ticks live and transitions
 * updates smoothly over 320ms. Respects `prefers-reduced-motion`.
 */
export const SLARing: React.FC<SLARingProps> = ({
  slaState,
  slaDueAt,
  slaWindowSeconds,
  slaPausedAt,
  slaFraction = 0,
  size = 'md',
  showTimer = true,
  deadlineSubLabel,
  className = '',
}) => {
  const { t } = useTranslation();
  const patternId = useId();
  const reduceMotion = Boolean(useReducedMotion());
  // Update server clock every second (shared single ticker in useServerClock)
  const nowMs = useServerClock(1000);

  const isPaused = slaState === 'PAUSED' || Boolean(slaPausedAt);
  const effectiveState: SlaStateType = isPaused ? 'PAUSED' : slaState;
  const fraction = isPaused
    ? clampFraction(
        slaFraction > 0
          ? slaFraction
          : computeElapsedFraction(slaDueAt, slaWindowSeconds, nowMs, slaPausedAt, slaFraction)
      )
    : computeElapsedFraction(slaDueAt, slaWindowSeconds, nowMs, null, slaFraction);

  const dims = SIZE_MAP[size];
  const radius = (dims.box - dims.stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - fraction);
  const styles = STATE_STYLES[effectiveState];
  const pct = Math.round(fraction * 100);
  const stateLabel = t(`sla.state.${effectiveState}`, effectiveState);

  const [displayPct, setDisplayPct] = useState(reduceMotion ? pct : 0);
  const initialSweepDoneRef = useRef(false);

  useEffect(() => {
    if (reduceMotion || isPaused) {
      setDisplayPct(pct);
      initialSweepDoneRef.current = true;
      return undefined;
    }

    if (initialSweepDoneRef.current) {
      setDisplayPct(pct);
      return undefined;
    }

    const start = performance.now();
    const durationMs = SLA_RING_SWEEP_DURATION_S * 1000;
    let rafId = 0;

    const frame = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      // Cubic ease-out matching [0.22, 1, 0.36, 1] curve feel
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayPct(Math.round(pct * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        initialSweepDoneRef.current = true;
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [pct, reduceMotion, isPaused]);

  const deadlineTitle = slaDueAt
    ? `${t('sla.deadlineLabel', 'SLA deadline')}: ${new Date(slaDueAt).toLocaleString()}`
    : undefined;

  return (
    <div
      className={`inline-flex items-center gap-3 ${className}`}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`${stateLabel}: ${pct}%`}
      title={deadlineTitle}
    >
      <div className="relative shrink-0" style={{ width: dims.box, height: dims.box }}>
        <svg
          width={dims.box}
          height={dims.box}
          viewBox={`0 0 ${dims.box} ${dims.box}`}
          className="-rotate-90"
        >
          {isPaused && (
            <defs>
              <pattern
                id={patternId}
                width="6"
                height="6"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="6"
                  stroke="var(--color-border-strong)"
                  strokeWidth="2"
                />
              </pattern>
            </defs>
          )}

          <circle
            cx={dims.box / 2}
            cy={dims.box / 2}
            r={radius}
            fill="none"
            stroke="var(--color-skeleton)"
            strokeWidth={dims.stroke}
          />

          {isPaused ? (
            <circle
              cx={dims.box / 2}
              cy={dims.box / 2}
              r={radius}
              fill="none"
              stroke={`url(#${patternId})`}
              strokeWidth={dims.stroke}
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
            />
          ) : fraction <= 0.002 ? (
            /* At 0%, avoid a rounded-linecap blob at 12 o'clock; show a crisp thin start cap on the full track */
            <line
              x1={dims.box / 2 + radius - dims.stroke * 0.45}
              y1={dims.box / 2}
              x2={dims.box / 2 + radius + dims.stroke * 0.45}
              y2={dims.box / 2}
              stroke={styles.stroke}
              strokeWidth={1.75}
              strokeLinecap="round"
            />
          ) : (
            <m.circle
              cx={dims.box / 2}
              cy={dims.box / 2}
              r={radius}
              fill="none"
              stroke={styles.stroke}
              strokeWidth={dims.stroke}
              strokeDasharray={circumference}
              initial={reduceMotion ? false : { strokeDashoffset: circumference }}
              animate={{ strokeDashoffset: dashOffset }}
              transition={{
                duration: initialSweepDoneRef.current
                  ? MOTION_DURATIONS.slow
                  : SLA_RING_SWEEP_DURATION_S,
                ease: MOTION_EASE_OUT,
              }}
              strokeLinecap="round"
            />
          )}
        </svg>

        <div className="absolute inset-0 flex items-center justify-center">
          {isPaused ? (
            <PauseCircle className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          ) : (
            <span className={`font-stat font-bold leading-none ${dims.text} ${styles.text}`}>
              {displayPct}%
            </span>
          )}
        </div>
      </div>

      {showTimer && (
        <div className="flex flex-col leading-tight">
          <span className={`text-xs font-semibold ${styles.text}`}>{stateLabel}</span>
          {!isPaused && (
            <span className="font-ticket text-xs text-ink-muted">
              {formatRemainingDuration(slaDueAt, nowMs)}
            </span>
          )}
          {deadlineSubLabel && !isPaused && (
            <span className="text-[11px] font-medium text-ink-muted/85">{deadlineSubLabel}</span>
          )}
        </div>
      )}
    </div>
  );
};
