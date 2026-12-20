import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  Bot,
  Building2,
  ChevronDown,
  ShieldCheck,
  User,
  Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StatusBadge } from './StatusBadge';
import { Button } from './Button';
import { MOTION_DURATIONS, MOTION_EASE_OUT } from '@/tokens/motion';
import type { ComplaintStatus } from '@/types';

export interface TimelineItem {
  id: string;
  fromStatus?: ComplaintStatus | null;
  toStatus: ComplaintStatus;
  actorRoleLabel: string;
  remarks?: string | null;
  createdAt: string;
}

export interface TimelineProps {
  items: TimelineItem[];
  className?: string;
}

const COLLAPSE_THRESHOLD = 6;

const DOT_COLOR_BY_STATUS: Record<ComplaintStatus, string> = {
  SUBMITTED: 'border-[rgb(var(--rgb-info))] bg-[rgb(var(--rgb-info))]',
  WARD_ASSIGNED: 'border-indigo-signal bg-indigo-signal',
  ASSIGNED: 'border-indigo-signal bg-indigo-signal',
  IN_PROGRESS: 'border-amber-signal bg-amber-signal',
  AWAITING_WARD_REVIEW: 'border-amber-signal bg-amber-signal',
  AWAITING_REVIEW: 'border-amber-signal bg-amber-signal',
  AWAITING_INFO: 'border-amber-signal bg-amber-signal',
  ESCALATED: 'border-crimson bg-crimson',
  RESOLVED: 'border-success bg-success',
  CLOSED: 'border-border-strong bg-border-strong',
  REOPENED: 'border-urgent bg-urgent',
  REJECTED: 'border-crimson bg-crimson',
};

function formatShortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRelativeTime(iso: string, nowMs: number): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffSec = Math.round((nowMs - ts) / 1000);
  if (diffSec < 60) return 'just now';
  if (diffSec < 120) return '1 min ago';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? '' : 's'} ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
  return new Date(ts).toLocaleDateString();
}

function toSentenceCaseRole(raw: string): string {
  const cleaned = raw.replace(/_/g, ' ').trim();
  if (!cleaned) return cleaned;
  if (cleaned === cleaned.toUpperCase()) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
  }
  return cleaned;
}

function getDayKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function formatDayLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  const yestKey = `${yest.getFullYear()}-${yest.getMonth()}-${yest.getDate()}`;
  const key = getDayKey(iso);
  if (key === todayKey) return 'Today';
  if (key === yestKey) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

function resolveActorMeta(actorRoleLabel: string, toStatus: ComplaintStatus, remarks?: string | null) {
  const lower = actorRoleLabel.toLowerCase();
  const textLower = (remarks ?? '').toLowerCase();
  const isEscalation =
    toStatus === 'ESCALATED' ||
    textLower.includes('sla') ||
    textLower.includes('escalat');

  if (lower.includes('system') || lower.includes('scheduler')) {
    return { Icon: isEscalation ? AlertTriangle : Bot, isEscalation, isRed: toStatus === 'ESCALATED' };
  }
  if (lower.includes('citizen')) {
    return { Icon: User, isEscalation, isRed: toStatus === 'ESCALATED' };
  }
  if (lower.includes('ward')) {
    return { Icon: ShieldCheck, isEscalation, isRed: toStatus === 'ESCALATED' };
  }
  if (lower.includes('head') || lower.includes('commissioner')) {
    return { Icon: Building2, isEscalation, isRed: toStatus === 'ESCALATED' };
  }
  return { Icon: Wrench, isEscalation, isRed: toStatus === 'ESCALATED' };
}

/** Optional display-only visual extraction for "Level X to Level Y" text. */
function parseOptionalLevelJump(remarks?: string | null): { from: string; to: string; skipped?: string } | null {
  if (!remarks) return null;
  const match = remarks.match(/level\s*(\d)\s*to\s*level\s*(\d)/i);
  if (!match) return null;
  const skippedMatch = remarks.match(/skipped[^)]*level\s*([\d,\s]+)/i);
  const skippedNums = skippedMatch
    ? skippedMatch[1]
        .split(',')
        .map((n) => n.trim())
        .filter(Boolean)
        .map((n) => `L${n}`)
        .join(', ')
    : undefined;
  return { from: `L${match[1]}`, to: `L${match[2]}`, skipped: skippedNums };
}

