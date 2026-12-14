import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  tone?: 'lime' | 'amber' | 'accent';
}

export interface SegmentedControlProps<T extends string> {
  id?: string;
  ariaLabel: string;
  value: T;
  options: ReadonlyArray<SegmentedOption<T>>;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Accessible radiogroup segmented control (`role="radiogroup"`) on a `--surface-2` pill track
 * with a sliding white shadow pill and small vivid accent dot on the active item.
 */
export function SegmentedControl<T extends string>({
  id,
  ariaLabel,
  value,
  options,
  onChange,
  disabled = false,
  className = '',
}: SegmentedControlProps<T>) {
  const reduceMotion = Boolean(useReducedMotion());
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const activeOption = options[activeIdx];
  const isAmber = activeOption?.tone === 'amber';

  const measure = () => {
    const activeBtn = itemRefs.current[activeIdx];
    const container = containerRef.current;
    if (!activeBtn || !container) return;
    setIndicator({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      ready: true,
    });
  };

  useLayoutEffect(() => {
    measure();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIdx, options.length, value]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIdx]);

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (disabled) return;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % options.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + options.length) % options.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = options.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      onChange(options[nextIdx].value);
      itemRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div
      id={id}
      ref={containerRef}
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      className={`relative inline-flex min-h-[48px] w-full items-center rounded-full border border-border bg-[var(--surface-2)] p-1 dark:border-white/[0.1] ${
        disabled ? 'cursor-not-allowed opacity-60' : ''
      } ${className}`}
    >
      {/* Sliding white pill indicator (amber-tinted when in internal note mode) */}
      {indicator.ready && indicator.width > 0 && (
        <span
          aria-hidden="true"
          style={{
            width: `${indicator.width}px`,
            transform: `translateX(${indicator.left - 4}px)`,
            transition: reduceMotion
              ? 'none'
              : 'transform 350ms cubic-bezier(0.34, 1.56, 0.64, 1), width 350ms cubic-bezier(0.34, 1.56, 0.64, 1), background-color 200ms ease',
          }}
          className={`pointer-events-none absolute bottom-1 top-1 left-1 rounded-full shadow-card ${
            isAmber
              ? 'border border-amber-signal/45 bg-amber-bg'
              : 'border border-border/80 bg-[var(--shell)]'
          }`}
        />
      )}

      {options.map((opt, idx) => {
        const selected = opt.value === value;
        const optIsAmber = opt.tone === 'amber';
        return (
          <button
            key={opt.value}
            ref={(el) => {
              itemRefs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            disabled={disabled}
            onClick={() => !disabled && onChange(opt.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`relative z-10 flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 text-[14px] leading-none transition-colors duration-200 active:scale-[0.97] ${
              selected
                ? optIsAmber
                  ? 'font-semibold text-amber-text'
                  : 'font-semibold text-ink'
                : 'font-medium text-ink-muted hover:text-ink'
            }`}
          >
            {selected && (
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  optIsAmber ? 'bg-amber-signal' : 'bg-[var(--accent)]'
                }`}
              />
            )}
            {opt.icon && <span className="inline-flex shrink-0">{opt.icon}</span>}
            <span className="relative inline-flex flex-col items-center">
              <span>{opt.label}</span>
              <span aria-hidden="true" className="invisible h-0 overflow-hidden font-semibold">
                {opt.label}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
