import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  FileText,
  Filter,
  Loader2,
  MapPin,
  Paperclip,
  Search,
  Shield,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { typedApi, type Schemas } from '@/api/typedApi';
import { useAuth } from '@/context/AuthContext';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import { useLiveQueue } from '@/hooks/useLiveQueries';
import { syncServerClock } from '@/hooks/useServerClock';
import { parseApiError } from '@/utils/apiError';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SLARing } from '@/components/ui/SLARing';
import { EscalationLadder } from '@/components/ui/EscalationLadder';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Dialog } from '@/components/ui/Dialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { OfficerSlaPanel } from '@/components/officer/OfficerSlaPanel';
import { PriorityChip } from '@/components/officer/PriorityChip';
import {
  ADMIN_SECTION_ENTER,
  CITIZEN_STAGGER_MAX_CARDS,
  MOTION_DURATIONS,
  MOTION_EASE_OUT,
} from '@/tokens/motion';
import type { ComplaintStatus } from '@/types';

type PriorityType = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

const ALL_SENTINEL = '__ALL__';

export const OfficerQueuePage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const reduce = Boolean(useReducedMotion());
  const { data: publicSettings } = usePublicSettings();
  const queryClient = useQueryClient();

  const [ticketInput, setTicketInput] = useState('');
  const [ticketNo, setTicketNo] = useState('');
  const [status, setStatus] = useState<'' | ComplaintStatus>('');
  const [priority, setPriority] = useState<'' | PriorityType>('');
  const [wardId, setWardId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [escalationLevel, setEscalationLevel] = useState<string>('');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'mine' | 'unassigned'>('all');
  const [page, setPage] = useState(0);

  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [devBannerDismissed, setDevBannerDismissed] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [updatedBannerVisible, setUpdatedBannerVisible] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const queueListRef = useRef<HTMLUListElement | null>(null);
  const seenVersionRef = useRef<Map<string, string>>(new Map());
  const [freshItemIds, setFreshItemIds] = useState<Set<string>>(new Set());

  const [quickDialog, setQuickDialog] = useState<{
    action: 'REQUEST_INFO' | 'RESOLVE' | 'FORWARD_TO_HEAD';
    item: Schemas['OfficerQueueItemDto'];
  } | null>(null);
  const [dialogText, setDialogText] = useState('');

  const officerLevel = user?.level ?? 0;

  // Press '/' outside text inputs to jump straight to Ticket search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const { data: wards } = useQuery({
    queryKey: ['wards-lookup'],
    queryFn: () => typedApi.get('/api/wards'),
    staleTime: 5 * 60_000,
  });

  const { data: categories } = useQuery({
    queryKey: ['categories-active'],
    queryFn: () => typedApi.get('/api/categories'),
    staleTime: 5 * 60_000,
  });

  const { data: summary } = useLiveQueue(
    ['officer-dashboard-summary', user?.id ?? null],
    async () => {
      const res = await typedApi.getWithMeta('/api/officer/dashboard-summary');
      syncServerClock(res.serverDateHeader ?? res.data.serverTime ?? null);
      return res.data;
    },
    { intervalMs: 25_000 }
  );

  const {
    data: queuePage,
    isLoading,
    isFetching,
    isError,
    dataUpdatedAt,
    refetch,
  } = useLiveQueue(
    [
      'officer-queue',
      user?.id ?? null,
      { ticketNo, status, priority, wardId, categoryId, escalationLevel, scopeFilter, page },
    ],
    async () => {
      const res = await typedApi.getWithMeta('/api/officer/complaints', {
        query: {
          ticketNo: ticketNo || undefined,
          status: status || undefined,
          priority: priority || undefined,
          wardId: wardId || undefined,
          categoryId: categoryId || undefined,
          escalationLevel: escalationLevel !== '' ? Number(escalationLevel) : undefined,
          assignedToMe: scopeFilter === 'mine' ? true : undefined,
          unassignedQueue: scopeFilter === 'unassigned' ? true : undefined,
          page,
          size: 15,
          sortBy: 'slaDueAt',
          direction: 'asc',
        },
      });
      syncServerClock(res.serverDateHeader);
      return res.data;
    },
    { intervalMs: 20_000 }
  );

  // Brief "Updated just now" pill on background poll refreshes without layout shift
  const firstUpdateRef = useRef(true);
  useEffect(() => {
    if (!dataUpdatedAt) return undefined;
    if (firstUpdateRef.current) {
      firstUpdateRef.current = false;
      return undefined;
    }
    setUpdatedBannerVisible(true);
    const timer = window.setTimeout(() => setUpdatedBannerVisible(false), 3000);
    return () => window.clearTimeout(timer);
  }, [dataUpdatedAt]);

  const items = useMemo(() => queuePage?.content ?? [], [queuePage?.content]);
  const totalPages = queuePage?.totalPages ?? 0;
  const totalElements = queuePage?.totalElements ?? items.length;

  // Highlight items whose status/escalation changed across polls over 1.5s
  useEffect(() => {
    if (items.length === 0) return undefined;
    if (seenVersionRef.current.size === 0) {
      items.forEach((it) => {
        if (it.id) {
          seenVersionRef.current.set(it.id, `${it.status}-${it.escalationLevel}-${it.slaState}`);
        }
      });
      return undefined;
    }
    const changed = new Set<string>();
    items.forEach((it) => {
      if (!it.id) return;
      const sig = `${it.status}-${it.escalationLevel}-${it.slaState}`;
      const prevSig = seenVersionRef.current.get(it.id);
      if (prevSig && prevSig !== sig) changed.add(it.id);
      seenVersionRef.current.set(it.id, sig);
    });
    if (changed.size === 0) return undefined;
    setFreshItemIds(changed);
    const timer = window.setTimeout(() => setFreshItemIds(new Set()), 1500);
    return () => window.clearTimeout(timer);
  }, [items]);

  const acceptMutation = useMutation({
    mutationFn: async (id: string) => {
      return typedApi.post('/api/officer/complaints/{id}/accept', {
        pathParams: { id },
        body: {},
      });
    },
    onSuccess: () => {
      toast.success(t('officer.acceptedSuccess', 'Complaint accepted'));
      void queryClient.invalidateQueries({ queryKey: ['officer-queue'] });
      void queryClient.invalidateQueries({ queryKey: ['officer-dashboard-summary'] });
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      if (parsed.isConflict) void refetch();
      toast.error(parsed.message);
    },
  });

  const dialogMutation = useMutation({
    mutationFn: async ({
      action,
      id,
      text,
    }: {
      action: 'REQUEST_INFO' | 'RESOLVE' | 'FORWARD_TO_HEAD';
      id: string;
      text: string;
    }) => {
      if (action === 'REQUEST_INFO') {
        return typedApi.post('/api/officer/complaints/{id}/send-info-request', {
          pathParams: { id },
          body: { message: text },
        });
      }
      if (action === 'FORWARD_TO_HEAD') {
        return typedApi.post('/api/officer/complaints/{id}/forward-to-head', {
          pathParams: { id },
          body: { remarks: text },
        });
      }
      return typedApi.post('/api/officer/complaints/{id}/approve-resolution', {
        pathParams: { id },
        body: { remarks: text },
      });
    },
    onSuccess: () => {
      setQuickDialog(null);
      setDialogText('');
      toast.success(t('officer.actionApplied', 'Status updated'));
      void queryClient.invalidateQueries({ queryKey: ['officer-queue'] });
      void queryClient.invalidateQueries({ queryKey: ['officer-dashboard-summary'] });
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      if (parsed.isConflict) void refetch();
      toast.error(parsed.message);
    },
  });

  const statusOptions = useMemo(
    () => [
      { value: ALL_SENTINEL, label: t('citizen.allStatuses', 'All statuses') },
      ...(
        [
          'SUBMITTED',
          'WARD_ASSIGNED',
          'ASSIGNED',
          'IN_PROGRESS',
          'AWAITING_WARD_REVIEW',
          'AWAITING_REVIEW',
          'AWAITING_INFO',
          'ESCALATED',
          'RESOLVED',
          'REOPENED',
        ] as const
      ).map((st) => ({
        value: st,
        label: t(`status.${st}`, st),
      })),
    ],
    [t]
  );

  const priorityOptions = useMemo(
    () => [
      { value: ALL_SENTINEL, label: t('officer.allPriorities', 'All priorities') },
      { value: 'LOW', label: t('priority.LOW', 'Low') },
      { value: 'MEDIUM', label: t('priority.MEDIUM', 'Medium') },
      { value: 'HIGH', label: t('priority.HIGH', 'High') },
      { value: 'CRITICAL', label: t('priority.CRITICAL', 'Critical') },
    ],
    [t]
  );

  const wardOptions = useMemo(
    () => [
      { value: ALL_SENTINEL, label: t('officer.allWards', 'All wards') },
      ...(wards ?? [])
        .filter((w) => Boolean(w.id))
        .map((w) => ({
          value: w.id!,
          label: `${w.wardNumber} — ${w.name}`,
        })),
    ],
    [wards, t]
  );

  const categoryOptions = useMemo(
    () => [
      { value: ALL_SENTINEL, label: t('officer.allCategories', 'All categories') },
      ...(categories ?? [])
        .filter((c) => Boolean(c.id))
        .map((c) => ({
          value: c.id!,
          label: c.name ?? c.id!,
        })),
    ],
    [categories, t]
  );

  const escalationOptions = useMemo(
    () => [
      { value: ALL_SENTINEL, label: t('officer.allLevels', 'All levels') },
      ...[0, 1, 2, 3].map((lvl) => ({
        value: String(lvl),
        label: `L${lvl}`,
      })),
    ],
    [t]
  );

  // Active filter chips for visual clarity and one-click reset
  const activeChips: Array<{ key: string; label: string; onClear: () => void }> = [];
  if (ticketNo) {
    activeChips.push({
      key: 'ticket',
      label: `${t('officer.ticketLabel', 'Ticket')}: ${ticketNo}`,
      onClear: () => {
        setTicketInput('');
        setTicketNo('');
        setPage(0);
      },
    });
  }
  if (scopeFilter !== 'all') {
    activeChips.push({
      key: 'scope',
      label: `${t('officer.scopeFilter', 'Queue')}: ${
        scopeFilter === 'mine'
          ? t('officer.assignedToMe', 'Assigned to me')
          : t('officer.unassigned', 'Unassigned')
      }`,
      onClear: () => {
        setScopeFilter('all');
        setPage(0);
      },
    });
  }
  if (status) {
    activeChips.push({
      key: 'status',
      label: `${t('citizen.filterStatusLabel', 'Status')}: ${t(`status.${status}`, status)}`,
      onClear: () => {
        setStatus('');
        setPage(0);
      },
    });
  }
  if (priority) {
    activeChips.push({
      key: 'priority',
      label: `${t('citizen.priority', 'Priority')}: ${t(`priority.${priority}`, priority)}`,
      onClear: () => {
        setPriority('');
        setPage(0);
      },
    });
  }
  if (wardId) {
    const wName = wards?.find((w) => w.id === wardId)?.name ?? wardId;
    activeChips.push({
      key: 'ward',
      label: `${t('officer.wardLabel', 'Ward')}: ${wName}`,
      onClear: () => {
        setWardId('');
        setPage(0);
      },
    });
  }
  if (categoryId) {
    const cName = categories?.find((c) => c.id === categoryId)?.name ?? categoryId;
    activeChips.push({
      key: 'category',
      label: `${t('citizen.category', 'Category')}: ${cName}`,
      onClear: () => {
        setCategoryId('');
        setPage(0);
      },
    });
  }
  if (escalationLevel !== '') {
    activeChips.push({
      key: 'escalation',
      label: `${t('officer.escalationLabel', 'Escalation')}: L${escalationLevel}`,
      onClear: () => {
        setEscalationLevel('');
        setPage(0);
      },
    });
  }

  const clearAllFilters = () => {
    setTicketInput('');
    setTicketNo('');
    setScopeFilter('all');
    setStatus('');
    setPriority('');
    setWardId('');
    setCategoryId('');
    setEscalationLevel('');
    setPage(0);
  };

  // Gated strictly to development builds or super-admins; never exposes internal setting names to officers
  const showDevBanner = (import.meta.env.DEV || user?.role === 'ADMIN') && !devBannerDismissed;

  const handleCopyTicket = async (e: React.MouseEvent, id: string, ticket: string) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard?.writeText(ticket);
      setCopiedId(id);
      toast.success(t('common.copied', 'Copied'));
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast.info(ticket);
    }
  };

  const listEpoch = `${ticketNo}-${scopeFilter}-${status}-${priority}-${wardId}-${categoryId}-${escalationLevel}-${page}`;

  return (
    <div className="mx-auto max-w-6xl space-y-5 py-4 sm:space-y-6 sm:py-6">
      {/* Orchestrated step 1: Compact Pale-Aqua Hero Page Header */}
      <m.header
        {...ADMIN_SECTION_ENTER(0, reduce)}
        className="civic-hero scroll-mt-[calc(var(--navbar-height,68px)+20px)] flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7"
      >
        <div className="relative z-10 space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {t('officer.queueTitle', 'Officer queue')}
            </h1>
            <span
              aria-live="polite"
              className={`rounded-full border border-[var(--border)] bg-[var(--shell)]/90 px-2.5 py-0.5 text-[11px] font-medium text-ink-muted transition-opacity duration-300 ${
                updatedBannerVisible ? 'opacity-100' : 'opacity-0'
              }`}
            >
              {t('officer.updatedJustNow', 'Updated just now')}
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-solid)]">
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('portal.levelBadge', 'Officer · Level {{level}}', { level: officerLevel })}</span>
          </div>
        </div>

        {/* Unified height workload filter buttons */}
        <div className="relative z-10 grid grid-cols-1 gap-2 min-[440px]:flex min-[440px]:flex-wrap min-[440px]:items-center">
          <Button
            type="button"
            size="sm"
            variant={scopeFilter === 'all' ? 'primary' : 'secondary'}
            onClick={() => {
              setScopeFilter('all');
              setPage(0);
            }}
          >
            <span>{t('officer.totalOpen', 'Open')}</span>
            <span className="font-ticket tabular-nums">{summary?.totalOpen ?? 0}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={scopeFilter === 'mine' ? 'primary' : 'secondary'}
            onClick={() => {
              setScopeFilter('mine');
              setPage(0);
            }}
          >
            <span>{t('officer.assignedToMe', 'Assigned to me')}</span>
            <span className="font-ticket tabular-nums">{summary?.assignedToMe ?? 0}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={scopeFilter === 'unassigned' ? 'primary' : 'secondary'}
            onClick={() => {
              setScopeFilter('unassigned');
              setPage(0);
            }}
          >
            <span>{t('officer.unassigned', 'Unassigned')}</span>
            <span className="font-ticket tabular-nums">{summary?.unassignedQueue ?? 0}</span>
          </Button>
        </div>
      </m.header>

      {/* Gated Dev Helper Strip (never exposes internal settings keys to non-admin officers) */}
      {showDevBanner && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-full border border-border bg-surface-muted/75 px-4 py-2 text-xs text-ink-muted dark:border-white/[0.08]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-semibold text-[var(--accent-solid)]">
              Dev
            </span>
            <Clock className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>
              {t(
                'officer.devSlaSimulationHint',
                'SLA timing simulation is active in development. Observe ring & escalation updates live.'
              )}
            </span>
            {publicSettings?.demoTimingActive && (
              <span className="rounded-full bg-amber-bg px-2.5 py-0.5 font-semibold text-amber-text">
                {t('app.demoTiming', 'Demo timing')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {user?.role === 'ADMIN' && (
              <Link
                to="/admin"
                className="font-semibold text-[var(--accent-solid)] hover:underline"
              >
                {t('nav.adminPortal', 'Admin portal')}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setDevBannerDismissed(true)}
              aria-label={t('common.dismiss', 'Dismiss notice')}
              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface hover:text-ink"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Orchestrated step 2: Department & Ward SLA Summary Card */}
      <m.div {...ADMIN_SECTION_ENTER(1, reduce)}>
        <OfficerSlaPanel
          officerLevel={officerLevel}
          selectedEscalationLevel={escalationLevel}
          onSelectEscalationLevel={(lvl) => {
            setEscalationLevel(lvl);
            if (lvl) setMoreFiltersOpen(true);
            setPage(0);
            queueListRef.current?.scrollIntoView({
              behavior: reduce ? 'auto' : 'smooth',
              block: 'start',
            });
          }}
        />
      </m.div>

      {/* Orchestrated step 3: Unified Responsive Filter Bar */}
      <m.section
        {...ADMIN_SECTION_ENTER(2, reduce)}
        aria-label={t('citizen.filtersHeading', 'Filter complaints')}
        className="civic-card space-y-4 p-5"
      >
        {/* Mobile (< md) compact Filter trigger */}
        <div className="flex items-center justify-between gap-3 md:hidden">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            leftIcon={<Filter className="h-4 w-4" aria-hidden="true" />}
            onClick={() => setMobileFiltersOpen(true)}
          >
            {t('officer.filtersCount', 'Filters ({{count}})', { count: activeChips.length })}
          </Button>
          <span aria-live="polite" className="text-xs font-medium text-ink-muted">
            {t('officer.resultCount', '{{count}} complaints', { count: totalElements })}
          </span>
        </div>

        {/* Desktop & Tablet (>= md) aligned 4-col grid */}
        <div className="hidden gap-3.5 md:grid md:grid-cols-2 xl:grid-cols-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(0);
              setTicketNo(ticketInput.trim());
            }}
            className="flex items-end gap-2 md:col-span-2"
          >
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="officer-ticket-search"
                className="block text-xs font-semibold tracking-wide text-ink-muted"
              >
                {t('officer.ticketLabel', 'Ticket')}
              </label>
              <div className="relative flex min-h-[48px] items-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 transition-[border-color,box-shadow,background-color] duration-150 hover:border-border-strong focus-within:border-[var(--accent)] focus-within:bg-[var(--shell)] focus-within:ring-[3px] focus-within:ring-[var(--accent-soft)]">
                <Search className="mr-2.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  id="officer-ticket-search"
                  type="text"
                  value={ticketInput}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setSearchFocused(false)}
                  onChange={(e) => setTicketInput(e.target.value)}
                  placeholder="CMP-2026-"
                  className="w-full bg-transparent py-2 text-[15px] text-ink placeholder:text-ink-muted/65 focus:outline-none"
                />
                {ticketInput.length > 0 ? (
                  <button
                    type="button"
                    aria-label={t('common.clear', 'Clear search')}
                    onClick={() => {
                      setTicketInput('');
                      setTicketNo('');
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
                      className="ml-2 hidden shrink-0 rounded-full border border-border bg-surface-muted px-2 py-0.5 font-ticket text-[10px] font-semibold text-ink-muted sm:inline-block"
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
              className="!h-12 !min-h-[48px] shrink-0 px-4"
            >
              {isFetching && !isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
              ) : (
                <Search className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{t('common.search', 'Search')}</span>
            </Button>
          </form>

          {/* Queue SegmentedControl (3 options) */}
          <div className="space-y-1.5 md:col-span-2">
            <label
              htmlFor="officer-scope-segmented"
              className="block text-xs font-semibold tracking-wide text-ink-muted"
            >
              {t('officer.scopeFilter', 'Queue')}
            </label>
            <SegmentedControl<'all' | 'mine' | 'unassigned'>
              id="officer-scope-segmented"
              ariaLabel={t('officer.scopeFilter', 'Queue')}
              value={scopeFilter}
              options={[
                { value: 'all', label: t('officer.scopeAll', 'All in scope') },
                { value: 'mine', label: t('officer.assignedToMe', 'Assigned to me') },
                { value: 'unassigned', label: t('officer.unassigned', 'Unassigned') },
              ]}
              onChange={(val) => {
                setScopeFilter(val);
                setPage(0);
              }}
            />
          </div>

          <Select
            id="officer-status-select"
            label={t('citizen.filterStatusLabel', 'Status')}
            value={status || ALL_SENTINEL}
            options={statusOptions}
            onValueChange={(val) => {
              setPage(0);
              setStatus(val === ALL_SENTINEL ? '' : (val as ComplaintStatus));
            }}
          />

          <Select
            id="officer-priority-select"
            label={t('citizen.priority', 'Priority')}
            value={priority || ALL_SENTINEL}
            options={priorityOptions}
            onValueChange={(val) => {
              setPage(0);
              setPriority(val === ALL_SENTINEL ? '' : (val as PriorityType));
            }}
          />

          <Select
            id="officer-ward-select"
            label={t('officer.wardLabel', 'Ward')}
            value={wardId || ALL_SENTINEL}
            options={wardOptions}
            onValueChange={(val) => {
              setPage(0);
              setWardId(val === ALL_SENTINEL ? '' : val);
            }}
          />

          <div className="flex items-end">
            <Button
              type="button"
              variant="secondary"
              aria-expanded={moreFiltersOpen}
              onClick={() => setMoreFiltersOpen((o) => !o)}
              leftIcon={<SlidersHorizontal className="h-4 w-4" aria-hidden="true" />}
              className="w-full justify-between"
            >
              <span>{t('officer.moreFilters', 'More filters')}</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-200 ${
                  moreFiltersOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </Button>
          </div>
        </div>

        {/* Animated secondary filters (Category + Escalation) */}
        <AnimatePresence initial={false}>
          {moreFiltersOpen && (
            <m.div
              initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: MOTION_EASE_OUT }}
              className="hidden overflow-hidden md:block"
            >
              <div className="grid gap-3.5 border-t border-border/70 pt-3.5 md:grid-cols-2 xl:grid-cols-4 dark:border-white/[0.08]">
                <div className="xl:col-span-2">
                  <Select
                    id="officer-category-select"
                    label={t('citizen.category', 'Category')}
                    value={categoryId || ALL_SENTINEL}
                    options={categoryOptions}
                    onValueChange={(val) => {
                      setPage(0);
                      setCategoryId(val === ALL_SENTINEL ? '' : val);
                    }}
                  />
                </div>
                <Select
                  id="officer-escalation-select"
                  label={t('officer.escalationLabel', 'Escalation')}
                  value={escalationLevel === '' ? ALL_SENTINEL : escalationLevel}
                  options={escalationOptions}
                  onValueChange={(val) => {
                    setPage(0);
                    setEscalationLevel(val === ALL_SENTINEL ? '' : val);
                  }}
                />
              </div>
            </m.div>
          )}
        </AnimatePresence>

        {/* Active Filter Chips + Result count */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs dark:border-white/[0.06]">
          <div className="flex flex-wrap items-center gap-2">
            {activeChips.map((chip) => (
              <span
                key={chip.key}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3 py-1 font-medium text-[var(--accent-solid)]"
              >
                <span>{chip.label}</span>
                <button
                  type="button"
                  onClick={chip.onClear}
                  aria-label={t('common.removeFilter', 'Remove filter {{label}}', {
                    label: chip.label,
                  })}
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full hover:bg-black/10 dark:hover:bg-white/15"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            ))}
            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-2 py-1 font-semibold text-[var(--accent-solid)] hover:underline"
              >
                {t('common.clearAll', 'Clear all')}
              </button>
            )}
          </div>

          <span aria-live="polite" className="hidden font-medium text-ink-muted md:inline">
            {t('officer.resultCount', '{{count}} complaints', { count: totalElements })}
          </span>
        </div>
      </m.section>

      {/* Mobile Bottom Sheet Filter Drawer */}
      <Dialog
        open={mobileFiltersOpen}
        onOpenChange={setMobileFiltersOpen}
        title={t('citizen.filtersHeading', 'Filter complaints')}
        description={t('officer.resultCount', '{{count}} complaints', { count: totalElements })}
        contentClassName="[--dialog-max-w:512px]"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="mobile-ticket-input"
              className="block text-xs font-semibold tracking-wide text-ink-muted"
            >
              {t('officer.ticketLabel', 'Ticket')}
            </label>
            <input
              id="mobile-ticket-input"
              type="text"
              value={ticketInput}
              onChange={(e) => setTicketInput(e.target.value)}
              placeholder="CMP-2026-"
              className="min-h-[48px] w-full rounded-full border border-border-strong/65 bg-surface px-4 text-[15px] text-ink"
            />
          </div>

          <Select
            id="mobile-status-select"
            label={t('citizen.filterStatusLabel', 'Status')}
            value={status || ALL_SENTINEL}
            options={statusOptions}
            onValueChange={(val) => {
              setPage(0);
              setStatus(val === ALL_SENTINEL ? '' : (val as ComplaintStatus));
            }}
          />
          <Select
            id="mobile-priority-select"
            label={t('citizen.priority', 'Priority')}
            value={priority || ALL_SENTINEL}
            options={priorityOptions}
            onValueChange={(val) => {
              setPage(0);
              setPriority(val === ALL_SENTINEL ? '' : (val as PriorityType));
            }}
          />
          <Select
            id="mobile-ward-select"
            label={t('officer.wardLabel', 'Ward')}
            value={wardId || ALL_SENTINEL}
            options={wardOptions}
            onValueChange={(val) => {
              setPage(0);
              setWardId(val === ALL_SENTINEL ? '' : val);
            }}
          />
          <Select
            id="mobile-category-select"
            label={t('citizen.category', 'Category')}
            value={categoryId || ALL_SENTINEL}
            options={categoryOptions}
            onValueChange={(val) => {
              setPage(0);
              setCategoryId(val === ALL_SENTINEL ? '' : val);
            }}
          />
          <Select
            id="mobile-escalation-select"
            label={t('officer.escalationLabel', 'Escalation')}
            value={escalationLevel === '' ? ALL_SENTINEL : escalationLevel}
            options={escalationOptions}
            onValueChange={(val) => {
              setPage(0);
              setEscalationLevel(val === ALL_SENTINEL ? '' : val);
            }}
          />

          <div className="flex items-center justify-between gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={clearAllFilters}>
              {t('common.reset', 'Reset')}
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                setTicketNo(ticketInput.trim());
                setPage(0);
                setMobileFiltersOpen(false);
              }}
            >
              {t('common.apply', 'Apply')}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Queue List */}
      {isLoading ? (
        <div className="space-y-4" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="civic-card space-y-3 p-5">
              <div className="flex justify-between gap-4">
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-12 w-12 rounded-full" />
              </div>
              <Skeleton className="h-4 w-64" />
              <Skeleton className="h-9 w-full rounded-full" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="civic-card border-crimson/40 bg-crimson-bg p-8 text-center">
          <p className="text-sm font-medium text-crimson">
            {t('errors.generic', 'Unable to load complaints right now.')}
          </p>
          <Button type="button" variant="secondary" className="mt-4" onClick={() => void refetch()}>
            {t('common.retry', 'Retry')}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="civic-card flex flex-col items-center gap-3 p-10 text-center">
          {activeChips.length > 0 ? (
            <FileText className="h-8 w-8 text-ink-muted" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-8 w-8 text-success" aria-hidden="true" />
          )}
          <p className="text-base font-semibold text-ink">
            {activeChips.length > 0
              ? t('officer.emptyFiltered', 'No complaints match these filters')
              : t('officer.allCaughtUp', "You're all caught up")}
          </p>
          {activeChips.length > 0 && (
            <Button type="button" size="sm" variant="secondary" onClick={clearAllFilters}>
              {t('officer.clearFilters', 'Clear filters')}
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <ul
            ref={queueListRef}
            key={listEpoch}
            className="scroll-mt-[calc(var(--navbar-height,68px)+20px)] space-y-4"
          >
            {items.map((item, idx) => {
              const allowed = new Set(item.allowedActions ?? []);
              const blocked = item.blockedReasons ?? {};
              const canAccept = allowed.has('ACCEPT');
              const canForward = allowed.has('FORWARD_TO_HEAD');
              const canRequestInfo = allowed.has('SEND_INFO_REQUEST') || allowed.has('REQUEST_INFO');
              const canResolve =
                allowed.has('APPROVE_RESOLUTION') ||
                allowed.has('RESOLVE') ||
                Boolean(blocked.APPROVE_RESOLUTION) ||
                Boolean(blocked.RESOLVE);

              const slaState = item.slaState;
              const accentBorder =
                slaState === 'BREACHED'
                  ? 'border-l-4 border-l-crimson'
                  : slaState === 'WARNING_75' || slaState === 'URGENT_90'
                    ? 'border-l-4 border-l-amber-signal'
                    : '';

              const isFresh = Boolean(item.id && freshItemIds.has(item.id));
              const cardStaggerDelay = reduce
                ? 0
                : Math.min(idx, CITIZEN_STAGGER_MAX_CARDS - 1) * 0.05;

              const attachCount = item.attachmentCount ?? 0;

              return (
                <m.li
                  key={item.id}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: MOTION_DURATIONS.normal,
                    ease: MOTION_EASE_OUT,
                    delay: cardStaggerDelay,
                  }}
                >
                  <article
                    tabIndex={0}
                    role="link"
                    aria-label={`Complaint ${item.ticketNo ?? ''}, ${item.categoryName ?? ''}, ${
                      item.status ? t(`status.${item.status}`, item.status) : ''
                    }`}
                    onClick={() => item.id && navigate(`/officer/complaints/${item.id}`)}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget && item.id) {
                        e.preventDefault();
                        navigate(`/officer/complaints/${item.id}`);
                      }
                    }}
                    className={`group/qcard civic-card cursor-pointer p-5 transition-[transform,border-color,background-color,box-shadow] duration-200 hover:-translate-y-1 hover:border-[var(--glass-border-strong)] hover:shadow-[var(--glass-shadow-hover)] motion-reduce:hover:translate-y-0 ${accentBorder} ${
                      isFresh ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)]/45' : ''
                    }`}
                  >
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1 space-y-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-ticket text-sm font-bold text-ink">
                            {item.ticketNo}
                          </span>
                          {item.id && item.ticketNo && (
                            <button
                              type="button"
                              onClick={(e) => void handleCopyTicket(e, item.id!, item.ticketNo!)}
                              aria-label={t('citizen.copyTicketAria', 'Copy ticket ID {{ticket}}', {
                                ticket: item.ticketNo,
                              })}
                              title={t('common.copy', 'Copy')}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-muted opacity-0 transition-opacity duration-150 hover:bg-surface-muted hover:text-ink focus-visible:opacity-100 group-hover/qcard:opacity-100 max-sm:opacity-100"
                            >
                              {copiedId === item.id ? (
                                <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </button>
                          )}
                          {item.status && <StatusBadge status={item.status} />}
                          {item.priority && <PriorityChip priority={item.priority} />}
                          {item.slaPaused && (
                            <span className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                              {t('sla.clockPaused', 'Clock paused')}
                            </span>
                          )}
                        </div>

                        <div className="text-base font-semibold text-ink">{item.categoryName}</div>

                        {/* Mobile (< lg) SLA ring moves right under title cleanly */}
                        {item.slaState && (
                          <div className="lg:hidden" onClick={(e) => e.stopPropagation()}>
                            <SLARing
                              slaState={item.slaState}
                              slaDueAt={item.slaDueAt}
                              slaWindowSeconds={item.slaWindowSeconds}
                              slaPausedAt={item.slaPausedAt}
                              slaFraction={item.slaFraction}
                              deadlineSubLabel={
                                (item.escalationLevel ?? 0) > 0
                                  ? t('sla.levelDeadline', 'L{{level}} deadline', {
                                      level: item.escalationLevel,
                                    })
                                  : undefined
                              }
                              size="sm"
                            />
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-muted">
                          {item.wardName && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{item.wardName}</span>
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {t('officer.affected', '{{count}} affected', {
                                count: item.affectedCount ?? 1,
                              })}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {t('officer.attachmentsCount', '{{count}} attachments', {
                                count: attachCount,
                              })}
                            </span>
                          </span>
                          {item.wardHeadName && (
                            <span>
                              {t('officer.wardHeadLabel', 'Ward Head')}: {item.wardHeadName}
                            </span>
                          )}
                          {item.assignedOfficerName && (
                            <span>
                              {t('officer.fieldOfficerLabel', 'Field Officer')}: {item.assignedOfficerName}
                            </span>
                          )}
                        </div>

                        <div onClick={(e) => e.stopPropagation()}>
                          <EscalationLadder
                            currentLevel={item.escalationLevel ?? 0}
                            finalBreached={item.slaState === 'BREACHED'}
                            escalated={item.status === 'ESCALATED'}
                          />
                        </div>
                      </div>

                      <div
                        className="flex w-full flex-col items-start gap-3 lg:w-auto lg:items-end"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {item.slaState && (
                          <div className="hidden lg:block">
                            <SLARing
                              slaState={item.slaState}
                              slaDueAt={item.slaDueAt}
                              slaWindowSeconds={item.slaWindowSeconds}
                              slaPausedAt={item.slaPausedAt}
                              slaFraction={item.slaFraction}
                              deadlineSubLabel={
                                (item.escalationLevel ?? 0) > 0
                                  ? t('sla.levelDeadline', 'L{{level}} deadline', {
                                      level: item.escalationLevel,
                                    })
                                  : undefined
                              }
                              size="sm"
                            />
                          </div>
                        )}

                        <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto lg:justify-end">
                          {canAccept && item.id && (
                            <Button
                              type="button"
                              size="sm"
                              variant="primary"
                              loading={acceptMutation.isPending}
                              onClick={() => acceptMutation.mutate(item.id!)}
                            >
                              {t('officer.actions.accept', 'Accept')}
                            </Button>
                          )}

                          {canRequestInfo && item.id && (
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setDialogText('');
                                setQuickDialog({ action: 'REQUEST_INFO', item });
                              }}
                            >
                              {t('officer.actions.requestInfo', 'Request info')}
                            </Button>
                          )}

                          {canForward && item.id && (
                            <Button
                              type="button"
                              size="sm"
                              variant="primary"
                              onClick={() => {
                                setDialogText('');
                                setQuickDialog({ action: 'FORWARD_TO_HEAD', item });
                              }}
                            >
                              {t('officer.actions.forwardToHead', 'Update Department Head')}
                            </Button>
                          )}

                          {canResolve && item.id && (
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              disabled={!allowed.has('APPROVE_RESOLUTION') && !allowed.has('RESOLVE')}
                              title={blocked.APPROVE_RESOLUTION ?? blocked.RESOLVE}
                              onClick={() => {
                                setDialogText('');
                                setQuickDialog({ action: 'RESOLVE', item });
                              }}
                            >
                              {t('officer.actions.approveResolution', 'Approve & resolve')}
                            </Button>
                          )}

                          <Link to={`/officer/complaints/${item.id}`}>
                            <Button
                              size="sm"
                              variant="secondary"
                              leftIcon={<FileText className="h-3.5 w-3.5" aria-hidden="true" />}
                              className="group/ws"
                            >
                              <span>{t('officer.openWorkspaceButton', 'Open workspace')}</span>
                              <ArrowRight
                                className="h-3.5 w-3.5 transition-transform duration-150 group-hover/ws:translate-x-1 motion-reduce:transform-none"
                                aria-hidden="true"
                              />
                            </Button>
                          </Link>
                        </div>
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
                disabled={queuePage?.first}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="max-sm:px-3"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                {t('common.previous', 'Previous')}
              </Button>
              <span className="font-ticket text-xs text-ink-muted">
                {t('common.pageOf', 'Page {{page}} of {{total}}', {
                  page: page + 1,
                  total: totalPages,
                })}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={queuePage?.last}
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

      {/* Quick Action Dialog */}
      <Dialog
        open={Boolean(quickDialog)}
        onOpenChange={(open) => {
          if (!open) setQuickDialog(null);
        }}
        title={
          quickDialog?.action === 'REQUEST_INFO'
            ? t('officer.actions.requestInfo', 'Request info')
            : quickDialog?.action === 'FORWARD_TO_HEAD'
              ? t('officer.actions.forwardToHead', 'Update Department Head')
              : t('officer.actions.approveResolution', 'Approve & resolve')
        }
        description={quickDialog?.item.ticketNo}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!quickDialog?.item.id || dialogText.trim().length < 3) return;
            dialogMutation.mutate({
              action: quickDialog.action,
              id: quickDialog.item.id,
              text: dialogText.trim(),
            });
          }}
          className="space-y-4"
        >
          <textarea
            rows={3}
            required
            minLength={3}
            maxLength={1000}
            value={dialogText}
            onChange={(e) => setDialogText(e.target.value)}
            placeholder={
              quickDialog?.action === 'REQUEST_INFO'
                ? t('officer.requestInfoPlaceholder', 'What information is needed from the citizen?')
                : quickDialog?.action === 'FORWARD_TO_HEAD'
                  ? t(
                      'officer.forwardRemarksPlaceholder',
                      'Summarize verified field inspection findings for Department Head...'
                    )
                  : t('officer.resolvePlaceholder', 'Enter resolution remarks...')
            }
            className="w-full rounded-[18px] border border-[var(--border)] bg-[var(--surface-2)] p-3.5 text-[15px] text-ink focus:border-[var(--accent)] focus:bg-[var(--shell)] focus:outline-none focus:ring-[3px] focus:ring-[var(--accent-soft)]"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setQuickDialog(null)}>
              {t('common.back', 'Back')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={dialogText.trim().length < 3}
              loading={dialogMutation.isPending}
            >
              {t('common.confirm', 'Confirm')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};
export default OfficerQueuePage;
