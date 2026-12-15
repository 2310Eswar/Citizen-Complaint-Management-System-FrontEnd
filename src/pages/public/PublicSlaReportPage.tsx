import React, { Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { isMockGroupEnabled } from '@/api/mockConfig';
import { MockBadge } from '@/components/ui/MockBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import type { MockPublicSlaReportDto } from '@/mocks/mockStore';

const AnalyticsHeatmap = lazy(() => import('@/components/map/AnalyticsHeatmap'));

export const PublicSlaReportPage: React.FC = () => {
  const { t } = useTranslation();
  const enabled = isMockGroupEnabled('public-tracking');

  const { data, isLoading } = useQuery({
    queryKey: ['public-sla-report'],
    enabled,
    queryFn: async () => {
      const res = await api.get<MockPublicSlaReportDto>('/public/sla-report');
      return res.data;
    },
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6 py-4 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t('public.backHome', 'Back to home')}</span>
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">
            {t('public.slaReportTitle', 'Public SLA transparency report')}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {t('public.slaReportSubtitle', 'Aggregate ward and department resolution metrics.')}
          </p>
        </div>
        <MockBadge group="public-tracking" />
      </div>

      {!enabled ? (
        <div className="civic-card p-6 text-sm text-ink-muted">
          {t('public.trackingDisabled', 'Public tracking mock is disabled.')}
        </div>
      ) : isLoading || !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            <div className="civic-card p-4">
              <div className="text-xs text-ink-muted">{t('admin.slaCompliance', 'SLA compliance')}</div>
              <div className="mt-1 font-ticket text-2xl font-bold text-brand">
                {data.slaCompliancePercent}%
              </div>
            </div>
            <div className="civic-card p-4">
              <div className="text-xs text-ink-muted">{t('admin.avgResolution', 'Avg resolution')}</div>
              <div className="mt-1 font-ticket text-2xl font-bold text-ink">
                {data.avgResolutionHours} h
              </div>
            </div>
            <div className="civic-card p-4">
              <div className="text-xs text-ink-muted">{t('officer.totalOpen', 'Open')}</div>
              <div className="mt-1 font-ticket text-2xl font-bold text-ink">{data.totalOpen}</div>
            </div>
            <div className="civic-card p-4">
              <div className="text-xs text-ink-muted">{t('admin.totalResolved', 'Resolved')}</div>
              <div className="mt-1 font-ticket text-2xl font-bold text-ink">{data.totalResolved}</div>
            </div>
          </div>

          <section className="civic-table-wrap">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted/60 text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">{t('public.department', 'Department')}</th>
                  <th className="px-4 py-3 font-semibold">{t('admin.slaCompliance', 'SLA compliance')}</th>
                  <th className="px-4 py-3 font-semibold">{t('officer.totalOpen', 'Open')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.byDepartment.map((d) => (
                  <tr key={d.department}>
                    <td className="px-4 py-3 font-medium text-ink">{d.department}</td>
                    <td className="px-4 py-3 font-ticket font-semibold text-brand">
                      {d.compliancePercent}%
                    </td>
                    <td className="px-4 py-3 font-ticket text-ink">{d.openCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="civic-card space-y-3 p-4">
            <h2 className="text-sm font-semibold text-ink">
              {t('public.aggregateMap', 'Aggregate ward activity map')}
            </h2>
            <Suspense fallback={<Skeleton className="h-80 w-full" />}>
              <AnalyticsHeatmap points={data.wardHotspots} />
            </Suspense>
          </section>
        </>
      )}
    </div>
  );
};
export default PublicSlaReportPage;
