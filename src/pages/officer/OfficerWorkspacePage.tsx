import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { m, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileText,
  Lock,
  MapPin,
  MessageSquare,
  Navigation,
  RotateCcw,
  Send,
  ShieldAlert,
  Tag,
  User as UserIcon,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { typedApi } from '@/api/typedApi';
import { useLiveComplaint } from '@/hooks/useLiveQueries';
import { useServerClock } from '@/hooks/useServerClock';
import { parseApiError } from '@/utils/apiError';
import { formatRemainingDuration } from '@/utils/slaMath';
import { compressImageToWebp, MAX_IMAGE_BYTES, MAX_IMAGE_FILES } from '@/utils/imageCompress';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SLARing } from '@/components/ui/SLARing';
import { EscalationLadder } from '@/components/ui/EscalationLadder';
import { Timeline } from '@/components/ui/Timeline';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { StickyMiniHeader } from '@/components/citizen/StickyMiniHeader';
import { ComplaintPhotoGallery } from '@/components/citizen/ComplaintPhotoGallery';
import { ADMIN_SECTION_ENTER, MOTION_EASE_OUT } from '@/tokens/motion';

const ReportLocationMap = lazy(() => import('@/components/map/ReportLocationMap'));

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

function toSentenceCaseRole(raw?: string | null): string {
  const cleaned = (raw ?? '').replace(/_/g, ' ').trim();
  if (!cleaned) return '';
  if (cleaned === cleaned.toUpperCase()) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
  }
  return cleaned;
}

