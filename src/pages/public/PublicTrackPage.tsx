import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { isMockGroupEnabled } from '@/api/mockConfig';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SLARing } from '@/components/ui/SLARing';
import { EscalationLadder } from '@/components/ui/EscalationLadder';
import { MockBadge } from '@/components/ui/MockBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import type { MockPublicTrackDto } from '@/mocks/mockStore';

export const PublicTrackPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const { t } = useTranslation();
  const enabled = isMockGroupEnabled('public-tracking');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-track', token],
    enabled: enabled && Boolean(token),
    retry: false,
    queryFn: async () => {
      const res = await api.get<MockPublicTrackDto>(
        `/public/track/${encodeURIComponent(token ?? '')}`
      );
      return res.data;
    },
  });

  return (
    <div className="mx-auto max-w-lg space-y-5 py-4 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t('public.backHome', 'Back to home')}</span>
        </Link>
        <MockBadge group="public-tracking" />
      </div>

      {!enabled ? (
        <div className="civic-card p-6 text-sm text-ink-muted">
          {t('public.trackingDisabled', 'Public tracking mock is disabled.')}
        </div>
      ) : isLoading ? (
        <Skeleton className="h-56 w-full" />
      ) : isError || !data ? (
        <div className="civic-card p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted text-ink-muted">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-ink">
            {t('public.invalidLinkTitle', 'This link is invalid or has expired')}
          </h1>
        </div>
      ) : (
        <section className="civic-card space-y-5 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-ticket text-xl font-bold text-ink">{data.ticketNo}</h1>
                <StatusBadge status={data.status} />
              </div>
              <div className="text-sm font-semibold text-ink">{data.categoryName}</div>
              <div className="font-ticket text-xs text-ink-muted">{data.priority}</div>
            </div>

            <SLARing
              slaState={data.slaState}
              slaDueAt={data.slaDueAt}
              slaWindowSeconds={data.slaWindowSeconds}
              slaPausedAt={data.slaPausedAt}
              slaFraction={data.slaFraction}
              size="md"
            />
          </div>

          <EscalationLadder
            currentLevel={data.escalationLevel}
            finalBreached={Boolean(data.finalBreachAt)}
          />

          <dl className="grid grid-cols-1 gap-3 border-t border-border pt-4 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-ink-muted">{t('public.filedAt', 'Filed')}</dt>
              <dd className="mt-0.5 font-medium text-ink">
                {new Date(data.createdAt).toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">{t('public.updatedAt', 'Last updated')}</dt>
              <dd className="mt-0.5 font-medium text-ink">
                {new Date(data.updatedAt).toLocaleString()}
              </dd>
            </div>
          </dl>
        </section>
      )}
    </div>
  );
};
export default PublicTrackPage;
