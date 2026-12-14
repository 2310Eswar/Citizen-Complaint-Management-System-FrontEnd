/**
 * Single motion tokens file for the CivicCare design system.
 * Rules: animate only `transform` and `opacity`; respect `prefers-reduced-motion`.
 */
export const MOTION_DURATIONS = {
  fast: 0.12,   // 120 ms — micro-feedback, button press, focus
  normal: 0.2,  // 200 ms — page cross-fade, card slide-in, select dropdown
  slow: 0.32,   // 320 ms — timeline draw, SLA ring sweep, dialog entrance
} as const;

export const MOTION_EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const MOTION_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 30,
};

/** Page transitions: fade/slide tuned to 200–320 ms (8px vertical slide). */
export const PAGE_TRANSITION = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_DURATIONS.normal, ease: MOTION_EASE_OUT },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: MOTION_DURATIONS.fast, ease: MOTION_EASE_OUT },
  },
} as const;

/** Card / list-item entrance: small fade-up. */
export const FADE_UP = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_DURATIONS.normal, ease: MOTION_EASE_OUT },
  },
} as const;

/** whileInView variant for landing "How it works" cards (use with once: true). */
export const FADE_UP_IN_VIEW = {
  initial: { opacity: 0, y: 14 },
  whileInView: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_DURATIONS.slow, ease: MOTION_EASE_OUT },
  },
  viewport: { once: true, amount: 0.3 },
} as const;

/**
 * Stagger helper for the first rows of lists/tables (mount only).
 * Pass `index` capped at STAGGER_MAX_ITEMS so later rows animate instantly.
 */
export const STAGGER_MAX_ITEMS = 12;

export const staggerDelay = (index: number): number =>
  Math.min(index, STAGGER_MAX_ITEMS) * 0.035;

/** Hover lift + press scale, transform-only. */
export const CARD_HOVER = {
  whileHover: { y: -2, transition: { duration: MOTION_DURATIONS.fast, ease: MOTION_EASE_OUT } },
  whileTap: { scale: 0.98 },
} as const;

/** Button press feedback (transform only). */
export const PRESS_SCALE = 0.97;

/** Gentle 6s hero tile drift loop keyframes helper */
export const HERO_DRIFT_TRANSITION = {
  duration: 6,
  repeat: Infinity,
  repeatType: 'reverse' as const,
  ease: 'easeInOut' as const,
};

/** Dialog entrance (Radix): scale + fade. */
export const DIALOG_TRANSITION = {
  initial: { opacity: 0, scale: 0.96 },
  animate: {
    opacity: 1,
    scale: 1,
    transition: { duration: MOTION_DURATIONS.slow, ease: MOTION_EASE_OUT },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    transition: { duration: MOTION_DURATIONS.fast, ease: MOTION_EASE_OUT },
  },
} as const;

/** Select dropdown: fade + 4px slide. */
export const DROPDOWN_TRANSITION = {
  initial: { opacity: 0, y: -4 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_DURATIONS.fast, ease: MOTION_EASE_OUT },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: MOTION_DURATIONS.fast, ease: MOTION_EASE_OUT },
  },
} as const;

/** Toast: slide + fade. */
export const TOAST_TRANSITION = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_DURATIONS.normal, ease: MOTION_EASE_OUT },
  },
  exit: {
    opacity: 0,
    y: 8,
    transition: { duration: MOTION_DURATIONS.fast, ease: MOTION_EASE_OUT },
  },
} as const;

/** Edge-glow breathing keyframes duration in seconds (see index.css). */
export const GLOW_BREATHE_DURATION_S = 10;

/** Single allowed color transition duration (ms) when flipping light/dark theme. */
export const THEME_SWITCH_DURATION_MS = 250;

/** Hero staggered reveal container + child item (headline -> subtitle -> CTAs -> track bar). */
export const HERO_STAGGER = {
  initial: {},
  animate: {
    transition: { staggerChildren: 0.06 },
  },
} as const;

export const HERO_ITEM = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_DURATIONS.normal, ease: MOTION_EASE_OUT },
  },
} as const;

/** StatusBadge pop when status updates. */
export const STATUS_BADGE_POP = {
  initial: { opacity: 0, scale: 0.9 },
  animate: {
    opacity: 1,
    scale: 1,
    transition: MOTION_SPRING,
  },
} as const;

/** Admin KPI count-up duration (ms). */
export const KPI_COUNT_UP_MS = 600;

/** Orchestrated /admin page-load entrance (header -> tab bar -> content, 60ms apart). */
export const ADMIN_SECTION_ENTER = (index: number, reduced = false) =>
  reduced
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1, transition: { duration: 0.14 } },
      }
    : {
        initial: { opacity: 0, y: 12 },
        animate: {
          opacity: 1,
          y: 0,
          transition: {
            duration: 0.28,
            ease: MOTION_EASE_OUT,
            delay: index * 0.06,
          },
        },
      };

/** Data table stagger cap & delay helper (30ms apart, max 10 rows). */
export const TABLE_STAGGER_MAX_ROWS = 10;
export const tableRowDelayMs = (index: number): number =>
  Math.min(index, TABLE_STAGGER_MAX_ROWS - 1) * 30;

/** Citizen complaint card stagger (40ms apart, max 8 cards). */
export const CITIZEN_STAGGER_MAX_CARDS = 8;
export const citizenCardDelay = (index: number): number =>
  Math.min(index, CITIZEN_STAGGER_MAX_CARDS - 1) * 0.04;

/** SLA ring initial radial sweep duration (800ms ease-out). */
export const SLA_RING_SWEEP_DURATION_S = 0.8;

/** Report wizard step slide transition (16px directional travel, 280ms ease-out). */
export const WIZARD_STEP_DURATION_S = 0.28;
export const WIZARD_STEPPER_FILL_MS = 500;
