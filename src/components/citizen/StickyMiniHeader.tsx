import React from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { MOTION_EASE_OUT } from '@/tokens/motion';
import type { ComplaintStatus } from '@/types';

export interface StickyMiniHeaderProps {
  visible: boolean;
  ticketNo?: string | null;
  status: ComplaintStatus;
  slaText?: string | null;
}

/**
 * Floating complaint summary bar anchored 8px below the measured top navbar (`--navbar-height`).
 * Sits in a dedicated z-20 fixed overlay (below z-30 navbar, above page cards) so it never shifts
 * or obscures the Activity timeline when hidden or revealed.
 */
export const StickyMiniHeader: React.FC<StickyMiniHeaderProps> = ({
  visible,
  ticketNo,
  status,
  slaText,
}) => {
  const reduce = Boolean(useReducedMotion());

  return (
    <div
      aria-hidden={!visible}
      style={{ top: 'calc(var(--navbar-height, 68px) + 8px)' }}
      className="pointer-events-none fixed inset-x-0 z-20 px-3.5 sm:px-6"
    >
      <div className="mx-auto max-w-4xl">
        <AnimatePresence>
          {visible && (
            <m.div
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: MOTION_EASE_OUT }}
              className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-border bg-[var(--shell)]/92 px-3.5 py-2 shadow-floating backdrop-blur-md dark:border-white/[0.12] sm:gap-3 sm:rounded-full sm:px-4"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                {ticketNo && (
                  <span className="font-ticket text-sm font-bold text-ink">{ticketNo}</span>
                )}
                <StatusBadge status={status} />
              </div>
              {slaText && (
                <span className="font-ticket text-xs font-medium text-ink-muted">{slaText}</span>
              )}
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
