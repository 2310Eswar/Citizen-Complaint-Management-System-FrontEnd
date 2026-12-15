import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { m, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  Link2,
  MapPin,
  MessageSquare,
  Navigation,
  RotateCcw,
  Send,
  ShieldAlert,
  Star,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { api } from '@/api/client';
import { typedApi } from '@/api/typedApi';
import { isMockGroupEnabled } from '@/api/mockConfig';
import { useLiveComplaint } from '@/hooks/useLiveQueries';
import { useServerClock } from '@/hooks/useServerClock';
import { parseApiError } from '@/utils/apiError';
import { downloadFullComplaintDetail, getReceiptLabels } from '@/utils/complaintReceipt';
import { formatRemainingDuration } from '@/utils/slaMath';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SLARing } from '@/components/ui/SLARing';
import { EscalationLadder } from '@/components/ui/EscalationLadder';
import { Timeline } from '@/components/ui/Timeline';
import { MockBadge } from '@/components/ui/MockBadge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { ComplaintPhotoGallery } from '@/components/citizen/ComplaintPhotoGallery';
import { QrCodeSlot } from '@/components/citizen/ReservedSlots';
import { StickyMiniHeader } from '@/components/citizen/StickyMiniHeader';
import { ADMIN_SECTION_ENTER, MOTION_EASE_OUT } from '@/tokens/motion';
import { mockComplaintOverrides, mockFeedbackState } from '@/mocks/mockStore';
import type { ComplaintStatus } from '@/types';

