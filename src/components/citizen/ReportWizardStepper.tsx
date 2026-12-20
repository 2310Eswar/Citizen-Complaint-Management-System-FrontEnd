import React from 'react';
import { m, useReducedMotion } from 'motion/react';
import { MOTION_EASE_OUT, WIZARD_STEPPER_FILL_MS } from '@/tokens/motion';

export interface WizardStepItem {
  idx: number;
  label: string;
}

export interface ReportWizardStepperProps {
  steps: ReadonlyArray<WizardStepItem>;
  activeStep: number;
  onSelectStep: (idx: number) => void;
  ariaLabel?: string;
}

/**
 * Connected 4-step progress stepper using `--accent-solid` progress track and neutral pills.
 */
export const ReportWizardStepper: React.FC<ReportWizardStepperProps> = ({
  steps,
  activeStep,
  onSelectStep,
  ariaLabel = 'Report progress',
}) => {
  const reduceMotion = Boolean(useReducedMotion());
  const totalSteps = Math.max(steps.length, 1);
  const progressRatio = totalSteps > 1 ? Math.min(1, Math.max(0, activeStep / (totalSteps - 1))) : 1;
  const activeStepItem = steps.find((s) => s.idx === activeStep) ?? steps[0];

  return (
    <nav aria-label={ariaLabel}>
      {/* Compact mobile view (<640px) */}
      <div className="civic-card space-y-2.5 p-3.5 sm:hidden">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-ink">
            Step {activeStep + 1} of {totalSteps}:{' '}
            <span className="text-[var(--accent-solid)]">{activeStepItem?.label}</span>
          </span>
          <span className="font-stat text-sm font-bold text-ink-muted">
            {Math.round(((activeStep + 1) / totalSteps) * 100)}%
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
          {steps.map((st) => {
            const filled = st.idx <= activeStep;
            return (
              <span
                key={st.idx}
                className={`h-1.5 rounded-full transition-colors duration-300 ${
                  filled
                    ? 'bg-gradient-to-r from-[#4f8cff] via-[#22d3c5] to-[#8b5cf6]'
                    : 'bg-[var(--glass-bg-muted)]'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Desktop connected progress stepper */}
      <div className="relative hidden sm:block">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-10 right-10 top-1/2 h-[3px] -translate-y-1/2 overflow-hidden rounded-full bg-[var(--glass-border)]"
        >
          <div
            style={{
              width: `${progressRatio * 100}%`,
              transitionDuration: reduceMotion ? '0ms' : `${WIZARD_STEPPER_FILL_MS}ms`,
            }}
            className="h-full rounded-full bg-gradient-to-r from-[#4f8cff] via-[#22d3c5] to-[#8b5cf6] transition-[width] ease-[cubic-bezier(0.22,1,0.36,1)]"
          />
        </div>

        <ol className="relative z-10 grid grid-cols-4 gap-3">
          {steps.map((st) => {
            const active = activeStep === st.idx;
            const done = activeStep > st.idx;
            const upcoming = st.idx > activeStep;

            return (
              <li key={st.idx}>
                <button
                  type="button"
                  disabled={upcoming}
                  aria-current={active ? 'step' : undefined}
                  onClick={() => {
                    if (done) onSelectStep(st.idx);
                  }}
                  className={`relative flex min-h-[48px] w-full items-center gap-2.5 rounded-full border px-3.5 py-2 text-left text-xs font-semibold backdrop-blur-md transition-[border-color,background-color,box-shadow,color] duration-200 ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--glass-bg-elevated)] text-ink shadow-[var(--glass-shadow)]'
                      : done
                        ? 'cursor-pointer border-[var(--glass-border-strong)] bg-[var(--glass-bg-elevated)] text-ink hover:border-[var(--accent)]/60'
                        : 'cursor-not-allowed border-[var(--glass-border)] bg-[var(--glass-bg-muted)] text-ink-muted opacity-65'
                  }`}
                >
                  <span
                    className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-stat text-xs font-bold transition-colors duration-200 ${
                      active
                        ? 'border-transparent bg-gradient-to-r from-[#4f8cff] to-[#8b5cf6] text-white'
                        : done
                          ? 'border-success/40 bg-success-bg text-success'
                          : 'border-current'
                    }`}
                  >
                    {done ? (
                      <svg
                        viewBox="0 0 16 16"
                        className="h-3.5 w-3.5"
                        fill="none"
                        aria-hidden="true"
                      >
                        <m.path
                          d="M3.5 8.5L6.5 11.5L12.5 4.5"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={reduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.32, ease: MOTION_EASE_OUT }}
                        />
                      </svg>
                    ) : (
                      <span>{st.idx + 1}</span>
                    )}
                  </span>
                  <span className="truncate">{st.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
};
