import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { Activity, AlertTriangle, Clock, Layers, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { typedApi } from '@/api/typedApi';
import { useLiveQueue } from '@/hooks/useLiveQueries';
import { syncServerClock } from '@/hooks/useServerClock';
import { useAuth } from '@/context/AuthContext';
import { Skeleton } from '@/components/ui/Skeleton';

export interface OfficerSlaPanelProps {
  officerLevel: number;
  selectedEscalationLevel?: string;
  onSelectEscalationLevel?: (level: string) => void;
}

const SLA_STATE_META = [
  { key: 'ON_TRACK', dot: 'bg-success', bar: 'bg-success', tint: '' },
  {
    key: 'WARNING_75',
    dot: 'bg-amber-signal',
    bar: 'bg-amber-signal',
    tint: 'border-amber-signal/35 bg-amber-bg/40',
  },
  {
    key: 'URGENT_90',
    dot: 'bg-urgent',
    bar: 'bg-urgent',
    tint: 'border-urgent/40 bg-urgent-bg/45',
  },
  {
    key: 'BREACHED',
    dot: 'bg-crimson',
    bar: 'bg-crimson',
    tint: 'border-crimson/40 bg-crimson-bg/50',
  },
  { key: 'PAUSED', dot: 'bg-slate-400', bar: 'bg-slate-400', tint: '' },
] as const;

/** Smoothly counts integer values from 0 on first mount (500ms ease-out). */
const AnimatedCount: React.FC<{ value: number }> = ({ value }) => {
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

  return <span className="font-ticket font-bold tabular-nums text-ink">{display}</span>;
};

export const OfficerSlaPanel: React.FC<OfficerSlaPanelProps> = ({
  officerLevel,
  selectedEscalationLevel = '',
  onSelectEscalationLevel,
}) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [flashUpdate, setFlashUpdate] = useState(false);
  const prevTotalRef = useRef<number | null>(null);

  const { data, isLoading } = useLiveQueue(
    ['officer-sla-summary', user?.id ?? null, officerLevel],
    async () => {
      const res = await typedApi.getWithMeta('/api/officer/sla-summary');
      syncServerClock(res.serverDateHeader ?? res.data.serverTime ?? null);
      return res.data;
    },
    { enabled: officerLevel >= 1, intervalMs: 30_000 }
  );

  const byState = data?.bySlaState ?? {};
  const byLevel = data?.byEscalationLevel ?? {};
  const totalSlaCount = SLA_STATE_META.reduce((acc, m) => acc + (byState[m.key] ?? 0), 0);

  useEffect(() => {
    if (!data) return undefined;
    const sumKey =
      totalSlaCount + (data.breachedCount ?? 0) * 100 + (data.staleAwaitingInfoCount ?? 0) * 10;
    if (prevTotalRef.current !== null && prevTotalRef.current !== sumKey) {
      setFlashUpdate(true);
      const timer = window.setTimeout(() => setFlashUpdate(false), 1200);
      prevTotalRef.current = sumKey;
      return () => window.clearTimeout(timer);
    }
    prevTotalRef.current = sumKey;
    return undefined;
  }, [data, totalSlaCount]);

  if (officerLevel < 1) return null;

  const scopeTitle =
    officerLevel >= 3
      ? t('officer.slaScopeL3', 'System-wide SLA summary')
      : officerLevel === 2
        ? t('officer.slaScopeL2', 'Department SLA summary')
        : t('officer.slaScopeL1', 'Department & ward SLA summary');

  if (isLoading) {
    return (
      <div className="civic-card space-y-4 p-5" aria-busy="true">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-5 w-52" />
          <div className="flex gap-2">
            <Skeleton className="h-7 w-24 rounded-full" />
            <Skeleton className="h-7 w-32 rounded-full" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-28 w-full rounded-[18px]" />
          <Skeleton className="h-28 w-full rounded-[18px]" />
        </div>
      </div>
    );
  }

  if (!data) return null;

  const breachedCount = data.breachedCount ?? 0;
  const staleCount = data.staleAwaitingInfoCount ?? 0;

  return (
    <section
      aria-labelledby="officer-sla-summary-heading"
      className={`civic-card space-y-4 p-5 transition-colors duration-700 ${
        flashUpdate ? 'border-[var(--accent)]/60' : ''
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="officer-sla-summary-heading" className="text-base font-bold text-ink">
          {scopeTitle}
        </h2>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold tabular-nums ${
              breachedCount > 0
                ? 'border-crimson/45 bg-crimson-bg text-crimson'
                : 'border-border bg-surface-muted text-ink-muted opacity-70 dark:border-white/[0.08]'
            }`}
          >
            {breachedCount > 0 && (
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-crimson motion-safe:animate-pulse"
              />
            )}
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {t('officer.breachedStat', 'Breached')} <AnimatedCount value={breachedCount} />
            </span>
          </span>

          {(data.finalBreachCount ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-crimson/45 bg-crimson-bg px-3 py-1 font-semibold text-crimson tabular-nums">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {t('officer.finalBreachStat', 'Final breach')}{' '}
                <AnimatedCount value={data.finalBreachCount ?? 0} />
              </span>
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold tabular-nums ${
              staleCount > 0
                ? 'border-amber-signal/45 bg-amber-bg text-amber-text'
                : 'border-border bg-surface-muted text-ink-muted opacity-70 dark:border-white/[0.08]'
            }`}
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {t('officer.staleAwaitingStat', 'Stale awaiting info')}{' '}
              <AnimatedCount value={staleCount} />
            </span>
          </span>
        </div>
      </div>

      <div className="grid items-stretch gap-4 sm:grid-cols-2">
        {/* Left sub-card: By SLA state + proportional segmented bar + StatTiles */}
        <div className="civic-inner-tile flex flex-col justify-between gap-3 p-4">
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-ink-muted">
              <span className="civic-tile-mint inline-flex h-6 w-6 items-center justify-center rounded-lg">
                <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span>{t('officer.bySlaState', 'By SLA state')}</span>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {SLA_STATE_META.map((meta) => {
                const count = byState[meta.key] ?? 0;
                const isMutedZero = count === 0;
                const activeTint = !isMutedZero && meta.tint ? meta.tint : '';

                return (
                  <div
                    key={meta.key}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 transition-opacity ${
                      activeTint || 'border-[var(--border)] bg-[var(--shell)]'
                    } ${isMutedZero ? 'opacity-50' : ''}`}
                  >
                    <span className={`h-2 w-2 rounded-full ${meta.dot}`} aria-hidden="true" />
                    <span className="text-ink-muted">{t(`sla.state.${meta.key}`, meta.key)}</span>
                    <span className="font-stat text-sm font-bold tabular-nums text-ink">
                      <AnimatedCount value={count} />
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {totalSlaCount > 0 && (
            <div
              className="flex h-2 w-full overflow-hidden rounded-full bg-border/60 dark:bg-white/[0.08]"
              title={SLA_STATE_META.map(
                (m) => `${t(`sla.state.${m.key}`, m.key)}: ${byState[m.key] ?? 0}`
              ).join(' · ')}
            >
              {SLA_STATE_META.map((m) => {
                const count = byState[m.key] ?? 0;
                if (count <= 0) return null;
                const widthPct = (count / totalSlaCount) * 100;
                return (
                  <div
                    key={m.key}
                    style={{ width: `${widthPct}%` }}
                    className={`${m.bar} h-full transition-[width] duration-500 ease-out`}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Right sub-card: By escalation level (clickable filter buttons matching L0..L3) */}
        <div className="civic-inner-tile flex flex-col justify-between gap-3 p-4">
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-ink-muted">
              <span className="civic-tile-lavender inline-flex h-6 w-6 items-center justify-center rounded-lg">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span>{t('officer.byEscalation', 'By escalation level')}</span>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {[0, 1, 2, 3].map((lvl) => {
                const lvlStr = String(lvl);
                const count = byLevel[lvlStr] ?? byLevel[`L${lvl}`] ?? 0;
                const selected = selectedEscalationLevel === lvlStr;
                const isMutedZero = count === 0 && !selected;

                if (onSelectEscalationLevel) {
                  return (
                    <button
                      key={lvl}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onSelectEscalationLevel(selected ? '' : lvlStr)}
                      className={`inline-flex min-h-[34px] items-center gap-2 rounded-full border px-3.5 py-1 transition-[transform,border-color,background-color,opacity] duration-150 hover:-translate-y-px active:scale-[0.97] ${
                        selected
                          ? 'border-[var(--accent)]/60 bg-[var(--accent-soft)] ring-2 ring-[var(--accent-soft)]'
                          : 'border-[var(--border)] bg-[var(--shell)] hover:border-border-strong'
                      } ${isMutedZero ? 'opacity-50 hover:opacity-85' : ''}`}
                    >
                      <span className="font-ticket font-semibold text-ink-muted">L{lvl}</span>
                      <span className="font-stat text-sm font-bold tabular-nums text-ink">
                        <AnimatedCount value={count} />
                      </span>
                    </button>
                  );
                }

                return (
                  <div
                    key={lvl}
                    className={`inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1 dark:border-white/[0.08] ${
                      isMutedZero ? 'opacity-50' : ''
                    }`}
                  >
                    <span className="font-ticket font-semibold text-ink-muted">L{lvl}</span>
                    <AnimatedCount value={count} />
                  </div>
                );
              })}
            </div>
          </div>

          {onSelectEscalationLevel && (
            <p className="text-[11px] text-ink-muted">
              {t('officer.clickLevelToFilter', 'Select a level to filter the queue below.')}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
