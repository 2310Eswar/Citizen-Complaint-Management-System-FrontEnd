import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';

export type TileTone = 'coral' | 'mint' | 'sky' | 'lavender' | 'sun' | 'accent';

const TILE_CLASS_MAP: Record<TileTone, string> = {
  coral: 'civic-tile-coral',
  mint: 'civic-tile-mint',
  sky: 'civic-tile-sky',
  lavender: 'civic-tile-lavender',
  sun: 'civic-tile-sun',
  accent: 'civic-tile-accent',
};

export interface StatTileProps {
  label: string;
  value: number;
  caption?: string;
  icon: React.ReactNode;
  tone?: TileTone;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * Product-card style KPI / SLA stat tile featuring a top-right pastel gradient icon tile
 * with matching glow shadow and an animated Barlow Condensed tabular-nums counter.
 */
export const StatTile: React.FC<StatTileProps> = ({
  label,
  value,
  caption,
  icon,
  tone = 'coral',
  active = false,
  onClick,
  className = '',
}) => {
  const reduce = Boolean(useReducedMotion());
  const [display, setDisplay] = useState(reduce ? value : 0);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (reduce || mountedRef.current) {
      setDisplay(value);
      mountedRef.current = true;
      return undefined;
    }
    const start = performance.now();
    const duration = 500;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(value * eased));
      if (p < 1) {
        raf = requestAnimationFrame(step);
      } else {
        mountedRef.current = true;
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, reduce]);

  const isZero = value === 0 && !active;

  const content = (
    <div className="flex h-full items-start justify-between gap-3">
      <div className="min-w-0 space-y-1 text-left">
        <div className="text-xs font-medium text-ink-muted">{label}</div>
        <div
          className={`font-stat text-3xl font-bold leading-none tracking-tight ${
            isZero ? 'text-ink-muted/75' : 'text-ink'
          }`}
        >
          {display}
        </div>
        {caption && <div className="text-[11px] text-ink-muted">{caption}</div>}
      </div>

      <span
        aria-hidden="true"
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] ${TILE_CLASS_MAP[tone]} ${
          isZero ? 'opacity-55' : ''
        }`}
      >
        {icon}
      </span>
    </div>
  );

  const baseClass = `civic-card p-4 transition-[transform,border-color,box-shadow,opacity] duration-200 hover:-translate-y-1 hover:border-[var(--glass-border-strong)] hover:shadow-[var(--glass-shadow-hover)] motion-reduce:hover:translate-y-0 ${
    active ? 'border-[var(--accent)] ring-2 ring-[var(--accent-soft)]' : ''
  } ${isZero ? 'opacity-75' : ''} ${className}`;

  if (onClick) {
    return (
      <button
        type="button"
        aria-pressed={active}
        onClick={onClick}
        className={`${baseClass} w-full cursor-pointer text-left`}
      >
        {content}
      </button>
    );
  }

  return <div className={baseClass}>{content}</div>;
};
