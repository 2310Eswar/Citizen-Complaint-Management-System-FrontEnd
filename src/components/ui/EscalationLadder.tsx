import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { AlertTriangle, Check, ChevronRight, ShieldAlert, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export interface EscalationLadderProps {
  currentLevel: number;
  finalBreached?: boolean;
  /** Highlights current chip crimson/amber when explicitly escalated or breached */
  escalated?: boolean;
  className?: string;
}

const STEPS = [
  {
    level: 0,
    key: 'L0',
    fallback: 'Field Officer',
    roleDesc: 'Field Officer: handles on-site inspection and initial resolution',
  },
  {
    level: 1,
    key: 'L1',
    fallback: 'Ward Head',
    roleDesc: 'Ward Head: oversees ward workflow and first-level escalations',
  },
  {
    level: 2,
    key: 'L2',
    fallback: 'Department Head',
    roleDesc: 'Department Head: handles escalations after ward SLA is missed',
  },
  {
    level: 3,
    key: 'L3',
    fallback: 'Commissioner',
    roleDesc: 'Commissioner: executive oversight after final SLA breach',
  },
] as const;

/**
 * Connected escalation path from L0 to L3.
 * Neutral track with mint-filled completed connectors, navy current chip with vivid accent dot,
 * and crimson/amber danger pill only when breached or escalated.
 */
export const EscalationLadder: React.FC<EscalationLadderProps> = ({
  currentLevel,
  finalBreached = false,
  escalated = false,
  className = '',
}) => {
  const { t } = useTranslation();
  const reduceMotion = Boolean(useReducedMotion());
  const clampedLevel = Math.max(0, Math.min(3, currentLevel));
  const fillPercent = (clampedLevel / (STEPS.length - 1)) * 100;

  const trackRef = useRef<HTMLOListElement | null>(null);
  const [overflow, setOverflow] = useState({ left: false, right: false });

  const updateEdges = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setOverflow({
      left: el.scrollLeft > 4,
      right: max - el.scrollLeft > 4,
    });
  }, []);

  useLayoutEffect(() => {
    updateEdges();
  }, [updateEdges, clampedLevel]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const obs = new ResizeObserver(updateEdges);
    obs.observe(el);
    return () => obs.disconnect();
  }, [updateEdges]);

  const maskImage =
    overflow.left && overflow.right
      ? 'linear-gradient(to right, transparent 0%, #000 20px, #000 calc(100% - 20px), transparent 100%)'
      : overflow.left
        ? 'linear-gradient(to right, transparent 0%, #000 20px, #000 100%)'
        : overflow.right
          ? 'linear-gradient(to right, #000 0%, #000 calc(100% - 20px), transparent 100%)'
          : undefined;

  const isBreachedTone = Boolean(finalBreached);
  const isEscalatedTone = Boolean(escalated && !finalBreached);

  return (
    <div className={`relative max-w-full overflow-hidden ${className}`}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-6 right-6 top-1/2 hidden h-[2px] -translate-y-1/2 overflow-hidden rounded-full bg-border sm:block dark:bg-white/[0.08]"
      >
        <div
          style={{
            width: `${fillPercent}%`,
            transitionDuration: reduceMotion ? '0ms' : '450ms',
          }}
          className="h-full rounded-full bg-[#4fbf8a] transition-[width] ease-[cubic-bezier(0.22,1,0.36,1)]"
        />
      </div>

      <ol
        ref={trackRef}
        onScroll={updateEdges}
        style={maskImage ? { WebkitMaskImage: maskImage, maskImage } : undefined}
        aria-label={t('sla.escalationLadderAria', 'Escalation level {{level}} of 3', {
          level: clampedLevel,
        })}
        className="admin-tabs-scroll relative z-10 flex items-center gap-2 overflow-x-auto snap-x snap-mandatory px-0.5 py-1.5 sm:justify-between"
      >
        {STEPS.map((step, idx) => {
          const isCurrent = step.level === clampedLevel;
          const isPassed = step.level < clampedLevel;
          const label = t(`sla.levels.${step.key}`, step.fallback);
          const roleDesc = t(`sla.levelDesc.${step.key}`, step.roleDesc);

          let chipStyle =
            'border-border bg-[var(--surface-2)] font-medium text-ink-muted opacity-75 dark:border-white/[0.08]';
          if (isCurrent) {
            if (isBreachedTone) {
              chipStyle =
                'border-crimson/65 bg-crimson-bg font-semibold text-crimson ring-2 ring-crimson/20';
            } else if (isEscalatedTone) {
              chipStyle =
                'border-amber-signal/65 bg-amber-bg font-semibold text-amber-text ring-2 ring-amber-signal/20';
            } else {
              chipStyle =
                'border-[#131a2e] bg-[#131a2e] font-semibold text-white shadow-card dark:border-white/20 dark:bg-[#1e293b]';
            }
          } else if (isPassed) {
            chipStyle =
              'border-success/40 bg-success-bg/70 font-medium text-ink dark:border-success/30';
          }

          return (
            <React.Fragment key={step.key}>
              <li className="shrink-0 snap-start">
                <div
                  tabIndex={0}
                  title={roleDesc}
                  aria-current={isCurrent ? 'step' : undefined}
                  aria-label={`${step.key} ${label}${
                    isCurrent && isBreachedTone
                      ? ' (Breached)'
                      : isCurrent && isEscalatedTone
                        ? ' (Escalated)'
                        : ''
                  } — ${roleDesc}`}
                  className={`relative inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-[border-color,background-color,box-shadow] duration-200 ${chipStyle}`}
                >
                  {isCurrent && isBreachedTone ? (
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : isCurrent && isEscalatedTone ? (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : isCurrent ? (
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]"
                    />
                  ) : isPassed ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                  ) : (
                    <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span className="font-ticket">{step.key}</span>
                  <span className="whitespace-nowrap">{label}</span>
                  {isCurrent && isBreachedTone && (
                    <span className="rounded-full bg-crimson/15 px-1.5 py-0.5 text-[10px] font-bold">
                      {t('sla.state.BREACHED', 'Breached')}
                    </span>
                  )}
                  {isCurrent && isEscalatedTone && (
                    <span className="rounded-full bg-amber-signal/15 px-1.5 py-0.5 text-[10px] font-bold">
                      {t('status.ESCALATED', 'Escalated')}
                    </span>
                  )}
                </div>
              </li>
              {idx < STEPS.length - 1 && (
                <li aria-hidden="true" className="shrink-0 text-ink-muted/60 sm:hidden">
                  <ChevronRight className="h-3.5 w-3.5" />
                </li>
              )}
            </React.Fragment>
          );
        })}
      </ol>
    </div>
  );
};
