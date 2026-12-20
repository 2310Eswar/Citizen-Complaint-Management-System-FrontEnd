import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  FilePlus2,
  FolderOpen,
  Link2,
  Loader2,
  MapPin,
  RotateCcw,
  Search,
  SearchX,
  Tag,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { typedApi } from '@/api/typedApi';
import { useLiveQueue } from '@/hooks/useLiveQueries';
import { syncServerClock } from '@/hooks/useServerClock';
import { useAuth } from '@/context/AuthContext';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SLARing } from '@/components/ui/SLARing';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { HeroPanel } from '@/components/ui/HeroPanel';
import { StatTile } from '@/components/ui/StatTile';
import { AuthBlobImage } from '@/components/ui/AuthBlobImage';
import {
  ADMIN_SECTION_ENTER,
  MOTION_DURATIONS,
  MOTION_EASE_OUT,
  citizenCardDelay,
} from '@/tokens/motion';
import type { ComplaintStatus } from '@/types';

const ALL_STATUS = '__ALL__';

const STATUS_OPTIONS: Array<{ value: '' | ComplaintStatus; labelKey: string }> = [
  { value: '', labelKey: 'citizen.allStatuses' },
  { value: 'SUBMITTED', labelKey: 'status.SUBMITTED' },
  { value: 'ASSIGNED', labelKey: 'status.ASSIGNED' },
  { value: 'IN_PROGRESS', labelKey: 'status.IN_PROGRESS' },
  { value: 'AWAITING_INFO', labelKey: 'status.AWAITING_INFO' },
  { value: 'ESCALATED', labelKey: 'status.ESCALATED' },
  { value: 'RESOLVED', labelKey: 'status.RESOLVED' },
  { value: 'CLOSED', labelKey: 'status.CLOSED' },
  { value: 'REOPENED', labelKey: 'status.REOPENED' },
  { value: 'REJECTED', labelKey: 'status.REJECTED' },
];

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

