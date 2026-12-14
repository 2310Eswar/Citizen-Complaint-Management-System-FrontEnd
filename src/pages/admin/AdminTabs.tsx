import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';

export interface AdminTabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
  testId?: string;
}

export interface AdminTabsProps<T extends string = string> {
  tabs: ReadonlyArray<AdminTabItem<T>>;
  activeTab: T;
  onChange: (id: T) => void;
  variant?: 'primary' | 'segmented';
  ariaLabel?: string;
  testIdPrefix?: string;
  idPrefix?: string;
  className?: string;
}

interface IndicatorGeometry {
  left: number;
  width: number;
  ready: boolean;
}

interface OverflowEdges {
  left: boolean;
  right: boolean;
}

/**
 * Reusable accessible tab bar with a measured sliding indicator,
 * pointer spotlight (--x / --y), edge scroll masks, and keyboard navigation.
 * Supports `variant="primary"` (lime active pill) and `variant="segmented"` (surface thumb).
 */
export function AdminTabs<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  variant = 'primary',
  ariaLabel = 'Admin sections',
  testIdPrefix = 'admin-tab',
  idPrefix = 'admin-panel',
  className = '',
}: AdminTabsProps<T>) {
  const reduceMotion = Boolean(useReducedMotion());
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scrollTrackRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [indicator, setIndicator] = useState<IndicatorGeometry>({
    left: 0,
    width: 0,
    ready: false,
  });
  const [overflow, setOverflow] = useState<OverflowEdges>({ left: false, right: false });
  const [spotlightVisible, setSpotlightVisible] = useState(false);

  const isPrimary = variant === 'primary';

  // Compute the sliding pill position and width directly from the active button's
  // layout coordinates inside the scrollable inner track (`offsetLeft` / `offsetWidth`).
  // Because the pill shares the `relative` scrollable track with the buttons,
  // `translate3d(left)` stays aligned even when scrolled horizontally.
  const measureActiveTab = useCallback(() => {
    const activeEl = tabRefs.current[activeTab];
    if (!activeEl) return;
    setIndicator({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
      ready: activeEl.offsetWidth > 0,
    });
  }, [activeTab]);

  const updateOverflowEdges = useCallback(() => {
    const track = scrollTrackRef.current;
    if (!track) return;
    const maxScroll = track.scrollWidth - track.clientWidth;
    setOverflow({
      left: track.scrollLeft > 4,
      right: maxScroll - track.scrollLeft > 4,
    });
  }, []);

  useLayoutEffect(() => {
    measureActiveTab();
    updateOverflowEdges();
  }, [measureActiveTab, updateOverflowEdges, tabs]);

  // Auto-scroll the selected tab smoothly into view on narrow viewports.
  useEffect(() => {
    const activeEl = tabRefs.current[activeTab];
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        inline: 'nearest',
        block: 'nearest',
      });
    }
  }, [activeTab, reduceMotion]);

  // Re-measure when labels or count badges resize (e.g. EN <-> TA toggle or viewport resize).
  useEffect(() => {
    const track = scrollTrackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => {
      measureActiveTab();
      updateOverflowEdges();
    });
    observer.observe(track);
    Object.values(tabRefs.current).forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [measureActiveTab, updateOverflowEdges, tabs]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el || reduceMotion) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--y', `${e.clientY - rect.top}px`);
    if (!spotlightVisible) setSpotlightVisible(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (tabs.length === 0) return;
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIndex = (index + 1) % tabs.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = tabs.length - 1;
    }
    if (nextIndex === null) return;

    e.preventDefault();
    const target = tabs[nextIndex];
    onChange(target.id);
    tabRefs.current[target.id]?.focus();
  };

  const maskImage =
    overflow.left && overflow.right
      ? 'linear-gradient(to right, transparent 0%, #000 24px, #000 calc(100% - 24px), transparent 100%)'
      : overflow.left
        ? 'linear-gradient(to right, transparent 0%, #000 24px, #000 100%)'
        : overflow.right
          ? 'linear-gradient(to right, #000 0%, #000 calc(100% - 24px), transparent 100%)'
          : undefined;

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setSpotlightVisible(false)}
      className={`group relative ${
        isPrimary
          ? 'rounded-full border border-border bg-[var(--surface-2)] p-1.5 shadow-xs dark:border-white/[0.08]'
          : 'inline-flex max-w-full rounded-full border border-border bg-[var(--surface-2)] p-1 dark:border-white/[0.08]'
      } ${className}`}
    >
      {/* Subtle cursor-following accent spotlight */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-full transition-opacity duration-200 ${
          spotlightVisible && !reduceMotion ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background: isPrimary
            ? 'radial-gradient(220px circle at var(--x, -999px) var(--y, -999px), rgba(255, 77, 28, 0.09), transparent 70%)'
            : 'radial-gradient(150px circle at var(--x, -999px) var(--y, -999px), rgba(255, 77, 28, 0.06), transparent 70%)',
        }}
      />

      <div
        ref={scrollTrackRef}
        role="tablist"
        aria-label={ariaLabel}
        onScroll={updateOverflowEdges}
        style={
          maskImage
            ? {
                WebkitMaskImage: maskImage,
                maskImage,
              }
            : undefined
        }
        className="admin-tabs-scroll relative flex items-center gap-1 overflow-x-auto snap-x snap-mandatory py-0.5"
      >
        {/* Single shared sliding white card pill animated via transform + width */}
        <span
          aria-hidden="true"
          style={{
            transform: `translate3d(${indicator.left}px, 0, 0)`,
            width: indicator.width > 0 ? `${indicator.width}px` : undefined,
          }}
          className={`pointer-events-none absolute left-0 top-0.5 bottom-0.5 rounded-full border border-border bg-[var(--shell)] shadow-card dark:border-white/[0.1] ${
            indicator.ready ? 'opacity-100' : 'opacity-0'
          } ${
            reduceMotion
              ? 'transition-opacity duration-150'
              : 'transition-[transform,width,opacity] duration-[400ms] ease-[cubic-bezier(0.34,1.56,0.64,1)]'
          }`}
        />

        {tabs.map((item, idx) => {
          const active = item.id === activeTab;
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[item.id] = el;
              }}
              type="button"
              role="tab"
              id={`${testIdPrefix}-${item.id}`}
              data-testid={item.testId ?? `${testIdPrefix}-${item.id}`}
              aria-selected={active}
              aria-controls={idPrefix ? `${idPrefix}-${item.id}` : undefined}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(item.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`relative z-10 inline-flex shrink-0 snap-start items-center justify-center gap-1.5 rounded-full px-4 text-xs transition-[transform,color,background-color] duration-150 ease-out active:scale-[0.96] motion-reduce:active:scale-100 ${
                isPrimary ? 'min-h-[42px]' : 'min-h-[38px]'
              } ${
                active
                  ? 'text-ink'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]"
                />
              )}
              {/* Invisible semibold clone reserves exact bold width so weight 500 -> 600 causes zero layout shift */}
              <span className="relative inline-flex items-center justify-center">
                <span className="invisible select-none whitespace-nowrap font-semibold" aria-hidden="true">
                  {item.label}
                </span>
                <span
                  className={`absolute inset-0 flex items-center justify-center whitespace-nowrap transition-colors duration-200 ${
                    active ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </span>
              {item.count !== undefined && (
                <span
                  aria-label={`${item.count}`}
                  className={`rounded-full px-2 py-0.5 font-stat text-xs font-bold transition-colors duration-200 ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-solid)]'
                      : 'bg-[var(--shell)] text-ink-muted dark:bg-white/[0.07]'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