export const OfficerWorkspacePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const reduce = Boolean(useReducedMotion());
  const queryClient = useQueryClient();
  const nowMs = useServerClock(60_000);

  const { data: complaint, isLoading, isError, refetch } = useLiveComplaint(id, 'officer');

  const [remarks, setRemarks] = useState('');
  const [commentVis, setCommentVis] = useState<'PUBLIC' | 'INTERNAL'>('PUBLIC');
  // Preserve draft text separately per visibility mode when switching Public <-> Internal
  const [commentDrafts, setCommentDrafts] = useState<{ PUBLIC: string; INTERNAL: string }>({
    PUBLIC: '',
    INTERNAL: '',
  });
  const [commentSentCheck, setCommentSentCheck] = useState(false);
  const [uploadingAfter, setUploadingAfter] = useState(false);

  const [assignMode, setAssignMode] = useState<'ASSIGN' | 'REASSIGN' | null>(null);
  const [targetOfficerId, setTargetOfficerId] = useState('');
  const [assignRemarks, setAssignRemarks] = useState('');
  const [selectedVisibleAfterIds, setSelectedVisibleAfterIds] = useState<string[] | null>(null);

  const [addressExpanded, setAddressExpanded] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [copiedCoords, setCopiedCoords] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);

  const summaryCardRef = useRef<HTMLElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const commentsEndRef = useRef<HTMLDivElement | null>(null);
  const prevCommentCountRef = useRef<number | null>(null);

  const activeCommentDraft = commentDrafts[commentVis];

  const allowed = new Set(complaint?.allowedActions ?? []);
  const blocked = complaint?.blockedReasons ?? {};
  const canPublicComment = allowed.has('COMMENT_PUBLIC') || allowed.has('PUBLISH_UPDATE');
  const canInternalNote = allowed.has('COMMENT_INTERNAL') || allowed.has('ADD_INTERNAL_NOTE');

  useEffect(() => {
    if (!canPublicComment && canInternalNote && commentVis !== 'INTERNAL') {
      setCommentVis('INTERNAL');
    } else if (canPublicComment && !canInternalNote && commentVis !== 'PUBLIC') {
      setCommentVis('PUBLIC');
    }
  }, [canPublicComment, canInternalNote, commentVis]);

  // Observe summary header visibility so StickyMiniHeader slides cleanly below --navbar-height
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

  // Auto-grow composer up to 6 lines (~168px)
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [activeCommentDraft, commentVis]);

  const commentCount = complaint?.comments?.length ?? 0;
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

  const { data: candidates } = useQuery({
    queryKey: ['reassignment-candidates', id, complaint?.status, complaint?.version],
    enabled:
      Boolean(id) &&
      Boolean(assignMode) &&
      (allowed.has('ASSIGN') || allowed.has('REASSIGN')),
    queryFn: () =>
      typedApi.get('/api/officer/reassignment-candidates', {
        query: { complaintId: id! },
      }),
  });

  useEffect(() => {
    if (!assignMode || !candidates || candidates.length === 0) return;
    setTargetOfficerId((prev) => {
      if (prev && candidates.some((c) => c.id === prev)) return prev;
      const suggested = candidates.find((c) => c.suggested);
      return suggested?.id ?? candidates[0]?.id ?? '';
    });
  }, [assignMode, candidates]);

  const invalidateQueues = () => {
    void queryClient.invalidateQueries({ queryKey: ['officer-queue'] });
    void queryClient.invalidateQueries({ queryKey: ['officer-dashboard-summary'] });
    void queryClient.invalidateQueries({ queryKey: ['reassignment-candidates', id] });
  };

  type TransitionActionType =
    | 'ACCEPT'
    | 'COMPLETE_WORK'
    | 'FORWARD_TO_HEAD'
    | 'APPROVE_RESOLUTION'
    | 'RETURN_FOR_REWORK'
    | 'PUBLISH_UPDATE'
    | 'SEND_INFO_REQUEST'
    | 'FLAG_NEEDS_INFO'
    | 'REJECT';

  const transitionMutation = useMutation({
    mutationFn: async (action: TransitionActionType) => {
      if (!id) throw new Error('Missing ID');
      const clean = remarks.trim();
      const version = complaint?.version;
      switch (action) {
        case 'ACCEPT':
          return typedApi.post('/api/officer/complaints/{id}/accept', {
            pathParams: { id },
            body: { remarks: clean || undefined, version },
          });
        case 'COMPLETE_WORK':
          return typedApi.post('/api/officer/complaints/{id}/complete', {
            pathParams: { id },
            body: { completionReport: clean, version },
          });
        case 'FORWARD_TO_HEAD':
          return typedApi.post('/api/officer/complaints/{id}/forward-to-head', {
            pathParams: { id },
            body: { remarks: clean, version },
          });
        case 'APPROVE_RESOLUTION': {
          const afterIds = (complaint?.attachments ?? [])
            .filter((a) => a.attachmentType === 'AFTER' && a.id)
            .map((a) => a.id!);
          const visibleAttachmentIds =
            selectedVisibleAfterIds !== null ? selectedVisibleAfterIds : afterIds;
          return typedApi.post('/api/officer/complaints/{id}/approve-resolution', {
            pathParams: { id },
            body: {
              remarks: clean,
              visibleAttachmentIds:
                visibleAttachmentIds.length > 0 ? visibleAttachmentIds : undefined,
              version,
            },
          });
        }
        case 'RETURN_FOR_REWORK':
          return typedApi.post('/api/officer/complaints/{id}/return-for-rework', {
            pathParams: { id },
            body: { remarks: clean, version },
          });
        case 'PUBLISH_UPDATE':
          return typedApi.post('/api/officer/complaints/{id}/publish-update', {
            pathParams: { id },
            body: { message: clean, version },
          });
        case 'SEND_INFO_REQUEST':
          return typedApi.post('/api/officer/complaints/{id}/send-info-request', {
            pathParams: { id },
            body: { message: clean, version },
          });
        case 'FLAG_NEEDS_INFO':
          return typedApi.post('/api/officer/complaints/{id}/flag-needs-info', {
            pathParams: { id },
            body: { message: clean, version },
          });
        case 'REJECT':
          return typedApi.post('/api/officer/complaints/{id}/reject', {
            pathParams: { id },
            body: { remarks: clean, version },
          });
      }
    },
    onSuccess: () => {
      setRemarks('');
      setSelectedVisibleAfterIds(null);
      toast.success(t('officer.actionApplied', 'Status updated'));
      void refetch();
      invalidateQueues();
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      if (parsed.isConflict) void refetch();
      toast.error(parsed.message);
    },
  });

  const assignMutation = useMutation({
    mutationFn: async () => {
      if (!id || !assignMode) throw new Error('Missing assignment state');
      const cleanReason = assignRemarks.trim();
      if (assignMode === 'ASSIGN') {
        return typedApi.post('/api/officer/complaints/{id}/assign', {
          pathParams: { id },
          body: {
            targetOfficerId,
            reason: cleanReason || undefined,
            version: complaint?.version,
          },
        });
      }
      return typedApi.post('/api/officer/complaints/{id}/reassign', {
        pathParams: { id },
        body: {
          targetOfficerId,
          remarks: cleanReason,
          version: complaint?.version,
        },
      });
    },
    onSuccess: () => {
      const mode = assignMode;
      setAssignMode(null);
      setTargetOfficerId('');
      setAssignRemarks('');
      toast.success(
        mode === 'ASSIGN'
          ? t('officer.assignSuccess', 'Complaint assigned successfully')
          : t('officer.reassignedSuccess', 'Complaint reassigned')
      );
      void refetch();
      invalidateQueues();
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      if (parsed.isConflict) void refetch();
      toast.error(parsed.message);
    },
  });

  const commentMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Missing ID');
      return typedApi.post('/api/complaints/{id}/comments', {
        pathParams: { id },
        body: { body: activeCommentDraft.trim(), visibility: commentVis },
      });
    },
    onSuccess: () => {
      setCommentDrafts((prev) => ({ ...prev, [commentVis]: '' }));
      setCommentSentCheck(true);
      window.setTimeout(() => setCommentSentCheck(false), 1600);
      toast.success(t('detail.commentAdded', 'Comment posted'));
      void refetch();
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      toast.error(parsed.message);
    },
  });

  const handleAfterUpload = async (fileList: FileList | null) => {
    if (!id || !fileList || fileList.length === 0) return;
    setUploadingAfter(true);
    try {
      const files: File[] = [];
      for (const raw of Array.from(fileList).slice(0, MAX_IMAGE_FILES)) {
        const compressed = await compressImageToWebp(raw);
        if (compressed.size > MAX_IMAGE_BYTES) {
          throw new Error(t('report.fileTooLarge', 'Each photo must be under 5 MB.'));
        }
        files.push(compressed);
      }
      await typedApi.uploadOfficerAttachments(id, files, 'AFTER');
      toast.success(t('officer.afterPhotoUploaded', 'After photo uploaded'));
      void refetch();
    } catch (err) {
      const parsed = parseApiError(err, t('errors.generic'));
      toast.error(parsed.message);
    } finally {
      setUploadingAfter(false);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 py-6" aria-busy="true">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-44 w-full rounded-[24px]" />
        <Skeleton className="h-48 w-full rounded-[24px]" />
        <div className="grid gap-7 lg:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-[24px]" />
          <Skeleton className="h-56 w-full rounded-[24px]" />
        </div>
        <Skeleton className="h-52 w-full rounded-[24px]" />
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
            <Link to="/officer">
              <Button type="button" variant="secondary">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {t('officer.backToComplaints', 'Back to complaints')}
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

  const timelineItems = (complaint.timeline ?? []).map((item) => ({
    id: item.id ?? `${item.createdAt}-${item.toStatus}`,
    fromStatus: item.fromStatus ?? null,
    toStatus: item.toStatus ?? 'SUBMITTED',
    actorRoleLabel: item.actorRoleLabel ?? t('detail.systemActor', 'System'),
    remarks: item.remarks ?? null,
    createdAt: item.createdAt ?? '',
  }));

  const missingAfterPhoto =
    blocked.COMPLETE_WORK === 'MISSING_AFTER_PHOTO' ||
    blocked.FORWARD_TO_HEAD === 'MISSING_AFTER_PHOTO' ||
    blocked.APPROVE_RESOLUTION === 'MISSING_AFTER_PHOTO' ||
    blocked.RESOLVE === 'MISSING_AFTER_PHOTO';
  const missingReport =
    blocked.APPROVE_RESOLUTION === 'MISSING_REPORT' ||
    blocked.FORWARD_TO_HEAD === 'MISSING_REPORT';
  const afterAttachments = (complaint.attachments ?? []).filter(
    (a) => a.attachmentType === 'AFTER' && a.id
  );
  const canShowApprove =
    allowed.has('APPROVE_RESOLUTION') ||
    allowed.has('RESOLVE') ||
    Boolean(blocked.APPROVE_RESOLUTION) ||
    Boolean(blocked.RESOLVE);
  const canShowCompleteWork =
    allowed.has('COMPLETE_WORK') || Boolean(blocked.COMPLETE_WORK);
  const canShowForwardToHead =
    allowed.has('FORWARD_TO_HEAD') || Boolean(blocked.FORWARD_TO_HEAD);
  const canShowSendInfo =
    allowed.has('SEND_INFO_REQUEST') || allowed.has('REQUEST_INFO');
  const assignButtonLabel =
    complaint.status === 'WARD_ASSIGNED'
      ? t('officer.actions.assignToFieldOfficer', 'Assign to Field Officer')
      : t('officer.actions.assignToWardHead', 'Assign to Ward Head');
  const completeWorkLabel = complaint.wardHeadId
    ? t('officer.actions.completeWork', 'Submit update to Ward Head')
    : t('officer.actions.completeWorkDirect', 'Submit for review');

  const hasCoords = complaint.latitude !== undefined && complaint.longitude !== undefined;
  const coordsDisplay = hasCoords
    ? `${complaint.latitude!.toFixed(5)}, ${complaint.longitude!.toFixed(5)}`
    : null;
  const googleMapsUrl = hasCoords
    ? `https://www.google.com/maps?q=${encodeURIComponent(`${complaint.latitude},${complaint.longitude}`)}`
    : null;
  const googleDirectionsUrl = hasCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${complaint.latitude},${complaint.longitude}`)}`
    : null;

  const rawAddress = complaint.address ?? '';
  const isLongAddress = rawAddress.length > 95;
  const rawDescription = complaint.description ?? '';
  const isLongDescription =
    rawDescription.length > 260 || rawDescription.split('\n').length > 6;
  const photoCount = complaint.attachments?.length ?? 0;

  const handleCopyText = async (text: string, kind: 'addr' | 'coords') => {
    try {
      await navigator.clipboard?.writeText(text);
      if (kind === 'addr') {
        setCopiedAddr(true);
        window.setTimeout(() => setCopiedAddr(false), 1500);
      } else {
        setCopiedCoords(true);
        window.setTimeout(() => setCopiedCoords(false), 1500);
      }
      toast.success(t('common.copied', 'Copied'));
    } catch {
      toast.info(text);
    }
  };

  const visibilityOptions = [
    ...(canPublicComment
      ? [{ value: 'PUBLIC' as const, label: t('officer.publicReplyTab', 'Public reply') }]
      : []),
    ...(canInternalNote
      ? [
          {
            value: 'INTERNAL' as const,
            label: t('officer.internalNote', 'Internal note'),
            icon: <Lock className="h-3.5 w-3.5" aria-hidden="true" />,
            tone: 'amber' as const,
          },
        ]
      : []),
  ];

  const isInternalMode = commentVis === 'INTERNAL';

  return (
    <div className="mx-auto max-w-5xl space-y-5 py-4 sm:space-y-7 sm:py-6">
      <StickyMiniHeader
        visible={showStickyBar}
        ticketNo={complaint.ticketNo}
        status={complaint.status ?? 'SUBMITTED'}
        slaText={
          complaint.slaDueAt && !complaint.slaPausedAt
            ? formatRemainingDuration(complaint.slaDueAt, nowMs)
            : null
        }
      />

      {/* Orchestrated step 1: Back link */}
      <m.div {...ADMIN_SECTION_ENTER(0, reduce)}>
        <Link
          to="/officer"
          className="civic-text-link group/back inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2 text-[15px] font-semibold text-ink transition-colors"
        >
          <ArrowLeft
            className="h-4 w-4 text-[var(--accent)] transition-transform duration-150 group-hover/back:-translate-x-[3px] motion-reduce:transform-none"
            aria-hidden="true"
          />
          <span>
            {t('officer.backToQueue', 'Back to queue')}
          </span>
        </Link>
      </m.div>

      {/* Orchestrated step 2: Pale-Aqua Header Summary Card */}
      <m.section
        ref={summaryCardRef}
        {...ADMIN_SECTION_ENTER(1, reduce)}
        className="civic-hero scroll-mt-[calc(var(--navbar-height,68px)+60px)] space-y-4 p-5 sm:p-7"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-ticket text-2xl font-bold tracking-tight text-ink">
                {complaint.ticketNo}
              </h1>
              {complaint.status && <StatusBadge status={complaint.status} />}
              {complaint.priority && (
                <span className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 font-ticket text-xs font-semibold text-ink dark:border-white/[0.1]">
                  {complaint.priority}
                </span>
              )}
            </div>
            <div className="text-base font-semibold text-ink">{complaint.categoryName}</div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
              <span>{complaint.citizenDisplayName ?? t('officer.citizenLabel', 'Citizen')}</span>
              {complaint.wardName && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{complaint.wardName}</span>
                </span>
              )}
              {complaint.departmentName && <span>{complaint.departmentName}</span>}
              {complaint.photoLocationMatches !== undefined && (
                <span
                  className={`inline-flex items-center gap-1 font-medium ${
                    photoCount === 0
                      ? 'text-ink-muted'
                      : complaint.photoLocationMatches
                        ? 'text-success'
                        : 'text-amber-text'
                  }`}
                >
                  {photoCount === 0 ? (
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : complaint.photoLocationMatches ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {photoCount === 0
                      ? t('officer.exifNotApplicable', 'Photo GPS: Not applicable')
                      : complaint.photoLocationMatches
                        ? t('officer.exifMatch', 'Photo GPS matches pin')
                        : t('officer.exifMismatch', 'Photo GPS unverified')}
                  </span>
                </span>
              )}
            </div>
          </div>

          {complaint.slaState && (
            <SLARing
              slaState={complaint.slaState}
              slaDueAt={complaint.slaDueAt}
              slaWindowSeconds={complaint.slaWindowSeconds}
              slaPausedAt={complaint.slaPausedAt}
              slaFraction={complaint.slaFraction}
              size="md"
            />
          )}
        </div>

        <EscalationLadder
          currentLevel={complaint.escalationLevel ?? 0}
          finalBreached={Boolean(complaint.finalBreachAt)}
        />

        <div className="grid gap-3 border-t border-border pt-3 text-xs sm:grid-cols-2 dark:border-white/[0.08]">
          <div className="rounded-2xl bg-surface-muted px-3.5 py-2.5 dark:bg-surface-muted/50">
            <span className="font-medium text-ink-muted">
              {t('officer.wardHeadLabel', 'Ward Head')}:{' '}
            </span>
            <span className="font-semibold text-ink">
              {complaint.wardHeadName
                ? `${complaint.wardHeadName}${complaint.wardHeadDesignation ? ` (${complaint.wardHeadDesignation})` : ''}`
                : t('officer.notAssignedYet', 'Unassigned')}
            </span>
          </div>
          <div className="rounded-2xl bg-surface-muted px-3.5 py-2.5 dark:bg-surface-muted/50">
            <span className="font-medium text-ink-muted">
              {t('officer.fieldOfficerLabel', 'Field Officer')}:{' '}
            </span>
            <span className="font-semibold text-ink">
              {complaint.assignedOfficerName
                ? `${complaint.assignedOfficerName}${complaint.assignedOfficerDesignation ? ` (${complaint.assignedOfficerDesignation})` : ''}`
                : t('officer.notAssignedYet', 'Unassigned')}
            </span>
          </div>
        </div>
      </m.section>

      {(complaint.completionReport || complaint.wardReviewNote) && (
        <section className="civic-card grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
          {complaint.completionReport && (
            <div className="space-y-1">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                {t('officer.completionReportLabel', 'Field visit / completion report')}
              </h2>
              <p className="whitespace-pre-wrap break-words text-sm text-ink [overflow-wrap:anywhere]">
                {complaint.completionReport}
              </p>
            </div>
          )}
          {complaint.wardReviewNote && (
            <div className="space-y-1">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                {t('officer.wardReviewNoteLabel', 'Ward Head review update')}
              </h2>
              <p className="whitespace-pre-wrap break-words text-sm text-ink [overflow-wrap:anywhere]">
                {complaint.wardReviewNote}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Orchestrated step 3: Server-driven workflow actions */}
      <m.section
        {...ADMIN_SECTION_ENTER(2, reduce)}
        aria-labelledby="workflow-actions-heading"
        className="civic-card scroll-mt-[calc(var(--navbar-height,68px)+60px)] space-y-4 p-5 sm:p-6"
      >
        <h2 id="workflow-actions-heading" className="text-base font-semibold text-ink">
          {t('officer.workflowControls', 'Workflow actions')}
        </h2>

        {missingAfterPhoto && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-signal/50 bg-amber-bg p-3 text-xs font-medium text-amber-text"
          >
            <span>
              {t(
                'officer.missingAfterPhotoPrompt',
                'Upload at least one AFTER photo before submitting or approving resolution.'
              )}
            </span>
          </div>
        )}

        {missingReport && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-signal/50 bg-amber-bg p-3 text-xs font-medium text-amber-text"
          >
            <span>
              {t(
                'officer.missingReportPrompt',
                'Enter a field visit completion report before submitting or approving.'
              )}
            </span>
          </div>
        )}

        <textarea
          rows={3}
          maxLength={2000}
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder={t(
            'officer.remarksPlaceholder',
            'Enter field visit report, Ward Head review summary, rework feedback, public update, or remarks...'
          )}
          className="w-full rounded-[18px] border border-[var(--border)] bg-[var(--surface-2)] p-3.5 text-[15px] text-ink placeholder:text-ink-muted/65 focus:border-[var(--accent)] focus:bg-[var(--shell)] focus:outline-none focus:ring-[3px] focus:ring-[var(--accent-soft)]"
        />

        {canShowApprove && afterAttachments.length > 0 && (
          <div className="space-y-2 rounded-[18px] border border-border bg-surface-muted p-3.5 dark:border-white/[0.08]">
            <div className="text-xs font-medium text-ink-muted">
              {t('officer.visibleAfterPhotos', 'Photos visible to citizen upon approval')}
            </div>
            <div className="flex flex-wrap gap-3">
              {afterAttachments.map((att, idx) => {
                const currentSelection =
                  selectedVisibleAfterIds ?? afterAttachments.map((a) => a.id!);
                const checked = currentSelection.includes(att.id!);
                return (
                  <label
                    key={att.id}
                    className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-ink dark:border-white/[0.1]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const base =
                          selectedVisibleAfterIds ?? afterAttachments.map((a) => a.id!);
                        if (e.target.checked) {
                          setSelectedVisibleAfterIds(Array.from(new Set([...base, att.id!])));
                        } else {
                          setSelectedVisibleAfterIds(base.filter((x) => x !== att.id!));
                        }
                      }}
                    />
                    <span>AFTER #{idx + 1}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          {allowed.has('ASSIGN') && (
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                setTargetOfficerId('');
                setAssignRemarks('');
                setAssignMode('ASSIGN');
              }}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              {assignButtonLabel}
            </Button>
          )}

          {allowed.has('ACCEPT') && (
            <Button
              type="button"
              variant="primary"
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('ACCEPT')}
            >
              {t('officer.actions.accept', 'Accept')}
            </Button>
          )}

          {allowed.has('UPLOAD_AFTER_PHOTO') && (
            <label className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full border border-border-strong/75 bg-surface px-5 text-[15px] font-semibold text-ink shadow-card transition-[transform,border-color,background-color] duration-150 hover:-translate-y-0.5 hover:border-border-strong hover:bg-surface-muted active:scale-[0.97]">
              <Camera className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>
                {uploadingAfter
                  ? t('officer.uploadingAfter', 'Uploading...')
                  : t('officer.uploadAfterPhoto', 'Upload AFTER photo')}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={uploadingAfter}
                onChange={(e) => void handleAfterUpload(e.target.files)}
                className="sr-only"
              />
            </label>
          )}

          {canShowCompleteWork && (
            <Button
              type="button"
              variant="primary"
              disabled={!allowed.has('COMPLETE_WORK') || remarks.trim().length < 3}
              title={blocked.COMPLETE_WORK}
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('COMPLETE_WORK')}
            >
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              {completeWorkLabel}
            </Button>
          )}

          {canShowForwardToHead && (
            <Button
              type="button"
              variant="primary"
              disabled={!allowed.has('FORWARD_TO_HEAD') || remarks.trim().length < 3}
              title={blocked.FORWARD_TO_HEAD}
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('FORWARD_TO_HEAD')}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {t('officer.actions.forwardToHead', 'Update Department Head')}
            </Button>
          )}

          {canShowApprove && (
            <Button
              type="button"
              variant="primary"
              disabled={
                (!allowed.has('APPROVE_RESOLUTION') && !allowed.has('RESOLVE')) ||
                remarks.trim().length < 3
              }
              title={blocked.APPROVE_RESOLUTION ?? blocked.RESOLVE}
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('APPROVE_RESOLUTION')}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {t('officer.actions.approveResolution', 'Approve & resolve')}
            </Button>
          )}

          {allowed.has('RETURN_FOR_REWORK') && (
            <Button
              type="button"
              variant="secondary"
              disabled={remarks.trim().length < 3}
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('RETURN_FOR_REWORK')}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {t('officer.actions.returnForRework', 'Return for rework')}
            </Button>
          )}

          {allowed.has('PUBLISH_UPDATE') && (
            <Button
              type="button"
              variant="secondary"
              disabled={remarks.trim().length < 3}
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('PUBLISH_UPDATE')}
            >
              {t('officer.actions.publishUpdate', 'Publish citizen update')}
            </Button>
          )}

          {canShowSendInfo && (
            <Button
              type="button"
              variant="secondary"
              disabled={remarks.trim().length < 3}
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('SEND_INFO_REQUEST')}
            >
              {t('officer.actions.requestInfo', 'Request info')}
            </Button>
          )}

          {allowed.has('FLAG_NEEDS_INFO') && (
            <Button
              type="button"
              variant="secondary"
              disabled={remarks.trim().length < 3}
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('FLAG_NEEDS_INFO')}
            >
              {t('officer.actions.flagNeedsInfo', 'Flag clarification needed')}
            </Button>
          )}

          {allowed.has('REASSIGN') && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setTargetOfficerId('');
                setAssignRemarks('');
                setAssignMode('REASSIGN');
              }}
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              {t('officer.actions.reassign', 'Reassign')}
            </Button>
          )}

          {allowed.has('REJECT') && (
            <Button
              type="button"
              variant="danger"
              disabled={remarks.trim().length < 3}
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('REJECT')}
            >
              {t('officer.actions.reject', 'Reject')}
            </Button>
          )}
        </div>
      </m.section>

      {/* Orchestrated step 4: Location (left) & Description + Meta + Photos (right), align-items: start so cards fit their content */}
      <m.div
        {...ADMIN_SECTION_ENTER(3, reduce)}
        className="grid items-start gap-7 lg:grid-cols-2"
      >
        {/* Location Card */}
        <section
          aria-labelledby="officer-location-heading"
          className="civic-card scroll-mt-[calc(var(--navbar-height,68px)+60px)] space-y-4 p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="h-4.5 w-4.5 text-[var(--accent)]" aria-hidden="true" />
              <h2 id="officer-location-heading" className="text-base font-semibold text-ink">
                {t('report.steps.location', 'Location')}
              </h2>
            </div>
            {typeof complaint.accuracyMeters === 'number' && (
              <span className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 font-ticket text-[11px] font-semibold text-ink-muted dark:border-white/[0.1]">
                ±{Math.round(complaint.accuracyMeters)} m
              </span>
            )}
          </div>

          {hasCoords && (
            <Suspense fallback={<Skeleton className="h-[300px] w-full rounded-[20px]" />}>
              <ReportLocationMap
                latitude={complaint.latitude!}
                longitude={complaint.longitude!}
                accuracyMeters={complaint.accuracyMeters}
                interactive={false}
                showControls
                heightClassName="h-[300px]"
              />
            </Suspense>
          )}

          <div className="space-y-3">
            {rawAddress && (
              <div className="space-y-1.5">
                <div className="flex items-start gap-2 text-sm text-ink">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted"
                    aria-hidden="true"
                  />
                  <p
                    className={`min-w-0 break-words leading-relaxed [overflow-wrap:anywhere] ${
                      isLongAddress && !addressExpanded ? 'line-clamp-3' : ''
                    }`}
                  >
                    {rawAddress}
                  </p>
                </div>
                {isLongAddress && (
                  <button
                    type="button"
                    onClick={() => setAddressExpanded((e) => !e)}
                    className="inline-flex items-center gap-1 pl-6 text-xs font-semibold text-[var(--accent-solid)] hover:underline"
                  >
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-200 ${
                        addressExpanded ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span>
                      {addressExpanded
                        ? t('common.showLess', 'Show less')
                        : t('common.showMore', 'Show more')}
                    </span>
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {rawAddress && (
                <button
                  type="button"
                  onClick={() => void handleCopyText(rawAddress, 'addr')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-medium text-ink transition-colors hover:border-border-strong dark:border-white/[0.1]"
                >
                  {copiedAddr ? (
                    <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                  )}
                  <span>{t('officer.copyAddress', 'Copy address')}</span>
                </button>
              )}

              {coordsDisplay && (
                <button
                  type="button"
                  onClick={() => void handleCopyText(coordsDisplay, 'coords')}
                  aria-label={t('report.copyCoordinatesAria', 'Copy coordinates')}
                  title={t('common.copy', 'Copy')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1 font-ticket text-xs font-medium text-ink-muted transition-colors hover:border-border-strong hover:text-ink dark:border-white/[0.1]"
                >
                  <span>{coordsDisplay}</span>
                  {copiedCoords ? (
                    <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              )}

              {googleMapsUrl && (
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--shell)] px-3 py-1 text-xs font-semibold text-[var(--accent-solid)] transition-colors hover:border-[var(--accent)]/50"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('officer.openInMaps', 'Open in Google Maps')}</span>
                </a>
              )}

              {googleDirectionsUrl && (
                <a
                  href={googleDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-ink transition-colors hover:border-border-strong dark:border-white/[0.1]"
                >
                  <Navigation className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  <span>{t('officer.getDirections', 'Get directions')}</span>
                </a>
              )}
            </div>
          </div>
        </section>

        {/* Description & Structured Details Card */}
        <section
          aria-labelledby="officer-description-heading"
          className="civic-card scroll-mt-[calc(var(--navbar-height,68px)+60px)] space-y-5 p-5 sm:p-6"
        >
          <div className="flex items-center gap-2">
            <FileText className="h-4.5 w-4.5 text-[var(--accent)]" aria-hidden="true" />
            <h2 id="officer-description-heading" className="text-base font-semibold text-ink">
              {t('detail.descriptionHeading', 'Description')}
            </h2>
          </div>

          <div className="space-y-2">
            <p
              className={`max-w-[70ch] whitespace-pre-wrap break-words text-base leading-[1.6] text-ink [overflow-wrap:anywhere] ${
                isLongDescription && !descExpanded ? 'line-clamp-6' : ''
              }`}
            >
              {rawDescription || t('detail.noDescription', 'No description recorded.')}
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

          {/* Tidy metadata summary using existing fields only */}
          <dl className="grid grid-cols-1 gap-3 border-t border-border/70 pt-4 text-xs sm:grid-cols-2 dark:border-white/[0.08]">
            {complaint.priority && (
              <div className="space-y-0.5">
                <dt className="flex items-center gap-1 text-ink-muted">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('citizen.priority', 'Priority')}</span>
                </dt>
                <dd className="font-semibold text-ink">{complaint.priority}</dd>
              </div>
            )}
            {complaint.categoryName && (
              <div className="space-y-0.5">
                <dt className="flex items-center gap-1 text-ink-muted">
                  <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('citizen.category', 'Category')}</span>
                </dt>
                <dd className="break-words font-semibold text-ink">{complaint.categoryName}</dd>
              </div>
            )}
            <div className="space-y-0.5">
              <dt className="flex items-center gap-1 text-ink-muted">
                <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('officer.reporterLabel', 'Reporter')}</span>
              </dt>
              <dd className="font-semibold text-ink">
                {complaint.anonymous
                  ? t('detail.anonymous', 'Anonymous citizen')
                  : (complaint.citizenDisplayName ?? t('officer.citizenLabel', 'Citizen'))}
              </dd>
            </div>
            {complaint.createdAt && (
              <div className="space-y-0.5">
                <dt className="flex items-center gap-1 text-ink-muted">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('detail.submittedAt', 'Submitted')}</span>
                </dt>
                <dd className="font-semibold text-ink">
                  <time dateTime={complaint.createdAt}>
                    {new Date(complaint.createdAt).toLocaleString()}
                  </time>
                </dd>
              </div>
            )}
          </dl>

          {id && (
            <div className="space-y-2 border-t border-border/70 pt-4 dark:border-white/[0.08]">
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
      </m.div>

      {/* Orchestrated step 5: Comments (PUBLIC + INTERNAL) */}
      <m.section
        {...ADMIN_SECTION_ENTER(4, reduce)}
        aria-labelledby="officer-comments-heading"
        className="civic-card scroll-mt-[calc(var(--navbar-height,68px)+60px)] space-y-5 p-5 sm:p-6"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4.5 w-4.5 text-[var(--accent)]" aria-hidden="true" />
            <h2 id="officer-comments-heading" className="text-base font-semibold text-ink">
              {t('detail.commentsHeading', 'Comments')}
            </h2>
          </div>
          {(complaint.comments ?? []).length > 0 && (
            <span className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 font-ticket text-[11px] font-semibold text-ink-muted dark:border-white/[0.08]">
              {complaint.comments!.length}
            </span>
          )}
        </div>

        <div aria-live="polite" className="space-y-3">
          {(complaint.comments ?? []).length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-[18px] border border-dashed border-border-strong bg-surface-muted px-5 py-8 text-center dark:border-white/[0.12]">
              <MessageSquare className="h-6 w-6 text-ink-muted" aria-hidden="true" />
              <p className="text-sm text-ink-muted">
                {t(
                  'officer.noCommentsYet',
                  'No comments yet. Post a public reply or leave an internal note.'
                )}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {(complaint.comments ?? []).map((c) => {
                const isInternal = c.visibility === 'INTERNAL';
                const roleLower = (c.authorRoleLabel ?? '').toLowerCase();
                const isCitizenAuthor = roleLower.includes('citizen');
                const alignRight = !isCitizenAuthor && !isInternal;
                const fullDate = c.createdAt ? new Date(c.createdAt).toLocaleString() : undefined;

                return (
                  <m.li
                    key={c.id}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: MOTION_EASE_OUT }}
                    className={`flex ${alignRight ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] space-y-1.5 rounded-[18px] border p-3.5 sm:max-w-[78%] ${
                        isInternal
                          ? 'border-amber-signal/45 bg-amber-bg/55 dark:border-amber-signal/35 dark:bg-amber-bg/25'
                          : alignRight
                            ? 'border-[var(--accent)]/30 bg-[var(--accent-soft)]'
                            : 'border-[var(--border)] bg-[var(--surface-2)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
                        <span className="inline-flex flex-wrap items-center gap-1.5 font-semibold text-ink">
                          <span>{toSentenceCaseRole(c.authorRoleLabel)}</span>
                          {isInternal && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-signal/45 bg-surface px-2 py-0.5 text-[11px] font-semibold text-amber-text">
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              <span>{t('officer.internalChip', 'Internal')}</span>
                            </span>
                          )}
                        </span>
                        {c.createdAt && (
                          <time dateTime={c.createdAt} title={fullDate}>
                            {formatRelativeTime(c.createdAt, nowMs)}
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

        {(canPublicComment || canInternalNote) && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (activeCommentDraft.trim()) commentMutation.mutate();
            }}
            className={`space-y-3 rounded-[20px] border p-4 transition-colors duration-200 ${
              isInternalMode
                ? 'border-amber-signal/45 bg-amber-bg/35 dark:border-amber-signal/35 dark:bg-amber-bg/15'
                : 'border-border bg-surface-muted/50 dark:border-white/[0.08]'
            }`}
          >
            {visibilityOptions.length > 1 && (
              <div className="max-w-xs">
                <SegmentedControl<'PUBLIC' | 'INTERNAL'>
                  ariaLabel={t('officer.commentVisibilityLabel', 'Comment visibility')}
                  value={commentVis}
                  options={visibilityOptions}
                  onChange={setCommentVis}
                />
              </div>
            )}

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1.5">
                <div className="relative flex items-start">
                  {isInternalMode && (
                    <Lock
                      className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-amber-text"
                      aria-hidden="true"
                    />
                  )}
                  <textarea
                    ref={composerRef}
                    rows={1}
                    maxLength={1000}
                    value={activeCommentDraft}
                    onChange={(e) =>
                      setCommentDrafts((prev) => ({
                        ...prev,
                        [commentVis]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && activeCommentDraft.trim()) {
                        e.preventDefault();
                        commentMutation.mutate();
                      }
                    }}
                    placeholder={
                      isInternalMode
                        ? t('officer.internalPlaceholder', 'Add an internal note…')
                        : t('detail.commentPlaceholder', 'Add a public comment…')
                    }
                    className={`min-h-[48px] w-full resize-none rounded-[20px] border py-3 pr-4 text-[15px] text-ink placeholder:text-ink-muted/65 transition-[border-color,box-shadow,background-color] duration-150 focus:outline-none focus:ring-[3px] ${
                      isInternalMode ? 'pl-10' : 'pl-4'
                    } ${
                      isInternalMode
                        ? 'border-amber-signal/55 bg-[var(--shell)] focus:border-amber-signal focus:ring-amber-signal/35'
                        : 'border-[var(--border)] bg-[var(--surface-2)] focus:border-[var(--accent)] focus:bg-[var(--shell)] focus:ring-[var(--accent-soft)]'
                    }`}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 px-2 text-xs text-ink-muted">
                  <span className={isInternalMode ? 'font-medium text-amber-text' : undefined}>
                    {isInternalMode
                      ? t('officer.internalHelper', 'Only officers can see this.')
                      : t('officer.publicHelper', 'The citizen will see this.')}
                  </span>
                  <span className="font-ticket text-[11px]">{activeCommentDraft.length}/1000</span>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={!activeCommentDraft.trim()}
                title={
                  !activeCommentDraft.trim()
                    ? t('detail.writeCommentToPost', 'Write a comment to post')
                    : undefined
                }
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
      </m.section>

      {/* Orchestrated step 6: Activity Timeline */}
      <m.section
        {...ADMIN_SECTION_ENTER(5, reduce)}
        aria-labelledby="officer-timeline-heading"
        className="civic-card scroll-mt-[calc(var(--navbar-height,68px)+60px)] p-5 sm:p-6"
      >
        <h2 id="officer-timeline-heading" className="mb-4 text-base font-semibold text-ink">
          {t('detail.timelineHeading', 'Activity timeline')}
        </h2>
        <Timeline items={timelineItems} />
      </m.section>

      {/* Assign / Reassign Dialog */}
      <Dialog
        open={Boolean(assignMode)}
        onOpenChange={(open) => {
          if (!open) setAssignMode(null);
        }}
        title={
          assignMode === 'ASSIGN'
            ? assignButtonLabel
            : t('officer.actions.reassign', 'Reassign complaint')
        }
        description={complaint.ticketNo}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!targetOfficerId) return;
            if (assignMode === 'REASSIGN' && assignRemarks.trim().length < 3) return;
            assignMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1.5 block text-xs font-semibold tracking-wide text-ink-muted">
              {t('officer.selectCandidate', 'Select eligible officer')}
            </label>
            <select
              required
              value={targetOfficerId}
              onChange={(e) => setTargetOfficerId(e.target.value)}
              className="civic-select"
            >
              <option value="">{t('officer.chooseOfficer', 'Choose an officer...')}</option>
              {(candidates ?? []).map((cand) => {
                const roleTag =
                  cand.level === 1
                    ? t('sla.levels.L1', 'Ward Head')
                    : t('sla.levels.L0', 'Field Officer');
                const wardTag = cand.wardName ? ` · ${cand.wardName}` : '';
                const matchTag = cand.wardMatch
                  ? ` [${t('officer.wardMatchBadge', 'Ward match')}]`
                  : '';
                return (
                  <option key={cand.id} value={cand.id}>
                    {cand.displayName} ({roleTag} · L{cand.level}
                    {wardTag}
                    {matchTag}, {cand.openComplaintCount ?? 0} open)
                  </option>
                );
              })}
            </select>
          </div>
          <textarea
            rows={2}
            required={assignMode === 'REASSIGN'}
            minLength={assignMode === 'REASSIGN' ? 3 : undefined}
            maxLength={1000}
            value={assignRemarks}
            onChange={(e) => setAssignRemarks(e.target.value)}
            placeholder={
              assignMode === 'ASSIGN'
                ? t('officer.assignReasonPlaceholder', 'Optional delegation instructions...')
                : t('officer.reassignRemarksPlaceholder', 'Reason for reassignment...')
            }
            className="w-full rounded-[18px] border border-[var(--border)] bg-[var(--surface-2)] p-3.5 text-[15px] text-ink focus:border-[var(--accent)] focus:bg-[var(--shell)] focus:outline-none focus:ring-[3px] focus:ring-[var(--accent-soft)]"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setAssignMode(null)}>
              {t('common.back', 'Back')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={
                !targetOfficerId || (assignMode === 'REASSIGN' && assignRemarks.trim().length < 3)
              }
              loading={assignMutation.isPending}
            >
              {assignMode === 'ASSIGN'
                ? t('officer.actions.assign', 'Assign')
                : t('officer.actions.reassign', 'Reassign')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};
export default OfficerWorkspacePage;