export const CitizenComplaintsPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const reduce = Boolean(useReducedMotion());

  const [status, setStatus] = useState<'' | ComplaintStatus>('');
  const [ticketInput, setTicketInput] = useState('');
  const [ticketSearch, setTicketSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [sortBy, setSortBy] = useState<'createdAt' | 'slaDueAt' | 'updatedAt'>('createdAt');
  const [direction, setDirection] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(0);
  const [copiedTicket, setCopiedTicket] = useState<string | null>(null);

  // Press "/" outside form fields to jump to ticket search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const { data, isLoading, isFetching, isError, refetch } = useLiveQueue(
    ['citizen-complaints', user?.id ?? null, { status, ticketSearch, sortBy, direction, page }],
    async () => {
      const res = await typedApi.getWithMeta('/api/complaints', {
        query: {
          status: status || undefined,
          ticketNo: ticketSearch || undefined,
          page,
          size: 10,
          sortBy,
          direction,
        },
      });
      syncServerClock(res.serverDateHeader);
      return res.data;
    }
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    setTicketSearch(ticketInput.trim());
  };

  const resetAllFilters = () => {
    setTicketInput('');
    setTicketSearch('');
    setStatus('');
    setSortBy('createdAt');
    setDirection('desc');
    setPage(0);
  };

  const handleCopyTicket = async (
    e: React.MouseEvent,
    ticketNo: string | undefined
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (!ticketNo) return;
    try {
      await navigator.clipboard?.writeText(ticketNo);
      setCopiedTicket(ticketNo);
      toast.success(t('common.copied', 'Copied'));
      window.setTimeout(
        () => setCopiedTicket((prev) => (prev === ticketNo ? null : prev)),
        1500
      );
    } catch {
      toast.error(t('errors.generic', 'Unable to copy'));
    }
  };

  const statusSelectOptions = useMemo(
    () =>
      STATUS_OPTIONS.map((opt) => ({
        value: opt.value || ALL_STATUS,
        label: opt.value ? t(opt.labelKey) : t(opt.labelKey, 'All statuses'),
      })),
    [t]
  );

  const sortByOptions = useMemo(
    () => [
      { value: 'createdAt', label: t('citizen.sortNewest', 'Date filed') },
      { value: 'slaDueAt', label: t('citizen.sortSlaDue', 'SLA deadline') },
      { value: 'updatedAt', label: t('citizen.sortUpdated', 'Last updated') },
    ],
    [t]
  );

  const directionOptions = useMemo(
    () => [
      { value: 'desc', label: t('citizen.dirDesc', 'Descending') },
      { value: 'asc', label: t('citizen.dirAsc', 'Ascending') },
    ],
    [t]
  );

  const items = data?.content ?? [];
  const totalPages = data?.totalPages ?? 0;
  const hasFilterChips = Boolean(ticketSearch || status);
  // Stagger key resets cleanly on filter, sort, or page transitions (capped at 8 cards, 40ms step)
  const listEpoch = `${status}-${ticketSearch}-${sortBy}-${direction}-${page}`;

  const activeCount = items.filter(
    (it) => it.status !== 'RESOLVED' && it.status !== 'CLOSED' && it.status !== 'REJECTED'
  ).length;
  const resolvedCount = items.filter(
    (it) => it.status === 'RESOLVED' || it.status === 'CLOSED'
  ).length;

  return (
    <div className="mx-auto max-w-5xl space-y-6 py-4 sm:space-y-7 sm:py-6">
      {/* Orchestrated step 1: Pale-aqua Hero Panel */}
      <m.div {...ADMIN_SECTION_ENTER(0, reduce)}>
        <HeroPanel
          tagline={t('nav.citizenPortal', 'Citizen portal')}
          title={t('citizen.myComplaintsTitle', 'My complaints')}
          subtitle={t('portal.welcome', { name: user?.fullName ?? '' })}
          showCivicTiles
          actions={
            <Link to="/citizen/report" className="w-full sm:w-auto">
              <Button
                variant="primary"
                size="md"
                data-testid="report-issue-cta"
                leftIcon={
                  <FilePlus2
                    className="h-4 w-4 transition-transform duration-150 group-hover/cta:rotate-12 motion-reduce:transform-none"
                    aria-hidden="true"
                  />
                }
                className="civic-btn-shine group/cta w-full sm:w-auto"
              >
                {t('citizen.reportIssueCta', 'Report an issue')}
              </Button>
            </Link>
          }
        />
      </m.div>

      {items.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatTile
            label={t('citizen.totalStat', 'Total reports')}
            value={data?.totalElements ?? items.length}
            tone="sky"
            icon={<FolderOpen className="h-5 w-5" aria-hidden="true" />}
          />
          <StatTile
            label={t('citizen.activeStat', 'In progress')}
            value={activeCount}
            tone="coral"
            icon={<Clock className="h-5 w-5" aria-hidden="true" />}
          />
          <StatTile
            label={t('citizen.resolvedStat', 'Resolved')}
            value={resolvedCount}
            tone="mint"
            icon={<Check className="h-5 w-5" aria-hidden="true" />}
          />
        </div>
      )}

      {/* Orchestrated step 2: Unified Filter Card + Active Chips */}
      <m.div {...ADMIN_SECTION_ENTER(1, reduce)} className="space-y-3">
        <section
          aria-label={t('citizen.filterComplaints', 'Filter complaints')}
          className="civic-card grid gap-3 p-4 sm:grid-cols-12 sm:items-end"
        >
          <form onSubmit={handleSearchSubmit} className="flex items-end gap-2 sm:col-span-5">
            <div className="min-w-0 flex-1 space-y-1.5">
              <label
                htmlFor="ticket-search"
                className="block text-xs font-semibold tracking-wide text-ink-muted"
              >
                {t('citizen.searchTicketLabel', 'Ticket')}
              </label>
              <div className="relative flex min-h-[48px] items-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 transition-[border-color,box-shadow,background-color] duration-200 hover:border-border-strong focus-within:border-[var(--accent)] focus-within:bg-[var(--shell)] focus-within:ring-[3px] focus-within:ring-[var(--accent-soft)]">
                <Search className="mr-2.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  id="ticket-search"
                  type="text"
                  value={ticketInput}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setSearchFocused(false)}
                  onChange={(e) => setTicketInput(e.target.value)}
                  placeholder={t('citizen.searchTicketPlaceholder', 'Search ticket (e.g. CMP-2026-)')}
                  className="w-full bg-transparent py-2 text-[15px] text-ink placeholder:text-ink-muted/65 focus:outline-none"
                />
                {ticketInput.length > 0 ? (
                  <button
                    type="button"
                    aria-label={t('common.clear', 'Clear search')}
                    onClick={() => {
                      setTicketInput('');
                      setTicketSearch('');
                      setPage(0);
                      searchInputRef.current?.focus();
                    }}
                    className="ml-1.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  !searchFocused && (
                    <kbd
                      aria-hidden="true"
                      className="ml-2 hidden shrink-0 rounded-full border border-border bg-surface-muted/80 px-2 py-0.5 font-ticket text-[10px] font-semibold text-ink-muted sm:inline-block"
                    >
                      /
                    </kbd>
                  )
                )}
              </div>
            </div>
            <Button
              type="submit"
              variant="secondary"
              aria-label={t('common.search', 'Search')}
              className="!h-12 !w-12 !min-h-[48px] !px-0 shrink-0"
            >
              {isFetching && !isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
              ) : (
                <Search className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </form>

          {/* Responsive filter grid on mobile (<640px), 12-col grid on sm+ */}
          <div className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-2 sm:contents">
            <div className="min-w-0 min-[440px]:col-span-2 sm:col-span-3">
              <Select
                id="citizen-status-filter"
                label={t('citizen.filterStatusLabel', 'Status')}
                value={status || ALL_STATUS}
                onValueChange={(v) => {
                  setPage(0);
                  setStatus(v === ALL_STATUS ? '' : (v as ComplaintStatus));
                }}
                options={statusSelectOptions}
              />
            </div>

            <div className="min-w-0 sm:col-span-2">
              <Select
                id="citizen-sort-by"
                label={t('citizen.sortByLabel', 'Sort by')}
                value={sortBy}
                onValueChange={(v) => {
                  setPage(0);
                  setSortBy(v as 'createdAt' | 'slaDueAt' | 'updatedAt');
                }}
                options={sortByOptions}
              />
            </div>

            <div className="min-w-0 sm:col-span-2">
              <Select
                id="citizen-sort-direction"
                label={t('citizen.sortDirectionLabel', 'Order')}
                value={direction}
                onValueChange={(v) => {
                  setPage(0);
                  setDirection(v as 'desc' | 'asc');
                }}
                options={directionOptions}
              />
            </div>
          </div>
        </section>

        {/* Active removable filter chips */}
        <AnimatePresence>
          {hasFilterChips && (
            <m.div
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: MOTION_EASE_OUT }}
              className="flex flex-wrap items-center gap-2 px-1"
            >
              {ticketSearch && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-ink shadow-xs dark:border-white/[0.08]">
                  <span className="text-ink-muted">{t('citizen.searchTicketLabel', 'Ticket')}:</span>
                  <span className="font-ticket font-semibold">{ticketSearch}</span>
                  <button
                    type="button"
                    aria-label={t('common.removeFilter', 'Remove ticket filter')}
                    onClick={() => {
                      setTicketInput('');
                      setTicketSearch('');
                      setPage(0);
                    }}
                    className="inline-flex h-4 w-4 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              )}
              {status && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-ink shadow-xs dark:border-white/[0.08]">
                  <span className="text-ink-muted">{t('citizen.filterStatusLabel', 'Status')}:</span>
                  <span className="font-semibold">{t(`status.${status}`, status)}</span>
                  <button
                    type="button"
                    aria-label={t('common.removeFilter', 'Remove status filter')}
                    onClick={() => {
                      setStatus('');
                      setPage(0);
                    }}
                    className="inline-flex h-4 w-4 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-xs font-semibold text-[var(--accent-solid)] transition-colors hover:underline"
              >
                {t('common.clearAll', 'Clear all')}
              </button>
            </m.div>
          )}
        </AnimatePresence>
      </m.div>

      {/* Orchestrated step 3: Complaint Cards / Skeleton / Empty states */}
      <m.div {...ADMIN_SECTION_ENTER(2, reduce)}>
        {isLoading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="civic-card flex flex-wrap items-center justify-between gap-4 p-5"
              >
                <div className="flex-1 space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <Skeleton className="h-5 w-36" />
                    <Skeleton className="h-5 w-24" />
                  </div>
                  <Skeleton className="h-5 w-52" />
                  <Skeleton className="h-4 w-72 max-w-full" />
                </div>
                <div className="flex items-center gap-3">
                  <Skeleton className="h-11 w-11 rounded-full" />
                  <Skeleton className="h-9 w-9 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-[24px] border border-crimson/40 bg-crimson-bg p-6 text-center shadow-card">
            <p className="text-sm font-medium text-crimson">
              {t('errors.generic', 'Something went wrong. Try again.')}
            </p>
            <Button type="button" variant="secondary" className="mt-3" onClick={() => void refetch()}>
              {t('common.retry', 'Retry')}
            </Button>
          </div>
        ) : items.length === 0 ? (
          hasFilterChips ? (
            <div className="civic-card p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface-muted/70 text-ink-muted">
                <SearchX className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-ink">
                {t('citizen.noFilterMatches', 'No complaints match your filters')}
              </h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">
                {t(
                  'citizen.noFilterMatchesHint',
                  'Try clearing your ticket search or status filter to view all complaints.'
                )}
              </p>
              <div className="mt-5">
                <Button type="button" variant="secondary" onClick={resetAllFilters}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  {t('common.resetFilters', 'Clear filters')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="civic-card p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand">
                <FolderOpen className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-ink">
                {t('citizen.emptyTitle', 'No complaints yet')}
              </h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">
                {t(
                  'citizen.emptySubtitle',
                  'Report a streetlight outage, pothole, or sanitation issue in your ward to track its resolution.'
                )}
              </p>
              <div className="mt-5">
                <Link to="/citizen/report">
                  <Button variant="primary">
                    <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                    {t('citizen.emptyCta', 'File your first report')}
                  </Button>
                </Link>
              </div>
            </div>
          )
        ) : (
          <div className="space-y-4">
            <ul className="space-y-3">
              {items.map((item, idx) => {
                const statusLabelText = item.status
                  ? t(`status.${item.status}`, item.status)
                  : '';
                const cardAriaLabel = [
                  `Complaint ${item.ticketNo ?? ''}`,
                  item.categoryName,
                  statusLabelText,
                ]
                  .filter(Boolean)
                  .join(', ');
                const isCopied = copiedTicket === item.ticketNo;
                const fullUpdatedDate = item.updatedAt
                  ? new Date(item.updatedAt).toLocaleString()
                  : undefined;

                return (
                  // Cards stagger-fade in (40ms apart, max 8) on load, filter, and sort updates
                  <m.li
                    key={`${item.id}-${listEpoch}`}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: MOTION_DURATIONS.normal,
                      ease: MOTION_EASE_OUT,
                      delay: reduce ? 0 : citizenCardDelay(idx),
                    }}
                  >
                    <article className="civic-card group relative p-5 transition-[transform,border-color,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:border-[var(--glass-border-strong)] hover:shadow-[var(--glass-shadow-hover)] motion-reduce:hover:translate-y-0">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex min-w-0 flex-1 items-start gap-3.5">
                          {/* Image thumbnail or category glass preview */}
                          <div className="hidden shrink-0 xs:block">
                            {item.id && item.thumbnailAttachmentId ? (
                              <AuthBlobImage
                                complaintId={item.id}
                                attachmentId={item.thumbnailAttachmentId}
                                alt={item.categoryName ?? item.ticketNo ?? 'Complaint photo'}
                                allowEnlarge={false}
                                className="h-16 w-16 aspect-square rounded-2xl border border-[var(--glass-border-strong)] object-cover"
                              />
                            ) : (
                              <div
                                aria-hidden="true"
                                className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--glass-border-strong)] bg-gradient-to-br from-[#4f8cff]/18 via-[#22d3c5]/14 to-[#8b5cf6]/18 text-[var(--accent-solid)] backdrop-blur-sm"
                              >
                                <FolderOpen className="h-6 w-6" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="inline-flex items-center gap-1.5">
                              <Link
                                to={`/citizen/complaints/${item.id}`}
                                aria-label={cardAriaLabel}
                                title={
                                  item.slaDueAt
                                    ? `${t('sla.deadlineLabel', 'SLA deadline')}: ${new Date(item.slaDueAt).toLocaleString()}`
                                    : undefined
                                }
                                className="font-ticket text-sm font-bold text-ink after:absolute after:inset-0 after:rounded-[24px] after:content-[''] focus-visible:outline-none"
                              >
                                {item.ticketNo}
                              </Link>
                              {item.ticketNo && (
                                <button
                                  type="button"
                                  aria-label={t('citizen.copyTicketAria', 'Copy ticket ID {{ticket}}', {
                                    ticket: item.ticketNo,
                                  })}
                                  title={t('common.copy', 'Copy')}
                                  onClick={(e) => void handleCopyTicket(e, item.ticketNo)}
                                  className="relative z-10 inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-muted opacity-0 transition-[opacity,background-color,color] duration-150 hover:bg-surface-muted hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 max-sm:opacity-100"
                                >
                                  {isCopied ? (
                                    <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                </button>
                              )}
                            </span>

                            {item.status && <StatusBadge status={item.status} />}

                            {item.merged && item.parentTicketNo && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                                <Link2 className="h-3 w-3" aria-hidden="true" />
                                <span>
                                  {t('citizen.mergedInto', 'Linked to {{ticket}}', {
                                    ticket: item.parentTicketNo,
                                  })}
                                </span>
                              </span>
                            )}
                          </div>

                          <div className="text-[15px] font-semibold text-ink">
                            {item.categoryName}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-muted">
                            {item.wardName && (
                              <span className="inline-flex items-center gap-1.5">
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-ink-muted/80" aria-hidden="true" />
                                <span>{item.wardName}</span>
                              </span>
                            )}
                            {item.departmentName && (
                              <span className="inline-flex items-center gap-1.5">
                                <Building2 className="h-3.5 w-3.5 shrink-0 text-ink-muted/80" aria-hidden="true" />
                                <span>{item.departmentName}</span>
                              </span>
                            )}
                            {!item.departmentName && item.categoryName && (
                              <span className="inline-flex items-center gap-1.5">
                                <Tag className="h-3.5 w-3.5 shrink-0 text-ink-muted/80" aria-hidden="true" />
                                <span>{item.categoryName}</span>
                              </span>
                            )}
                            {item.updatedAt && (
                              <time
                                dateTime={item.updatedAt}
                                title={fullUpdatedDate}
                                className="relative z-10 inline-flex items-center gap-1.5"
                              >
                                <Clock className="h-3.5 w-3.5 shrink-0 text-ink-muted/80" aria-hidden="true" />
                                <span>
                                  {t('citizen.updatedPrefix', 'Updated')}{' '}
                                  {formatRelativeTime(item.updatedAt)}
                                </span>
                              </time>
                            )}
                          </div>
                          </div>
                        </div>

                        <div className="flex w-full items-center justify-between gap-3.5 border-t border-border/60 pt-3 sm:w-auto sm:justify-end sm:border-t-0 sm:pt-0 dark:border-white/[0.06]">
                          {item.slaState && (
                            <SLARing
                              slaState={item.slaState}
                              slaDueAt={item.slaDueAt}
                              slaWindowSeconds={item.slaWindowSeconds}
                              slaFraction={item.slaFraction}
                              size="sm"
                            />
                          )}
                          <span
                            aria-hidden="true"
                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-[var(--surface-2)] text-ink-muted transition-[transform,background-color,border-color,color] duration-150 group-hover:border-[var(--accent)]/45 group-hover:bg-[var(--accent-soft)] group-hover:text-[var(--accent-solid)]"
                          >
                            <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1 motion-reduce:transform-none" />
                          </span>
                        </div>
                      </div>
                    </article>
                  </m.li>
                );
              })}
            </ul>

            {totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={data?.first}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="max-sm:px-3"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  {t('common.previous', 'Previous')}
                </Button>
                <span className="rounded-full border border-border bg-surface/80 px-3 py-1 font-ticket text-xs text-ink-muted dark:border-white/[0.08]">
                  {t('common.pageOf', 'Page {{page}} of {{total}}', {
                    page: page + 1,
                    total: totalPages,
                  })}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={data?.last}
                  onClick={() => setPage((p) => p + 1)}
                  className="max-sm:px-3"
                >
                  {t('common.next', 'Next')}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            )}
          </div>
        )}
      </m.div>
    </div>
  );
};
export default CitizenComplaintsPage;