/**
 * Activity timeline: lime-to-border vertical gradient track, sentence-case day pills with hairlines,
 * single primary relative time (with exact time in tooltip on hover/focus), optional Newest/Oldest sort,
 * escalation visual treatment, and >6 entry collapse.
 */
export const Timeline: React.FC<TimelineProps> = ({ items, className = '' }) => {
  const { t } = useTranslation();
  const reduceMotion = Boolean(useReducedMotion());
  const [expanded, setExpanded] = useState(false);
  const [sortOrder, setSortOrder] = useState<'default' | 'newest'>('default');
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Tick every 60s so "just now" transitions cleanly to "1 min ago" and updates live
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Track seen IDs so newly arrived events slide from top and fade a 1.5s lime highlight
  const seenIdsRef = useRef<Set<string> | null>(null);
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (seenIdsRef.current === null) {
      seenIdsRef.current = new Set(items.map((it) => it.id));
      return undefined;
    }
    const newlyArrived = items.filter((it) => !seenIdsRef.current?.has(it.id)).map((it) => it.id);
    items.forEach((it) => seenIdsRef.current?.add(it.id));
    if (newlyArrived.length === 0) return undefined;

    setFreshIds(new Set(newlyArrived));
    const timer = window.setTimeout(() => setFreshIds(new Set()), 1500);
    return () => window.clearTimeout(timer);
  }, [items]);

  const orderedItems = useMemo(
    () => (sortOrder === 'newest' ? [...items].reverse() : items),
    [items, sortOrder]
  );

  const latestId = useMemo(() => {
    if (items.length === 0) return null;
    let best = items[0];
    let bestTs = Date.parse(best.createdAt) || 0;
    for (const item of items) {
      const ts = Date.parse(item.createdAt) || 0;
      if (ts >= bestTs) {
        best = item;
        bestTs = ts;
      }
    }
    return best.id;
  }, [items]);

  if (items.length === 0) {
    return null;
  }

  const canCollapse = orderedItems.length > COLLAPSE_THRESHOLD;
  const primaryItems = canCollapse ? orderedItems.slice(0, COLLAPSE_THRESHOLD) : orderedItems;
  const extraItems = canCollapse ? orderedItems.slice(COLLAPSE_THRESHOLD) : [];

  let prevDayKey = '';

  const renderEntry = (item: TimelineItem, staggerIdx: number) => {
    const dayKey = getDayKey(item.createdAt);
    const showDayHeader = Boolean(dayKey && dayKey !== prevDayKey);
    if (dayKey) prevDayKey = dayKey;

    const isLatest = item.id === latestId;
    const isFresh = freshIds.has(item.id);
    const dotColor = DOT_COLOR_BY_STATUS[item.toStatus] ?? DOT_COLOR_BY_STATUS.SUBMITTED;
    const { Icon: ActorIcon, isEscalation, isRed } = resolveActorMeta(
      item.actorRoleLabel,
      item.toStatus,
      item.remarks
    );
    const levelJump = isEscalation ? parseOptionalLevelJump(item.remarks) : null;
    const exactTooltip = formatShortTime(item.createdAt);

    return (
      <React.Fragment key={item.id}>
        {showDayHeader && (
          <li aria-hidden="true" className="relative -ml-6 flex items-center gap-3 pb-0.5 pl-6">
            <div className="h-px flex-1 bg-border dark:bg-white/[0.08]" />
            <span className="inline-block rounded-full border border-border bg-surface-muted px-3 py-0.5 text-[11px] font-medium text-ink-muted dark:border-white/[0.08]">
              {formatDayLabel(item.createdAt)}
            </span>
            <div className="h-px flex-1 bg-border dark:bg-white/[0.08]" />
          </li>
        )}

        <m.li
          initial={
            reduceMotion
              ? false
              : isFresh
                ? { opacity: 0, y: -10 }
                : { opacity: 0, y: 10 }
          }
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{
            duration: MOTION_DURATIONS.normal,
            ease: MOTION_EASE_OUT,
            delay: reduceMotion ? 0 : staggerIdx < 6 ? staggerIdx * 0.05 : 0,
          }}
          className="relative"
        >
          {/* Animated glass timeline node */}
          <m.span
            aria-hidden="true"
            initial={reduceMotion ? false : { scale: 0.65, opacity: 0 }}
            whileInView={{ scale: 1, opacity: 1 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.24, ease: MOTION_EASE_OUT }}
            className={`absolute -left-6 top-3 flex h-4 w-4 items-center justify-center rounded-full border-2 bg-[var(--glass-bg-elevated)] backdrop-blur-md shadow-xs ${
              isLatest ? 'border-[var(--accent)]' : 'border-[var(--glass-border-strong)]'
            }`}
          >
            {isLatest && !reduceMotion && (
              <span className="absolute -inset-1 rounded-full border border-[var(--accent)]/60 animate-ping motion-reduce:hidden" />
            )}
            <span
              className={`h-2 w-2 rounded-full ${
                isLatest ? 'border-[var(--accent)] bg-[var(--accent)]' : dotColor
              }`}
            />
          </m.span>

          <div
            className={`space-y-2 rounded-[18px] border p-3.5 shadow-[var(--glass-shadow)] backdrop-blur-md transition-[border-color,background-color] duration-[1500ms] ${
              isFresh
                ? 'border-[var(--accent)]/60 bg-[var(--accent-soft)]'
                : isRed
                  ? 'border-crimson/35 bg-crimson-bg/45'
                  : isEscalation
                    ? 'border-amber-signal/35 bg-amber-bg/50'
                    : 'border-[var(--glass-border)] bg-[var(--glass-bg-elevated)]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={item.toStatus} />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-ink-muted dark:border-white/[0.08]">
                  <ActorIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{toSentenceCaseRole(item.actorRoleLabel)}</span>
                </span>
                {levelJump && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-0.5 font-ticket text-[11px] font-semibold text-ink dark:border-white/[0.1]">
                    <span>{levelJump.from}</span>
                    <ArrowRight className="h-3 w-3 text-ink-muted" aria-hidden="true" />
                    <span>{levelJump.to}</span>
                    {levelJump.skipped && (
                      <span className="font-sans text-[10px] font-normal text-ink-muted">
                        ({t('sla.skippedLabel', 'Skipped {{levels}}', { levels: levelJump.skipped })})
                      </span>
                    )}
                  </span>
                )}
              </div>

              <time
                dateTime={item.createdAt}
                title={exactTooltip}
                tabIndex={0}
                className="cursor-help rounded px-1 text-xs font-medium text-ink-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
              >
                {formatRelativeTime(item.createdAt, nowMs)}
              </time>
            </div>

            {item.remarks && (
              <p className="max-w-[70ch] break-words text-sm leading-relaxed text-ink [overflow-wrap:anywhere]">
                {item.remarks}
              </p>
            )}
          </div>
        </m.li>
      </React.Fragment>
    );
  };

  return (
    <div className={className}>
      {orderedItems.length > 1 && (
        <div className="mb-3 flex justify-end">
          <button
            type="button"
            onClick={() => setSortOrder((s) => (s === 'default' ? 'newest' : 'default'))}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-medium text-ink-muted transition-colors hover:border-border-strong hover:text-ink dark:border-white/[0.1]"
          >
            <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {sortOrder === 'newest'
                ? t('detail.sortNewestFirst', 'Newest first')
                : t('detail.sortOldestFirst', 'Oldest first')}
            </span>
          </button>
        </div>
      )}

      <div className="relative pl-6">
        {/* Glass gradient vertical track */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-[7px] top-2 w-[2px] rounded-full bg-gradient-to-b from-[#4f8cff]/65 via-[#22d3c5]/40 to-transparent"
        />

        <ol className="space-y-4">
          {primaryItems.map((item, idx) => renderEntry(item, idx))}

          <AnimatePresence initial={false}>
            {canCollapse && expanded && (
              <m.li
                key="earlier-activities"
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                transition={{ duration: 0.24, ease: MOTION_EASE_OUT }}
                className="overflow-hidden"
              >
                <ol className="space-y-4 pt-1">
                  {extraItems.map((item, idx) => renderEntry(item, idx))}
                </ol>
              </m.li>
            )}
          </AnimatePresence>
        </ol>
      </div>

      {canCollapse && (
        <div className="mt-4 pl-6">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setExpanded((e) => !e)}
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${
                expanded ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
            {expanded
              ? t('detail.hideEarlierActivity', 'Show fewer events')
              : t('detail.showEarlierActivity', 'Show earlier activity ({{count}} more)', {
                  count: extraItems.length,
                })}
          </Button>
        </div>
      )}
    </div>
  );
};