const STATUS_HERO_GLOW: Partial<Record<ComplaintStatus, string>> = {
  SUBMITTED: 'radial-gradient(60% 55% at 85% 0%, rgba(96, 165, 250, 0.12), transparent 72%)',
  IN_PROGRESS: 'radial-gradient(60% 55% at 85% 0%, rgba(251, 191, 36, 0.12), transparent 72%)',
  AWAITING_INFO: 'radial-gradient(60% 55% at 85% 0%, rgba(251, 191, 36, 0.12), transparent 72%)',
  RESOLVED: 'radial-gradient(60% 55% at 85% 0%, rgba(52, 211, 153, 0.14), transparent 72%)',
  ESCALATED: 'radial-gradient(60% 55% at 85% 0%, rgba(248, 113, 113, 0.14), transparent 72%)',
  REOPENED: 'radial-gradient(60% 55% at 85% 0%, rgba(251, 146, 60, 0.14), transparent 72%)',
  REJECTED: 'radial-gradient(60% 55% at 85% 0%, rgba(248, 113, 113, 0.14), transparent 72%)',
};

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffSec = Math.round((Date.now() - ts) / 1000);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? '' : 's'} ago`;
  const diffDays = Math.round(diffHr / 24);
  if (diffDays < 30) return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
  return new Date(ts).toLocaleDateString();
}

export const ComplaintDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const reduce = Boolean(useReducedMotion());
  const queryClient = useQueryClient();
  const nowMs = useServerClock(30_000);

  const { data: complaint, isLoading, isError, refetch } = useLiveComplaint(id, 'citizen');

  const [commentBody, setCommentBody] = useState('');
  const [infoReply, setInfoReply] = useState('');
  const [rating, setRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloadedCheck, setDownloadedCheck] = useState(false);
  const [copiedTicket, setCopiedTicket] = useState(false);
  const [addressExpanded, setAddressExpanded] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [commentSentCheck, setCommentSentCheck] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);

  const summaryCardRef = useRef<HTMLElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const commentsEndRef = useRef<HTMLDivElement | null>(null);
  const prevCommentCountRef = useRef<number | null>(null);

  // Observe summary card visibility so sticky mini-header appears cleanly after scrolling past it
  useEffect(() => {
    const el = summaryCardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setShowStickyBar(!entry.isIntersecting && entry.boundingClientRect.top < 64);
        }
      },
      { threshold: 0, rootMargin: '-72px 0px 0px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [complaint?.id]);

  // Auto-grow comment composer height as user types
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [commentBody]);

  // Scroll newest message into view when a new public comment arrives
  const commentCount = (complaint?.comments ?? []).filter(
    (c) => !c.visibility || c.visibility === 'PUBLIC'
  ).length;
  useEffect(() => {
    if (prevCommentCountRef.current === null) {
      prevCommentCountRef.current = commentCount;
      return;
    }
    if (commentCount > prevCommentCountRef.current && commentsEndRef.current) {
      if (typeof commentsEndRef.current.scrollIntoView === 'function') {
        commentsEndRef.current.scrollIntoView({
          behavior: reduce ? 'auto' : 'smooth',
          block: 'nearest',
        });
      }
    }
    prevCommentCountRef.current = commentCount;
  }, [commentCount, reduce]);

  const commentMutation = useMutation({
    mutationFn: async (body: string) => {
      if (!id) throw new Error('Missing ID');
      return typedApi.post('/api/complaints/{id}/comments', {
        pathParams: { id },
        body: { body, visibility: 'PUBLIC' },
      });
    },
    onSuccess: () => {
      setCommentBody('');
      setInfoReply('');
      setCommentSentCheck(true);
      window.setTimeout(() => setCommentSentCheck(false), 1600);
      toast.success(t('detail.commentAdded', 'Comment posted'));
      void refetch();
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      if (parsed.isConflict) {
        void refetch();
      }
      toast.error(parsed.message);
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Missing ID');
      await api.post(`/complaints/${encodeURIComponent(id)}/feedback`, {
        rating,
        comment: feedbackComment,
      });
    },
    onSuccess: () => {
      toast.success(t('detail.feedbackSaved', 'Thank you for your feedback'));
      void queryClient.invalidateQueries({ queryKey: ['complaint-detail', 'citizen', id] });
    },
  });

  const closeMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Missing ID');
      await api.post(`/complaints/${encodeURIComponent(id)}/close`);
    },
    onSuccess: () => {
      toast.success(t('detail.closedSuccess', 'Complaint confirmed closed'));
      void queryClient.invalidateQueries({ queryKey: ['complaint-detail', 'citizen', id] });
    },
  });

  const reopenMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Missing ID');
      await api.post(`/complaints/${encodeURIComponent(id)}/reopen`, {
        reason: reopenReason,
      });
    },
    onSuccess: () => {
      setReopenReason('');
      toast.success(t('detail.reopenedSuccess', 'Complaint reopened'));
      void queryClient.invalidateQueries({ queryKey: ['complaint-detail', 'citizen', id] });
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-5 py-6" aria-busy="true">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-11 w-44" />
        </div>
        <div className="civic-card space-y-4 p-6">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-10 w-full rounded-full" />
        </div>
        <Skeleton className="h-32 w-full rounded-[24px]" />
        <Skeleton className="h-48 w-full rounded-[24px]" />
        <Skeleton className="h-40 w-full rounded-[24px]" />
      </div>
    );
  }

  if (isError || !complaint) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <div className="civic-card space-y-4 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-crimson-bg text-crimson">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-crimson">
            {t('errors.generic', 'Unable to load complaint details.')}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/citizen">
              <Button type="button" variant="secondary">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {t('detail.backToMyComplaints', 'Back to my complaints')}
              </Button>
            </Link>
            <Button type="button" variant="primary" onClick={() => void refetch()}>
              {t('common.retry', 'Retry')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const allowedActions = new Set(complaint.allowedActions ?? []);
  const mockOverride = id ? mockComplaintOverrides.get(id) : undefined;
  const effectiveStatus = mockOverride?.status ?? complaint.status ?? 'SUBMITTED';
  const savedFeedback = id ? mockFeedbackState.get(id) : undefined;

  const timelineItems = (complaint.timeline ?? []).map((item) => ({
    id: item.id ?? `${item.createdAt}-${item.toStatus}`,
    fromStatus: item.fromStatus ?? null,
    toStatus: item.toStatus ?? 'SUBMITTED',
    actorRoleLabel: item.actorRoleLabel ?? t('detail.systemActor', 'System'),
    remarks: item.remarks ?? null,
    createdAt: item.createdAt ?? '',
  }));

  const publicComments = (complaint.comments ?? []).filter(
    (c) => !c.visibility || c.visibility === 'PUBLIC'
  );

  const handleDownloadFullDetails = async () => {
    setDownloading(true);
    try {
      await downloadFullComplaintDetail(complaint, {
        lang: i18n.language,
        labels: getReceiptLabels(t, i18n.language),
      });
      setDownloadedCheck(true);
      window.setTimeout(() => setDownloadedCheck(false), 2000);
      toast.success(t('detail.downloadedNotice', 'Full complaint record downloaded.'));
    } catch {
      toast.error(t('errors.generic', 'Unable to download complaint details.'));
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyTicket = async () => {
    if (!complaint.ticketNo) return;
    try {
      await navigator.clipboard?.writeText(complaint.ticketNo);
      setCopiedTicket(true);
      toast.success(t('common.copied', 'Copied'));
      window.setTimeout(() => setCopiedTicket(false), 1500);
    } catch {
      toast.info(complaint.ticketNo);
    }
  };

  const rawAddress = complaint.address ?? '';
  const isLongAddress = rawAddress.length > 68;
  const rawDescription = complaint.description ?? '';
  const isLongDescription =
    rawDescription.length > 260 || rawDescription.split('\n').length > 6;
  const heroStatusGlow = STATUS_HERO_GLOW[effectiveStatus] ?? STATUS_HERO_GLOW.SUBMITTED;

  return (
    <div className="mx-auto max-w-4xl space-y-5 py-4 sm:space-y-7 sm:py-6">
      <StickyMiniHeader
        visible={showStickyBar}
        ticketNo={complaint.ticketNo}
        status={effectiveStatus}
        slaText={
          complaint.slaDueAt && !complaint.slaPausedAt
            ? formatRemainingDuration(complaint.slaDueAt, nowMs)
            : null
        }
      />

      {/* Orchestrated step 1: Top row (single primary Download CTA) */}
      <m.div
        {...ADMIN_SECTION_ENTER(0, reduce)}
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <Link
          to="/citizen"
          className="civic-text-link group/back relative inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2 text-[15px] font-semibold text-ink transition-colors"
        >
          <ArrowLeft
            className="h-4 w-4 text-[var(--accent)] transition-transform duration-150 group-hover/back:-translate-x-[3px] motion-reduce:transform-none"
            aria-hidden="true"
          />
          <span>
            {t('detail.backToMyComplaints', 'Back to my complaints')}
          </span>
        </Link>

        <Button
          type="button"
          size="sm"
          variant="primary"
          loading={downloading}
          data-testid="download-complaint-btn"
          aria-label={t('detail.downloadDetails', 'Download full details')}
          leftIcon={
            downloadedCheck ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Download
                className="h-4 w-4 transition-transform duration-150 group-hover/dl:translate-y-0.5 motion-reduce:transform-none"
                aria-hidden="true"
              />
            )
          }
          className="civic-btn-shine group/dl max-sm:!w-11 max-sm:!px-0"
          onClick={() => void handleDownloadFullDetails()}
        >
          <span className="hidden sm:inline">
            {t('detail.downloadDetails', 'Download full details')}
          </span>
        </Button>
      </m.div>

      {/* Orchestrated step 2: Pale-aqua Hero Summary Card */}
      <m.section
        ref={summaryCardRef}
        {...ADMIN_SECTION_ENTER(1, reduce)}
        className="civic-hero relative scroll-mt-[calc(var(--navbar-height,68px)+60px)] overflow-hidden p-5 sm:p-7"
      >
        {/* Subtle white swoosh accent */}
        <svg
          aria-hidden="true"
          viewBox="0 0 800 320"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-50 dark:opacity-10"
        >
          <path
            d="M-40 240 C 160 120, 380 300, 620 140 C 720 75, 790 110, 840 60"
            fill="none"
            stroke="#ffffff"
            strokeWidth="42"
            strokeLinecap="round"
          />
        </svg>
        {/* Ambient radial glow tinted by current status hue */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: heroStatusGlow }}
        />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-ticket text-2xl font-bold tracking-tight text-ink sm:text-[26px]">
                {complaint.ticketNo}
              </h1>
              {complaint.ticketNo && (
                <button
                  type="button"
                  onClick={() => void handleCopyTicket()}
                  aria-label={t('citizen.copyTicketAria', 'Copy ticket ID {{ticket}}', {
                    ticket: complaint.ticketNo,
                  })}
                  title={t('common.copy', 'Copy')}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-transparent text-ink-muted transition-[background-color,color,border-color] duration-150 hover:border-border hover:bg-surface-muted hover:text-ink"
                >
                  {copiedTicket ? (
                    <Check className="h-4 w-4 text-success" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              )}
              <StatusBadge status={effectiveStatus} />
            </div>

            <div className="text-base font-semibold text-ink sm:text-lg">
              {complaint.categoryName}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted">
              {complaint.wardName && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-ink-muted/80" aria-hidden="true" />
                  <span>{complaint.wardName}</span>
                </span>
              )}
              {complaint.departmentName && (
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 shrink-0 text-ink-muted/80" aria-hidden="true" />
                  <span>{complaint.departmentName}</span>
                </span>
              )}
              {rawAddress && (
                <span className="inline-flex min-w-0 items-start gap-1.5">
                  <Navigation className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted/80" aria-hidden="true" />
                  <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                    {isLongAddress && !addressExpanded
                      ? `${rawAddress.slice(0, 68)}…`
                      : rawAddress}
                    {isLongAddress && (
                      <button
                        type="button"
                        onClick={() => setAddressExpanded((e) => !e)}
                        className="ml-1.5 font-semibold text-[var(--accent-solid)] hover:underline"
                      >
                        {addressExpanded ? t('common.showLess', 'Show less') : t('common.showMore', 'Show more')}
                      </button>
                    )}
                  </span>
                </span>
              )}
            </div>
          </div>

          {complaint.slaState && (
            <div className="shrink-0 self-start">
              <SLARing
                slaState={complaint.slaState}
                slaDueAt={complaint.slaDueAt}
                slaWindowSeconds={complaint.slaWindowSeconds}
                slaPausedAt={complaint.slaPausedAt}
                slaFraction={complaint.slaFraction}
                size="md"
              />
            </div>
          )}
        </div>

        <div className="relative mt-5 border-t border-border pt-4 dark:border-white/[0.08]">
          <EscalationLadder
            currentLevel={complaint.escalationLevel ?? 0}
            finalBreached={Boolean(complaint.finalBreachAt)}
          />
        </div>

        {complaint.merged && complaint.parentComplaintId && (
          <div className="relative mt-4 rounded-[18px] border border-brand/35 bg-brand-soft/40 p-3.5 text-sm">
            <div className="inline-flex items-center gap-1.5 font-semibold text-brand">
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {t('detail.mergedParent', 'Linked to parent ticket {{ticket}}', {
                  ticket: complaint.parentTicketNo ?? '',
                })}
              </span>
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              {t('detail.mergedExplain', 'Status and resolution updates follow the parent ticket.')}
            </p>
            <Link
              to={`/citizen/complaints/${complaint.parentComplaintId}`}
              className="mt-2 inline-block text-xs font-semibold text-brand hover:underline"
            >
              {t('detail.openParentTicket', 'Open parent ticket')}
            </Link>
          </div>
        )}
      </m.section>

      {/* Orchestrated step 3: Reply to info request panel + Description card + Resolution */}
      <m.div {...ADMIN_SECTION_ENTER(2, reduce)} className="space-y-7">
        {allowedActions.has('REPLY_TO_INFO_REQUEST') && (
          <section
            data-testid="info-request-reply-panel"
            className="scroll-mt-[calc(var(--navbar-height,68px)+60px)] rounded-[24px] border border-amber-signal/60 bg-amber-bg p-5 shadow-card"
          >
            <h2 className="text-base font-bold text-amber-text">
              {t('detail.needMoreInfoTitle', 'We need more information')}
            </h2>
            <p className="mt-1 text-xs text-ink">
              {t(
                'detail.needMoreInfoSubtitle',
                'Reply below with the requested details. Submitting your reply will resume the SLA clock.'
              )}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (infoReply.trim()) commentMutation.mutate(infoReply.trim());
              }}
              className="mt-3 space-y-3"
            >
              <textarea
                rows={3}
                required
                maxLength={1000}
                value={infoReply}
                onChange={(e) => setInfoReply(e.target.value)}
                placeholder={t('detail.replyPlaceholder', 'Write your reply for the officer...')}
                className="w-full rounded-[18px] border border-[var(--border)] bg-[var(--surface-2)] p-3.5 text-[15px] text-ink focus:border-[var(--accent)] focus:bg-[var(--shell)] focus:outline-none focus:ring-[3px] focus:ring-[var(--accent-soft)]"
              />
              <Button type="submit" variant="primary" loading={commentMutation.isPending}>
                <Send className="h-4 w-4" aria-hidden="true" />
                {t('detail.sendReplyButton', 'Send reply and resume SLA')}
              </Button>
            </form>
          </section>
        )}

        {/* Description & Photos */}
        <section className="civic-card scroll-mt-[calc(var(--navbar-height,68px)+60px)] space-y-4 p-5 sm:p-6">
          <h2 className="text-base font-semibold text-ink">
            {t('detail.descriptionHeading', 'Description')}
          </h2>

          <div className="space-y-2">
            <p
              className={`max-w-[70ch] whitespace-pre-wrap text-base leading-[1.6] text-ink ${
                isLongDescription && !descExpanded ? 'line-clamp-6' : ''
              }`}
            >
              {rawDescription}
            </p>
            {isLongDescription && (
              <button
                type="button"
                onClick={() => setDescExpanded((e) => !e)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-solid)] hover:underline"
              >
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    descExpanded ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {descExpanded
                    ? t('common.showLess', 'Show less')
                    : t('common.showMore', 'Show more')}
                </span>
              </button>
            )}
          </div>

          {id && (
            <div className="space-y-2 border-t border-border/60 pt-4 dark:border-white/[0.06]">
              <h3 className="text-sm font-semibold text-ink">
                {t('detail.attachmentsHeading', 'Before & after photos')}
              </h3>
              <ComplaintPhotoGallery
                complaintId={id}
                attachments={complaint.attachments ?? []}
              />
            </div>
          )}
        </section>

        {/* Feedback / Confirm closure / Reopen (RESOLVED only, feedback mock group) */}
        {effectiveStatus === 'RESOLVED' && isMockGroupEnabled('feedback') && (
          <section className="civic-card space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">
                {t('detail.resolutionActionsTitle', 'Rate resolution or confirm closure')}
              </h2>
              <MockBadge group="feedback" />
            </div>

            {savedFeedback ? (
              <p className="text-sm text-success">
                {t('detail.feedbackRated', 'Rated {{rating}}/5 stars.', {
                  rating: savedFeedback.rating,
                })}
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`${star} stars`}
                      className="min-h-[44px] min-w-[44px] rounded-full p-2 transition-colors hover:bg-surface-muted"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= rating
                            ? 'fill-amber-signal text-amber-signal'
                            : 'text-border-strong'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  value={feedbackComment}
                  onChange={(e) => setFeedbackComment(e.target.value)}
                  placeholder={t('detail.feedbackPlaceholder', 'Optional comment on resolution quality')}
                  className="w-full rounded-[18px] border border-[var(--border)] bg-[var(--surface-2)] p-3 text-[15px] text-ink focus:border-[var(--accent)] focus:bg-[var(--shell)] focus:outline-none focus:ring-[3px] focus:ring-[var(--accent-soft)]"
                />
                <Button
                  type="button"
                  variant="secondary"
                  loading={feedbackMutation.isPending}
                  onClick={() => feedbackMutation.mutate()}
                >
                  {t('detail.submitFeedback', 'Submit feedback')}
                </Button>
              </div>
            )}

            <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2 dark:border-white/[0.08]">
              <Button
                type="button"
                variant="primary"
                loading={closeMutation.isPending}
                onClick={() => closeMutation.mutate()}
                className="civic-btn-shine"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {t('detail.confirmClosure', 'Confirm closure')}
              </Button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (reopenReason.trim().length >= 5) reopenMutation.mutate();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  required
                  minLength={5}
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  placeholder={t('detail.reopenPlaceholder', 'Reason to reopen...')}
                  className="min-h-[48px] flex-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 text-[15px] text-ink focus:border-[var(--accent)] focus:bg-[var(--shell)] focus:outline-none focus:ring-[3px] focus:ring-[var(--accent-soft)]"
                />
                <Button type="submit" variant="danger" loading={reopenMutation.isPending}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  {t('detail.reopenButton', 'Reopen')}
                </Button>
              </form>
            </div>
          </section>
        )}

        {/* Activity Timeline */}
        <section
          aria-labelledby="timeline-heading"
          className="civic-card scroll-mt-[calc(var(--navbar-height,68px)+60px)] p-5 sm:p-6"
        >
          <h2 id="timeline-heading" className="mb-4 text-base font-semibold text-ink">
            {t('detail.timelineHeading', 'Activity timeline')}
          </h2>
          <Timeline items={timelineItems} />
        </section>

        {/* Chat-style Comments Thread & Auto-Growing Composer */}
        <section
          aria-labelledby="comments-heading"
          className="civic-card scroll-mt-[calc(var(--navbar-height,68px)+60px)] space-y-4 p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4.5 w-4.5 text-[var(--accent)]" aria-hidden="true" />
              <h2 id="comments-heading" className="text-base font-semibold text-ink">
                {t('detail.commentsHeading', 'Comments')}
              </h2>
            </div>
            {publicComments.length > 0 && (
              <span className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 font-ticket text-[11px] font-semibold text-ink-muted dark:border-white/[0.08]">
                {publicComments.length}
              </span>
            )}
          </div>

          <div aria-live="polite" className="space-y-3">
            {publicComments.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-[18px] border border-dashed border-border-strong bg-surface-muted px-5 py-8 text-center dark:border-white/[0.12]">
                <MessageSquare
                  className="civic-float-subtle h-6 w-6 text-ink-muted"
                  aria-hidden="true"
                />
                <p className="text-sm font-medium text-ink">
                  {t('detail.noCommentsTitle', 'No comments yet.')}
                </p>
                <p className="text-xs text-ink-muted">
                  {t(
                    'detail.noCommentsHelper',
                    'Ask the officer a question or add more details.'
                  )}
                </p>
                {allowedActions.has('COMMENT_PUBLIC') && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => composerRef.current?.focus()}
                  >
                    {t('detail.writeCommentCta', 'Add a comment')}
                  </Button>
                )}
              </div>
            ) : (
              <ul className="space-y-3">
                {publicComments.map((c) => {
                  const roleStr = (c.authorRoleLabel ?? '').toLowerCase();
                  const isCitizen = roleStr.includes('citizen');
                  const fullCommentDate = c.createdAt
                    ? new Date(c.createdAt).toLocaleString()
                    : undefined;

                  return (
                    <m.li
                      key={c.id}
                      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, ease: MOTION_EASE_OUT }}
                      className={`flex ${isCitizen ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] space-y-1.5 rounded-[18px] border p-3.5 sm:max-w-[75%] ${
                          isCitizen
                            ? 'border-[var(--accent)]/30 bg-[var(--accent-soft)]'
                            : 'border-[var(--border)] bg-[var(--surface-2)]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                            <span>{c.authorRoleLabel}</span>
                          </span>
                          {c.createdAt && (
                            <time dateTime={c.createdAt} title={fullCommentDate}>
                              {formatRelativeTime(c.createdAt)}
                            </time>
                          )}
                        </div>
                        <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-ink [overflow-wrap:anywhere]">
                          {c.message}
                        </p>
                      </div>
                    </m.li>
                  );
                })}
              </ul>
            )}
            <div ref={commentsEndRef} />
          </div>

          {allowedActions.has('COMMENT_PUBLIC') && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (commentBody.trim()) commentMutation.mutate(commentBody.trim());
              }}
              className="space-y-2 border-t border-border/60 pt-4 dark:border-white/[0.06]"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1">
                  <textarea
                    ref={composerRef}
                    rows={1}
                    maxLength={1000}
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    placeholder={t('detail.commentPlaceholder', 'Add a public comment...')}
                    className="min-h-[48px] w-full resize-none rounded-[20px] border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 text-[15px] text-ink placeholder:text-ink-muted/65 transition-[border-color,box-shadow] duration-150 focus:border-[var(--accent)] focus:bg-[var(--shell)] focus:outline-none focus:ring-[3px] focus:ring-[var(--accent-soft)]"
                  />
                  <div className="flex items-center justify-between px-2 text-[11px] text-ink-muted">
                    {commentMutation.isError ? (
                      <span role="alert" className="font-medium text-crimson">
                        {t('detail.commentSendFailed', 'Failed to send. Retry below.')}
                      </span>
                    ) : (
                      <span />
                    )}
                    <span className="font-ticket">{commentBody.length}/1000</span>
                  </div>
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={!commentBody.trim()}
                  loading={commentMutation.isPending}
                  leftIcon={
                    commentSentCheck ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Send className="h-4 w-4" aria-hidden="true" />
                    )
                  }
                  className="civic-btn-shine w-full shrink-0 sm:w-auto"
                >
                  {t('detail.postComment', 'Post comment')}
                </Button>
              </div>
            </form>
          )}
        </section>

        {complaint.ticketNo && (
          <QrCodeSlot
            ticketNo={complaint.ticketNo}
            complaint={complaint}
            downloading={downloading}
            downloadedCheck={downloadedCheck}
            onDownloadDetails={handleDownloadFullDetails}
          />
        )}
      </m.div>
    </div>
  );
};
export default ComplaintDetailPage;
