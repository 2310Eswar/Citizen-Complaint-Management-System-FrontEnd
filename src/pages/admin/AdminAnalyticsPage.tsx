import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useReducedMotion } from 'motion/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '@/api/client';
import { isMockGroupEnabled } from '@/api/mockConfig';
import { Button } from '@/components/ui/Button';
import { MockBadge } from '@/components/ui/MockBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  CHART_AXIS_TICK,
  CHART_GRID_STROKE,
  CHART_SERIES,
  CHART_TOOLTIP_CONTENT_STYLE,
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
} from '@/tokens/charts';
import { KPI_COUNT_UP_MS } from '@/tokens/motion';
import type { MockAnalyticsSummary, MockHotspotPoint } from '@/mocks/mockStore';

const AnalyticsHeatmap = lazy(() => import('@/components/map/AnalyticsHeatmap'));

const CountUpNumber: React.FC<{ target: number; decimals?: number; suffix?: string }> = ({
  target,
  decimals = 0,
  suffix = '',
}) => {
  const [val, setVal] = useState(0);
  const doneRef = useRef(false);

  useEffect(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setVal(target);
      return;
    }
    const start = performance.now();
    const duration = KPI_COUNT_UP_MS;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setVal(target * p);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [target]);

  return (
    <span className="font-stat text-4xl font-bold leading-none text-ink">
      {val.toFixed(decimals)}
      {suffix}
    </span>
  );
};

export const AdminAnalyticsPage: React.FC = () => {
  const { t } = useTranslation();
  const reduceMotion = Boolean(useReducedMotion());
  const enabled = isMockGroupEnabled('analytics');

  const { data: summary, isLoading } = useQuery({
    queryKey: ['admin-analytics-summary'],
    enabled,
    queryFn: async () => {
      const res = await api.get<MockAnalyticsSummary>('/admin/analytics/summary');
      return res.data;
    },
  });

  const { data: hotspots } = useQuery({
    queryKey: ['admin-analytics-hotspots'],
    enabled,
    queryFn: async () => {
      const res = await api.get<MockHotspotPoint[]>('/admin/analytics/hotspots');
      return res.data;
    },
  });

  const handleExportCsv = async () => {
    const res = await api.get<Blob>('/admin/analytics/export.csv', {
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'analytics-summary.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!enabled) {
    return (
      <div className="civic-card p-6 text-sm text-ink-muted">
        {t('admin.analyticsDisabled', 'Analytics mock group is disabled in VITE_MOCK_GROUPS.')}
      </div>
    );
  }

  if (isLoading || !summary) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-bold text-ink">
            {t('admin.analyticsTitle', 'SLA & Hotspot Analytics')}
          </h2>
          <MockBadge group="analytics" />
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={() => void handleExportCsv()}>
          <Download className="h-4 w-4" aria-hidden="true" />
          {t('admin.exportCsv', 'Export CSV')}
        </Button>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="civic-card p-5">
          <div className="text-xs font-medium text-ink-muted">
            {t('admin.slaCompliance', 'SLA compliance')}
          </div>
          <div className="mt-1">
            <CountUpNumber target={summary.slaCompliancePercent} decimals={1} suffix="%" />
          </div>
        </div>
        <div className="civic-card p-5">
          <div className="text-xs font-medium text-ink-muted">
            {t('admin.avgResolution', 'Avg resolution time')}
          </div>
          <div className="mt-1">
            <CountUpNumber target={summary.avgResolutionHours} decimals={1} suffix=" h" />
          </div>
        </div>
        <div className="civic-card p-5">
          <div className="text-xs font-medium text-ink-muted">
            {t('admin.totalResolved', 'Resolved complaints')}
          </div>
          <div className="mt-1">
            <CountUpNumber target={summary.totalResolved} decimals={0} />
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="civic-card p-5">
          <h3 className="mb-3 text-sm font-semibold text-ink">
            {t('admin.deptRanking', 'Department SLA compliance (%)')}
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.departmentRanking}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} />
                <XAxis dataKey="department" tick={CHART_AXIS_TICK} />
                <YAxis domain={[0, 100]} tick={CHART_AXIS_TICK} />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                  labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                  itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                  cursor={{ fill: 'rgba(255, 77, 28, 0.08)' }}
                />
                <Bar
                  dataKey="compliancePercent"
                  name="Compliance %"
                  fill={CHART_SERIES.brand}
                  radius={[8, 8, 0, 0]}
                  isAnimationActive={!reduceMotion}
                  animationDuration={550}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="civic-card p-5">
          <h3 className="mb-3 text-sm font-semibold text-ink">
            {t('admin.categoryTrends', 'Category trends')}
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={summary.categoryTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} />
                <XAxis dataKey="month" tick={CHART_AXIS_TICK} />
                <YAxis tick={CHART_AXIS_TICK} />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                  labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                  itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                />
                <Legend wrapperStyle={{ fontSize: '12px', color: 'var(--color-ink-muted)' }} />
                <Line
                  type="monotone"
                  dataKey="streetLighting"
                  stroke={CHART_SERIES.brand}
                  strokeWidth={2.5}
                  isAnimationActive={!reduceMotion}
                />
                <Line
                  type="monotone"
                  dataKey="roads"
                  stroke={CHART_SERIES.navy}
                  strokeWidth={2.5}
                  isAnimationActive={!reduceMotion}
                />
                <Line
                  type="monotone"
                  dataKey="sanitation"
                  stroke={CHART_SERIES.mint}
                  strokeWidth={2.5}
                  isAnimationActive={!reduceMotion}
                />
                <Line
                  type="monotone"
                  dataKey="water"
                  stroke={CHART_SERIES.sky}
                  strokeWidth={2.5}
                  isAnimationActive={!reduceMotion}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Hotspot Heatmap */}
      <section className="civic-card space-y-3 p-5">
        <h3 className="text-sm font-semibold text-ink">
          {t('admin.hotspotMap', 'Hotspot heatmap & repeat locations')}
        </h3>
        <Suspense fallback={<Skeleton className="h-80 w-full" />}>
          <AnalyticsHeatmap points={hotspots ?? []} />
        </Suspense>
      </section>
    </div>
  );
};
export default AdminAnalyticsPage;
