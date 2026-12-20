import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { m, useReducedMotion } from 'motion/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  KeyRound,
  Loader2,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { typedApi, type Schemas } from '@/api/typedApi';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { MOTION_EASE_OUT, tableRowDelayMs } from '@/tokens/motion';
import { parseApiError } from '@/utils/apiError';
import { AdminTabs, type AdminTabItem } from './AdminTabs';

function useIsMobile640(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 640px)').matches
      : false
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mql = window.matchMedia('(max-width: 640px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mql.matches);
    mql.addEventListener?.('change', onChange);
    return () => mql.removeEventListener?.('change', onChange);
  }, []);
  return isMobile;
}

type UserRoleTab = 'CITIZEN' | 'OFFICER';
type UserStatus = NonNullable<Schemas['AdminUserSummaryDto']['status']>;
type DialogAction =
  | 'reveal'
  | 'suspend'
  | 'reactivate'
  | 'restrict'
  | 'allow'
  | 'reset'
  | 'anonymize';

const ALL_VALUE = '__ALL__';

const USER_STATUS_BADGE: Record<UserStatus, { pill: string; dot: string; pulse?: boolean }> = {
  ACTIVE: {
    pill: 'border-success/40 bg-success-bg text-success',
    dot: 'bg-success',
    pulse: true,
  },
  RESTRICTED: {
    pill: 'border-amber-signal/45 bg-amber-bg text-amber-text',
    dot: 'bg-amber-signal',
  },
  SUSPENDED: {
    pill: 'border-crimson/40 bg-crimson-bg text-crimson',
    dot: 'bg-crimson',
  },
  ANONYMIZED: {
    pill: 'border-border-strong/40 bg-surface-muted text-ink-muted',
    dot: 'bg-ink-muted',
  },
};

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffSec = Math.round((Date.now() - ts) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? '' : 's'} ago`;
  const diffDays = Math.round(diffHr / 24);
  if (diffDays < 30) return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
  return new Date(ts).toLocaleDateString();
}

export const AdminUsersPanel: React.FC = () => {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const isMobile = useIsMobile640();
  const reduceMotion = Boolean(useReducedMotion());

  const [roleTab, setRoleTab] = useState<UserRoleTab>('CITIZEN');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>('');
  const [levelFilter, setLevelFilter] = useState<string>('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('');
  const [wardFilter, setWardFilter] = useState<string>('');
  const [sortOption, setSortOption] = useState<'newest' | 'name' | 'lastLogin'>('newest');
  const [page, setPage] = useState(0);

  const [roleCounts, setRoleCounts] = useState<Partial<Record<UserRoleTab, number>>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [revealedContact, setRevealedContact] = useState<Schemas['RevealedContactDto'] | null>(null);

  const [activeDialog, setActiveDialog] = useState<DialogAction | null>(null);
  const [reasonInput, setReasonInput] = useState('');
  const [confirmPhraseInput, setConfirmPhraseInput] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [isConflictError, setIsConflictError] = useState(false);

  // Debounce search input 300ms before updating query key
  useEffect(() => {
    const cleaned = searchInput.trim();
    if (cleaned === search) return undefined;
    const timer = window.setTimeout(() => {
      setPage(0);
      setSearch(cleaned);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  // Press "/" outside form inputs to focus search quickly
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

  const sortConfig =
    sortOption === 'name'
      ? { sortBy: 'fullName', direction: 'asc' }
      : sortOption === 'lastLogin'
        ? { sortBy: 'lastLoginAt', direction: 'desc' }
        : { sortBy: 'createdAt', direction: 'desc' };

  const { data: deptsPage } = useQuery({
    queryKey: ['admin-depts-lookup'],
    queryFn: () => typedApi.get('/api/admin/departments', { query: { page: 0, size: 50 } }),
    enabled: roleTab === 'OFFICER',
  });

  const { data: wardsLookup } = useQuery({
    queryKey: ['wards-lookup'],
    queryFn: () => typedApi.get('/api/wards'),
    enabled: roleTab === 'OFFICER',
  });

  const {
    data: usersPage,
    isLoading: listLoading,
    isFetching: listFetching,
  } = useQuery({
    queryKey: [
      'admin-users',
      {
        roleTab,
        search,
        statusFilter,
        levelFilter,
        departmentFilter,
        wardFilter,
        sortOption,
        page,
      },
    ],
    queryFn: () =>
      typedApi.get('/api/admin/users', {
        query: {
          role: roleTab,
          status: (statusFilter || undefined) as UserStatus | undefined,
          level: roleTab === 'OFFICER' && levelFilter !== '' ? Number(levelFilter) : undefined,
          departmentId:
            roleTab === 'OFFICER' && departmentFilter ? departmentFilter : undefined,
          wardId: roleTab === 'OFFICER' && wardFilter ? wardFilter : undefined,
          search: search || undefined,
          page,
          size: 5,
          sortBy: sortConfig.sortBy,
          direction: sortConfig.direction,
        },
      }),
  });

  // Track unfiltered total counts for sub-tab badges without firing extra queries
  useEffect(() => {
    const hasFilter = Boolean(
      search || statusFilter || levelFilter || departmentFilter || wardFilter
    );
    if (!hasFilter && usersPage?.totalElements !== undefined) {
      setRoleCounts((prev) =>
        prev[roleTab] === usersPage.totalElements
          ? prev
          : { ...prev, [roleTab]: usersPage.totalElements }
      );
    }
  }, [usersPage?.totalElements, roleTab, search, statusFilter, levelFilter, departmentFilter, wardFilter]);

  const {
    data: userDetail,
    isLoading: detailLoading,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ['admin-user-detail', selectedUserId],
    queryFn: () => {
      if (!selectedUserId) throw new Error('No user selected');
      return typedApi.get('/api/admin/users/{id}', {
        pathParams: { id: selectedUserId },
      });
    },
    enabled: Boolean(selectedUserId),
  });

  const { data: recentAudit } = useQuery({
    queryKey: ['admin-user-audit', selectedUserId],
    queryFn: () => {
      if (!selectedUserId) throw new Error('No user selected');
      return typedApi.get('/api/admin/audit-log', {
        query: { entityType: 'USER', entityId: selectedUserId, page: 0, size: 8 },
      });
    },
    enabled: Boolean(selectedUserId),
  });

  const openActionDialog = (action: DialogAction) => {
    setReasonInput('');
    setConfirmPhraseInput('');
    setActionError(null);
    setIsConflictError(false);
    setActiveDialog(action);
  };

  const refreshSelectedAndList = async () => {
    setIsConflictError(false);
    setActionError(null);
    await Promise.all([
      refetchDetail(),
      qc.invalidateQueries({ queryKey: ['admin-users'] }),
      qc.invalidateQueries({ queryKey: ['admin-user-audit', selectedUserId] }),
      qc.invalidateQueries({ queryKey: ['admin-audit-log'] }),
    ]);
  };

  const actionMutation = useMutation({
    mutationFn: async () => {
      if (!userDetail?.id) throw new Error('Missing user ID');
      const id = userDetail.id;
      const version = userDetail.version ?? 0;
      const cleanReason = reasonInput.trim();

      switch (activeDialog) {
        case 'reveal': {
          const revealed = await typedApi.post('/api/admin/users/{id}/reveal-contact', {
            pathParams: { id },
            body: { reason: cleanReason, version },
          });
          return { kind: 'reveal' as const, revealed };
        }
        case 'suspend': {
          const updated = await typedApi.post('/api/admin/users/{id}/suspend', {
            pathParams: { id },
            body: { reason: cleanReason, version },
          });
          return { kind: 'update' as const, updated };
        }
        case 'reactivate': {
          const updated = await typedApi.post('/api/admin/users/{id}/reactivate', {
            pathParams: { id },
            body: { reason: cleanReason || undefined, version },
          });
          return { kind: 'update' as const, updated };
        }
        case 'restrict': {
          const updated = await typedApi.post('/api/admin/users/{id}/restrict-posting', {
            pathParams: { id },
            body: { reason: cleanReason, version },
          });
          return { kind: 'update' as const, updated };
        }
        case 'allow': {
          const updated = await typedApi.post('/api/admin/users/{id}/allow-posting', {
            pathParams: { id },
            body: { reason: cleanReason || undefined, version },
          });
          return { kind: 'update' as const, updated };
        }
        case 'reset': {
          const updated = await typedApi.post('/api/admin/users/{id}/send-password-reset', {
            pathParams: { id },
            body: { reason: cleanReason || undefined, version },
          });
          return { kind: 'update' as const, updated };
        }
        case 'anonymize': {
          const updated = await typedApi.post('/api/admin/users/{id}/anonymize', {
            pathParams: { id },
            body: {
              confirmationPhrase: confirmPhraseInput.trim(),
              reason: cleanReason || undefined,
              version,
            },
          });
          return { kind: 'update' as const, updated };
        }
        default:
          throw new Error('Unknown action');
      }
    },
    onSuccess: (res) => {
      if (res.kind === 'reveal') {
        setRevealedContact(res.revealed);
      } else {
        qc.setQueryData(['admin-user-detail', res.updated.id], res.updated);
        if (activeDialog === 'anonymize') {
          setRevealedContact(null);
        }
      }
      setActiveDialog(null);
      setActionError(null);
      setIsConflictError(false);
      toast.success(t('admin.users.actionSuccess', 'User account updated'));
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
      void qc.invalidateQueries({ queryKey: ['admin-user-audit', selectedUserId] });
      void qc.invalidateQueries({ queryKey: ['admin-audit-log'] });
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      setActionError(parsed.message);
      setIsConflictError(parsed.isConflict);
      if (parsed.isForbidden || parsed.isValidation || parsed.isRateLimited) {
        toast.error(parsed.message);
      }
    },
  });

  const handleSelectUser = (userId: string | undefined) => {
    if (!userId) return;
    setSelectedUserId(userId);
    setRevealedContact(null);
    setActionError(null);
    setIsConflictError(false);
  };

  const handleCopyMaskedContact = async (userId: string | undefined, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedId(userId ?? value);
      toast.success(t('common.copied', 'Copied'));
      window.setTimeout(() => setCopiedId((prev) => (prev === (userId ?? value) ? null : prev)), 1500);
    } catch {
      toast.error(t('errors.generic', 'Unable to copy'));
    }
  };

  const resetAllFilters = () => {
    setSearchInput('');
    setSearch('');
    setStatusFilter('');
    setLevelFilter('');
    setDepartmentFilter('');
    setWardFilter('');
    setPage(0);
  };

  const statusLabel = (s?: UserStatus) => {
    switch (s) {
      case 'SUSPENDED':
        return t('admin.users.statuses.SUSPENDED', 'Suspended');
      case 'RESTRICTED':
        return t('admin.users.statuses.RESTRICTED', 'Posting restricted');
      case 'ANONYMIZED':
        return t('admin.users.statuses.ANONYMIZED', 'Anonymized');
      default:
        return t('admin.users.statuses.ACTIVE', 'Active');
    }
  };

  const requiresReason =
    activeDialog === 'reveal' || activeDialog === 'suspend' || activeDialog === 'restrict';
  const reasonInvalid = requiresReason && reasonInput.trim().length < 5;
  const phraseInvalid =
    activeDialog === 'anonymize' && confirmPhraseInput.trim() !== 'ANONYMIZE';

  const dialogMeta: Record<
    DialogAction,
    { title: string; desc: string; danger?: boolean; submitLabel: string }
  > = {
    reveal: {
      title: t('admin.users.revealContactBtn', 'Reveal contact'),
      desc: t(
        'admin.users.revealNotice',
        'Viewing full email and mobile details is recorded permanently in the admin audit log with your reason and IP.'
      ),
      submitLabel: t('admin.users.revealContactBtn', 'Reveal contact'),
    },
    suspend: {
      title: t('admin.users.confirmSuspendTitle', 'Suspend user account'),
      desc: t(
        'admin.users.confirmSuspendDesc',
        'Revokes all refresh sessions and invalidates active access tokens immediately. Existing complaints keep running.'
      ),
      danger: true,
      submitLabel: t('admin.users.suspendBtn', 'Suspend'),
    },
    reactivate: {
      title: t('admin.users.confirmReactivateTitle', 'Reactivate user account'),
      desc: t('admin.users.confirmReactivateDesc', 'Restores sign-in access for this account.'),
      submitLabel: t('admin.users.reactivateBtn', 'Reactivate'),
    },
    restrict: {
      title: t('admin.users.confirmRestrictTitle', 'Restrict complaint posting'),
      desc: t(
        'admin.users.confirmRestrictDesc',
        'Citizen can still sign in and track complaints, but submitting new complaints returns 403.'
      ),
      submitLabel: t('admin.users.restrictPostingBtn', 'Restrict posting'),
    },
    allow: {
      title: t('admin.users.confirmAllowTitle', 'Restore complaint posting'),
      desc: t('admin.users.confirmAllowDesc', 'Allows this citizen to submit new complaints again.'),
      submitLabel: t('admin.users.allowPostingBtn', 'Allow posting'),
    },
    reset: {
      title: t('admin.users.confirmResetTitle', 'Send password reset OTP'),
      desc: t(
        'admin.users.confirmResetDesc',
        'Sends a 6-digit password reset OTP to the citizen. Admins never view or set citizen passwords.'
      ),
      submitLabel: t('admin.users.sendResetBtn', 'Send password reset'),
    },
    anonymize: {
      title: t('admin.users.confirmAnonymizeTitle', 'Permanently anonymize user PII'),
      desc: t(
        'admin.users.confirmAnonymizeDesc',
        'Irreversible: replaces name, email, and mobile with placeholders and revokes all sessions while keeping complaints as public records.'
      ),
      danger: true,
      submitLabel: t('admin.users.anonymizeBtn', 'Anonymize'),
    },
  };

  const countEntries = Object.entries(userDetail?.complaintCountsByStatus ?? {});
  const isProtectedAdmin = userDetail?.role === 'ADMIN';
  const isAnonymized = userDetail?.status === 'ANONYMIZED';

  const roleSubTabs: ReadonlyArray<AdminTabItem<UserRoleTab>> = [
    {
      id: 'CITIZEN',
      label: t('admin.users.citizensTab', 'Citizens'),
      count: roleCounts.CITIZEN,
      testId: 'users-tab-citizens',
    },
    {
      id: 'OFFICER',
      label: t('admin.users.officersTab', 'Officers'),
      count: roleCounts.OFFICER,
      testId: 'users-tab-officers',
    },
  ];

  const statusOptions = useMemo(
    () => [
      { value: ALL_VALUE, label: t('admin.users.allStatuses', 'All statuses') },
      { value: 'ACTIVE', label: t('admin.users.statuses.ACTIVE', 'Active') },
      { value: 'RESTRICTED', label: t('admin.users.statuses.RESTRICTED', 'Posting restricted') },
      { value: 'SUSPENDED', label: t('admin.users.statuses.SUSPENDED', 'Suspended') },
      { value: 'ANONYMIZED', label: t('admin.users.statuses.ANONYMIZED', 'Anonymized') },
    ],
    [t]
  );

  const sortOptions = useMemo(
    () => [
      { value: 'newest', label: t('admin.users.sortNewest', 'Newest first') },
      { value: 'name', label: t('admin.users.sortName', 'Name (A-Z)') },
      { value: 'lastLogin', label: t('admin.users.sortLastLogin', 'Last login') },
    ],
    [t]
  );

  const levelOptions = useMemo(
    () => [
      { value: ALL_VALUE, label: t('admin.users.allLevels', 'All levels') },
      { value: '0', label: 'L0' },
      { value: '1', label: 'L1' },
      { value: '2', label: 'L2' },
      { value: '3', label: 'L3' },
    ],
    [t]
  );

  const deptOptions = useMemo(
    () => [
      { value: ALL_VALUE, label: t('admin.users.allDepts', 'All departments') },
      ...(deptsPage?.content ?? [])
        .filter((d): d is Schemas['DepartmentDto'] & { id: string } => Boolean(d.id))
        .map((d) => ({ value: d.id, label: d.name ?? d.id })),
    ],
    [deptsPage?.content, t]
  );

  const wardOptions = useMemo(
    () => [
      { value: ALL_VALUE, label: t('admin.users.allWards', 'All wards') },
      ...(wardsLookup ?? [])
        .filter((w): w is Schemas['WardDto'] & { id: string } => Boolean(w.id))
        .map((w) => ({
          value: w.id,
          label: `${w.wardNumber ?? ''} - ${w.name ?? ''}`.trim(),
        })),
    ],
    [wardsLookup, t]
  );

  const hasActiveFilters = Boolean(
    searchInput || statusFilter || levelFilter || departmentFilter || wardFilter
  );
  const showSearchSpinner = searchInput.trim() !== search || (listFetching && !listLoading);
  // Stagger key resets smoothly whenever role tab, filters, or page change
  const rowsEpoch = `${roleTab}-${search}-${statusFilter}-${levelFilter}-${departmentFilter}-${wardFilter}-${sortOption}-${page}`;

  return (
    <div className="space-y-4">
      {/* Sub-tabs: Citizens vs Officers (segmented sliding thumb with optional count badges) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdminTabs
          variant="segmented"
          tabs={roleSubTabs}
          activeTab={roleTab}
          onChange={(next) => {
            setRoleTab(next);
            setPage(0);
          }}
          ariaLabel="User roles"
          idPrefix=""
        />
      </div>

      {/* Filter card — compact 12px padding + Search & 40px Sort on one row on mobile (<=640px), 12-col grid on desktop */}
      <div className="civic-card grid gap-3 p-4 max-[640px]:gap-2.5 max-[640px]:p-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
        <div
          className={`flex items-end gap-2 sm:col-span-2 ${
            roleTab === 'OFFICER' ? 'lg:col-span-5' : 'lg:col-span-6'
          }`}
        >
          <div className="min-w-0 flex-1 space-y-1.5 max-[640px]:space-y-0">
            <label
              htmlFor="admin-users-search"
              className="block text-xs font-semibold tracking-wide text-ink-muted max-[640px]:sr-only"
            >
              {t('admin.users.searchLabel', 'Search users')}
            </label>
            <div className="relative flex min-h-[48px] items-center rounded-full border border-[var(--glass-border-strong)] bg-[var(--glass-bg-muted)] px-4 transition-[border-color,box-shadow,background-color] duration-200 hover:border-glow/60 focus-within:border-[var(--accent-solid)] focus-within:bg-[var(--glass-bg-elevated)] focus-within:ring-[3px] focus-within:ring-[var(--accent-soft)] max-[640px]:min-h-[40px] max-[640px]:h-10 max-[640px]:px-3">
              <Search className="mr-2 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              <input
                ref={searchInputRef}
                id="admin-users-search"
                type="text"
                value={searchInput}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t(
                  'admin.users.searchPlaceholder',
                  'Name or masked contact (e.g. e***@gmail.com)'
                )}
                className="w-full bg-transparent py-2 text-sm text-ink placeholder:text-ink-muted/65 focus:outline-none max-[640px]:py-1"
              />
              {showSearchSpinner && (
                <Loader2
                  className="ml-2 h-4 w-4 shrink-0 animate-spin text-brand"
                  aria-hidden="true"
                />
              )}
              {searchInput.length > 0 ? (
                <button
                  type="button"
                  aria-label={t('common.clear', 'Clear search')}
                  onClick={() => {
                    setSearchInput('');
                    setSearch('');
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

          {isMobile && (
            <div className="w-[132px] shrink-0">
              <Select
                id="users-sort-select"
                label={t('admin.users.sortLabel', 'Sort by')}
                hideLabel
                value={sortOption}
                onValueChange={(v) => {
                  setPage(0);
                  setSortOption(v as 'newest' | 'name' | 'lastLogin');
                }}
                options={sortOptions}
                triggerClassName="!min-h-[40px] !h-10 !px-3 !text-xs"
              />
            </div>
          )}
        </div>

        <div className="min-w-0 lg:col-span-3">
          <Select
            id="users-status-filter"
            label={t('admin.users.statusLabel', 'Account status')}
            hideLabel={isMobile}
            value={statusFilter || ALL_VALUE}
            onValueChange={(v) => {
              setPage(0);
              setStatusFilter(v === ALL_VALUE ? '' : v);
            }}
            options={statusOptions}
            triggerClassName="max-[640px]:!min-h-[40px] max-[640px]:!h-10 max-[640px]:!text-xs"
          />
        </div>

        {!isMobile && (
          <div className={`min-w-0 ${roleTab === 'OFFICER' ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
            <Select
              id="users-sort-select"
              label={t('admin.users.sortLabel', 'Sort by')}
              value={sortOption}
              onValueChange={(v) => {
                setPage(0);
                setSortOption(v as 'newest' | 'name' | 'lastLogin');
              }}
              options={sortOptions}
            />
          </div>
        )}

        {roleTab === 'OFFICER' && (
          <div className="min-w-0 lg:col-span-2">
            <Select
              id="users-level-filter"
              label={t('admin.users.levelLabel', 'Level')}
              hideLabel={isMobile}
              value={levelFilter || ALL_VALUE}
              onValueChange={(v) => {
                setPage(0);
                setLevelFilter(v === ALL_VALUE ? '' : v);
              }}
              options={levelOptions}
              triggerClassName="max-[640px]:!min-h-[40px] max-[640px]:!h-10 max-[640px]:!text-xs"
            />
          </div>
        )}
      </div>

      {roleTab === 'OFFICER' && (
        <div className="civic-card grid gap-3 p-4 sm:grid-cols-2">
          <Select
            id="users-dept-filter"
            label={t('admin.users.deptLabel', 'Department')}
            value={departmentFilter || ALL_VALUE}
            onValueChange={(v) => {
              setPage(0);
              setDepartmentFilter(v === ALL_VALUE ? '' : v);
            }}
            options={deptOptions}
          />
          <Select
            id="users-ward-filter"
            label={t('admin.users.wardLabel', 'Ward')}
            value={wardFilter || ALL_VALUE}
            onValueChange={(v) => {
              setPage(0);
              setWardFilter(v === ALL_VALUE ? '' : v);
            }}
            options={wardOptions}
          />
        </div>
      )}

      {/* Compact Mobile List-Item View (<=640px) vs Desktop Table (>640px) */}
      {isMobile ? (
        listLoading ? (
          <div className="flex flex-col gap-2 pb-24" aria-busy="true">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="civic-glass grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 rounded-[16px] px-[14px] py-[12px]"
              >
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-44" />
                  <Skeleton className="h-3 w-28" />
                </div>
                <Skeleton className="h-9 w-9 rounded-full" />
              </div>
            ))}
          </div>
        ) : (usersPage?.content ?? []).length === 0 ? (
          <div className="civic-card flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface-muted/70 text-ink-muted">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-ink">
                {t('admin.users.empty', 'No user accounts match the current filters.')}
              </p>
              <p className="text-xs text-ink-muted">
                {t('admin.users.emptyHint', 'Try clearing filters or switching between Citizens and Officers.')}
              </p>
            </div>
            {hasActiveFilters && (
              <Button type="button" size="sm" variant="secondary" onClick={resetAllFilters}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {t('common.resetFilters', 'Reset filters')}
              </Button>
            )}
          </div>
        ) : (
          <ul className={`flex flex-col gap-2 ${(usersPage?.totalPages ?? 0) > 1 ? 'pb-2' : 'pb-24'}`}>
            {(usersPage?.content ?? []).map((u, idx) => {
              const st = u.status ?? 'ACTIVE';
              const badgeStyle = USER_STATUS_BADGE[st] ?? USER_STATUS_BADGE.ACTIVE;
              const copyValue = u.maskedEmail || u.maskedMobile || '';
              const isCopied = copiedId === (u.id ?? copyValue);
              const fullDate = u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : undefined;
              const initial = (u.fullName?.trim()?.[0] ?? '?').toUpperCase();
              const lastLoginText = u.lastLoginAt
                ? formatRelativeTime(u.lastLoginAt)
                : t('admin.users.neverLoggedIn', 'Never');

              return (
                <m.li
                  key={`${u.id ?? idx}-${rowsEpoch}`}
                  data-testid={`user-row-${u.id}`}
                  initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.22,
                    ease: MOTION_EASE_OUT,
                    delay: reduceMotion ? 0 : Math.min(idx, 9) * 0.04,
                  }}
                  onClick={() => handleSelectUser(u.id)}
                  className="civic-glass grid cursor-pointer grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 !rounded-[16px] px-[14px] py-[12px] transition-transform duration-150 active:scale-[0.98] motion-reduce:transform-none"
                >
                  {/* 40px Initial Avatar */}
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#4f8cff] via-[#6366f1] to-[#8b5cf6] text-sm font-bold text-white shadow-sm"
                  >
                    {initial}
                  </span>

                  {/* Middle 3-line Compact Content */}
                  <div className="min-w-0 space-y-0.5">
                    {/* Line 1: Name + status dot-chip */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[15px] font-semibold leading-tight text-ink">
                        {u.fullName}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-[2px] text-[11px] font-semibold leading-none ${badgeStyle.pill}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${badgeStyle.dot} ${
                            badgeStyle.pulse ? 'animate-pulse motion-reduce:animate-none' : ''
                          }`}
                        />
                        <span>{statusLabel(st)}</span>
                      </span>
                    </div>

                    {/* Line 2: Masked email + 28px copy button */}
                    <div className="flex items-center gap-1">
                      <span className="truncate font-ticket text-[13px] leading-tight text-ink-muted">
                        {u.maskedEmail || u.maskedMobile || '-'}
                      </span>
                      {copyValue && (
                        <button
                          type="button"
                          aria-label={t('admin.users.copyContactAria', 'Copy masked contact')}
                          title={t('common.copy', 'Copy')}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleCopyMaskedContact(u.id, copyValue);
                          }}
                          className="-my-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-[var(--glass-bg-hover)] hover:text-ink"
                        >
                          {isCopied ? (
                            <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>

                    {/* Line 3: Masked phone · last login (no dotted underline) */}
                    <div className="truncate text-xs leading-tight text-ink-muted">
                      {u.maskedEmail && u.maskedMobile ? (
                        <>
                          <span className="font-ticket">{u.maskedMobile}</span>
                          <span aria-hidden="true"> · </span>
                        </>
                      ) : null}
                      {u.lastLoginAt ? (
                        <time dateTime={u.lastLoginAt} title={fullDate} className="no-underline">
                          {lastLoginText}
                        </time>
                      ) : (
                        <span>{lastLoginText}</span>
                      )}
                    </div>
                  </div>

                  {/* 36px Round Glass Eye Action Button with 44px tap area via ::after */}
                  <button
                    type="button"
                    aria-label="Inspect user"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectUser(u.id);
                    }}
                    className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--glass-border-strong)] bg-[var(--glass-bg-muted)] text-ink backdrop-blur-md transition-colors hover:bg-[var(--glass-bg-hover)] hover:text-[var(--accent-solid)] after:absolute after:-inset-1 after:content-['']"
                  >
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  </button>
                </m.li>
              );
            })}
          </ul>
        )
      ) : (
        /* Modern Desktop Data Table (>640px) — unchanged */
        <div className="civic-table-wrap">
        {listLoading ? (
          <div className="space-y-3 p-5" aria-busy="true">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className="grid grid-cols-12 items-center gap-3 py-1">
                <Skeleton className="col-span-4 h-5 sm:col-span-3" />
                <Skeleton className="col-span-4 h-5 sm:col-span-3" />
                <Skeleton className="col-span-4 h-6 w-20 sm:col-span-2" />
                <Skeleton className="hidden h-4 sm:col-span-2 sm:block" />
                <Skeleton className="hidden h-9 w-24 justify-self-end sm:col-span-2 sm:block" />
              </div>
            ))}
          </div>
        ) : (usersPage?.content ?? []).length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface-muted/70 text-ink-muted">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-ink">
                {t('admin.users.empty', 'No user accounts match the current filters.')}
              </p>
              <p className="text-xs text-ink-muted">
                {t('admin.users.emptyHint', 'Try clearing filters or switching between Citizens and Officers.')}
              </p>
            </div>
            {hasActiveFilters && (
              <Button type="button" size="sm" variant="secondary" onClick={resetAllFilters}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {t('common.resetFilters', 'Reset filters')}
              </Button>
            )}
          </div>
        ) : (
          <table className="w-full text-left text-xs max-sm:block">
            <thead className="sticky top-0 z-10 border-b border-[var(--glass-border)] bg-[var(--glass-bg-elevated)] text-[11px] uppercase tracking-[0.08em] text-ink-muted backdrop-blur-md max-sm:hidden">
              <tr>
                <th className="px-5 py-3.5 font-semibold">{t('admin.users.colName', 'Name')}</th>
                <th className="px-5 py-3.5 font-semibold">
                  {t('admin.users.colContact', 'Masked contact')}
                </th>
                {roleTab === 'OFFICER' && (
                  <th className="px-5 py-3.5 font-semibold">
                    {t('admin.users.colRole', 'Scope / Role')}
                  </th>
                )}
                <th className="px-5 py-3.5 font-semibold">
                  {t('admin.users.colStatus', 'Status')}
                </th>
                <th className="px-5 py-3.5 font-semibold">
                  {t('admin.users.colLastLogin', 'Last login')}
                </th>
                <th className="px-5 py-3.5 text-right font-semibold">
                  {t('admin.users.colActions', 'Details')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 dark:divide-white/[0.06] max-sm:block max-sm:space-y-3 max-sm:divide-y-0 max-sm:p-3">
              {(usersPage?.content ?? []).map((u, idx) => {
                const st = u.status ?? 'ACTIVE';
                const badgeStyle = USER_STATUS_BADGE[st] ?? USER_STATUS_BADGE.ACTIVE;
                const copyValue = [u.maskedEmail, u.maskedMobile].filter(Boolean).join(' · ');
                const isCopied = copiedId === (u.id ?? copyValue);
                const fullDate = u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : undefined;

                return (
                  <tr
                    key={`${u.id ?? idx}-${rowsEpoch}`}
                    data-testid={`user-row-${u.id}`}
                    // Rows stagger-fade in 30ms apart (capped at 10 rows) when data loads or filters change
                    style={{ animationDelay: `${tableRowDelayMs(idx)}ms` }}
                    className="civic-row-stagger group h-14 transition-colors duration-150 hover:bg-[var(--surface-2)]/70 max-sm:block max-sm:h-auto max-sm:rounded-2xl max-sm:border max-sm:border-[var(--border)] max-sm:bg-[var(--surface-2)]/45 max-sm:p-4"
                  >
                    <td
                      data-label={t('admin.users.colName', 'Name')}
                      className="relative px-5 py-3.5 font-medium text-ink max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-3 max-sm:px-0 max-sm:py-1.5 max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:uppercase max-sm:before:tracking-wider max-sm:before:text-ink-muted max-sm:before:content-[attr(data-label)]"
                    >
                      {/* Thin accent indicator sliding in from left edge on desktop row hover */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-2 left-0 hidden w-[3px] -translate-x-1 rounded-r-full bg-[var(--accent)] opacity-0 transition-[transform,opacity] duration-150 group-hover:translate-x-0 group-hover:opacity-100 sm:block motion-reduce:transition-none"
                      />
                      <div className="text-right sm:text-left">
                        <div className="font-semibold text-ink">{u.fullName}</div>
                        {u.designation && (
                          <div className="text-[11px] text-ink-muted">{u.designation}</div>
                        )}
                      </div>
                    </td>

                    <td
                      data-label={t('admin.users.colContact', 'Masked contact')}
                      className="px-5 py-3.5 text-ink-muted max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-3 max-sm:px-0 max-sm:py-1.5 max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:uppercase max-sm:before:tracking-wider max-sm:before:text-ink-muted max-sm:before:content-[attr(data-label)]"
                    >
                      <div className="flex items-center gap-2 text-right sm:text-left">
                        <div className="space-y-0.5">
                          {u.maskedEmail && <div className="font-ticket">{u.maskedEmail}</div>}
                          {u.maskedMobile && <div className="font-ticket">{u.maskedMobile}</div>}
                        </div>
                        {copyValue && (
                          <button
                            type="button"
                            aria-label={t('admin.users.copyContactAria', 'Copy masked contact')}
                            title={t('common.copy', 'Copy')}
                            onClick={() => void handleCopyMaskedContact(u.id, copyValue)}
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-transparent text-ink-muted opacity-0 transition-[opacity,background-color,color,border-color] duration-150 hover:border-border hover:bg-surface hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 max-sm:opacity-100"
                          >
                            {isCopied ? (
                              <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>

                    {roleTab === 'OFFICER' && (
                      <td
                        data-label={t('admin.users.colRole', 'Scope / Role')}
                        className="px-5 py-3.5 text-ink-muted max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-3 max-sm:px-0 max-sm:py-1.5 max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:uppercase max-sm:before:tracking-wider max-sm:before:text-ink-muted max-sm:before:content-[attr(data-label)]"
                      >
                        <div className="flex flex-col gap-0.5 text-right sm:text-left">
                          <span className="font-ticket font-semibold text-ink">
                            L{u.level ?? 0}
                          </span>
                          <span>{u.departmentName ?? '-'}</span>
                          {u.wardName && <span>{u.wardName}</span>}
                        </div>
                      </td>
                    )}

                    <td
                      data-label={t('admin.users.colStatus', 'Status')}
                      className="px-5 py-3.5 max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-3 max-sm:px-0 max-sm:py-1.5 max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:uppercase max-sm:before:tracking-wider max-sm:before:text-ink-muted max-sm:before:content-[attr(data-label)]"
                    >
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeStyle.pill}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${badgeStyle.dot} ${
                            badgeStyle.pulse ? 'animate-pulse motion-reduce:animate-none' : ''
                          }`}
                        />
                        <span>{statusLabel(st)}</span>
                      </span>
                    </td>

                    <td
                      data-label={t('admin.users.colLastLogin', 'Last login')}
                      className="px-5 py-3.5 font-ticket text-ink-muted max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-3 max-sm:px-0 max-sm:py-1.5 max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:uppercase max-sm:before:tracking-wider max-sm:before:text-ink-muted max-sm:before:content-[attr(data-label)]"
                    >
                      {u.lastLoginAt ? (
                        <time
                          dateTime={u.lastLoginAt}
                          title={fullDate}
                          className="cursor-help underline decoration-border-strong/50 decoration-dotted underline-offset-4"
                        >
                          {formatRelativeTime(u.lastLoginAt)}
                        </time>
                      ) : (
                        t('admin.users.neverLoggedIn', 'Never')
                      )}
                    </td>

                    <td className="px-5 py-3.5 text-right max-sm:mt-2 max-sm:flex max-sm:justify-end max-sm:border-t max-sm:border-border/50 max-sm:px-0 max-sm:pb-0 max-sm:pt-3">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        leftIcon={
                          <Eye
                            className="h-3.5 w-3.5 transition-transform duration-150 group-hover/inspect:translate-x-0.5 motion-reduce:transform-none"
                            aria-hidden="true"
                          />
                        }
                        className="group/inspect whitespace-nowrap hover:border-[var(--accent)]/50 hover:text-[var(--accent-solid)]"
                        onClick={() => handleSelectUser(u.id)}
                      >
                        {t('admin.users.viewDetails', 'Inspect')}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      )}

      {/* Server-side pagination (5 per page) */}
      {(usersPage?.totalPages ?? 0) > 1 && (
        <div className="civic-card flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-ink-muted max-[640px]:mb-24">
          <span className="font-ticket font-medium">
            {t('common.pageOf', 'Page {{page}} of {{total}}', {
              page: (usersPage?.page ?? 0) + 1,
              total: usersPage?.totalPages ?? 1,
            })}
            {usersPage?.totalElements !== undefined && (
              <span className="ml-2 text-ink-muted/80">· {usersPage.totalElements} total</span>
            )}
          </span>
          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={usersPage?.first}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="max-[640px]:!min-h-[40px] max-[640px]:!px-3"
            >
              {t('common.previous', 'Previous')}
            </Button>
            {Array.from({ length: Math.min(usersPage?.totalPages ?? 1, 3) }, (_, i) => {
              const total = usersPage?.totalPages ?? 1;
              const current = usersPage?.page ?? 0;
              let pageNum = i;
              if (total > 3) {
                const start = Math.max(0, Math.min(current - 1, total - 3));
                pageNum = start + i;
              }
              const active = pageNum === current;
              return (
                <button
                  key={pageNum}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setPage(pageNum)}
                  className={`inline-flex h-10 min-w-[36px] items-center justify-center rounded-full px-2.5 font-ticket text-xs font-semibold transition-all sm:min-w-[40px] sm:px-3 ${
                    active
                      ? 'bg-gradient-to-r from-[#4f8cff] to-[#8b5cf6] text-white shadow-sm'
                      : 'border border-[var(--glass-border-strong)] bg-[var(--glass-bg-muted)] text-ink hover:bg-[var(--glass-bg-hover)]'
                  }`}
                >
                  {pageNum + 1}
                </button>
              );
            })}
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={usersPage?.last}
              onClick={() => setPage((p) => p + 1)}
              className="max-[640px]:!min-h-[40px] max-[640px]:!px-3"
            >
              {t('common.next', 'Next')}
            </Button>
          </div>
        </div>
      )}

      {/* Right-side Detail Drawer */}
      <DialogPrimitive.Root
        open={Boolean(selectedUserId)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedUserId(null);
            setRevealedContact(null);
          }
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="civic-drawer-overlay fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
          <DialogPrimitive.Content className="civic-drawer-content civic-ai-drawer fixed z-50 flex w-full flex-col overflow-hidden border border-border bg-surface shadow-floating focus:outline-none dark:border-white/[0.08] max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:max-h-[86dvh] max-sm:rounded-t-[24px] max-sm:border-x-0 max-sm:border-b-0 max-sm:pb-[env(safe-area-inset-bottom)] sm:inset-y-0 sm:right-0 sm:left-auto sm:max-w-xl sm:rounded-l-[24px] sm:border-y-0 sm:border-r-0">
            <div aria-hidden="true" className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-border-strong/60 sm:hidden" />
            <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:p-5 dark:border-white/[0.08]">
              <div className="min-w-0">
                <DialogPrimitive.Title className="text-base font-bold text-ink sm:text-lg">
                  {t('admin.users.drawerTitle', 'User account details')}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-1 text-xs text-ink-muted">
                  {t(
                    'admin.users.drawerPrivacyNote',
                    'Contact details stay masked by default. Anonymous complaint links are never shown here.'
                  )}
                </DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close
                aria-label="Close drawer"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink sm:h-11 sm:w-11"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </DialogPrimitive.Close>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 text-sm sm:space-y-5 sm:p-5">
              {detailLoading || !userDetail ? (
                <Skeleton className="h-56 w-full rounded-3xl" />
              ) : (
                <>
                  {/* Identity & status */}
                  <section className="space-y-3 rounded-2xl border border-border bg-surface-muted/30 p-3.5 shadow-card sm:rounded-3xl sm:p-4 dark:border-white/[0.08]">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="break-words text-base font-bold text-ink">{userDetail.fullName}</h3>
                        <p className="text-xs text-ink-muted">
                          {userDetail.role === 'ADMIN'
                            ? t('nav.superAdmin', 'Super admin')
                            : userDetail.role === 'OFFICER'
                              ? `${userDetail.designation ?? 'Officer'} (L${userDetail.level ?? 0})`
                              : t('admin.users.citizensTab', 'Citizen')}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          (USER_STATUS_BADGE[userDetail.status ?? 'ACTIVE'] ?? USER_STATUS_BADGE.ACTIVE).pill
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${
                            (USER_STATUS_BADGE[userDetail.status ?? 'ACTIVE'] ?? USER_STATUS_BADGE.ACTIVE).dot
                          } ${
                            (USER_STATUS_BADGE[userDetail.status ?? 'ACTIVE'] ?? USER_STATUS_BADGE.ACTIVE).pulse
                              ? 'animate-pulse motion-reduce:animate-none'
                              : ''
                          }`}
                        />
                        <span>{statusLabel(userDetail.status)}</span>
                      </span>
                    </div>

                    <dl className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2 sm:gap-2">
                      <div className="min-w-0">
                        <dt className="text-ink-muted">{t('admin.users.colContact', 'Masked contact')}</dt>
                        <dd className="mt-0.5 break-all font-ticket text-ink">
                          <div>{userDetail.maskedEmail ?? '-'}</div>
                          <div>{userDetail.maskedMobile ?? '-'}</div>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-muted">{t('admin.users.colLastLogin', 'Last login')}</dt>
                        <dd className="mt-0.5 font-ticket text-ink">
                          {userDetail.lastLoginAt
                            ? new Date(userDetail.lastLoginAt).toLocaleString()
                            : t('admin.users.neverLoggedIn', 'Never')}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-muted">{t('admin.users.createdLabel', 'Registered')}</dt>
                        <dd className="mt-0.5 font-ticket text-ink">
                          {userDetail.createdAt
                            ? new Date(userDetail.createdAt).toLocaleDateString()
                            : '-'}
                        </dd>
                      </div>
                      {userDetail.wardName && (
                        <div>
                          <dt className="text-ink-muted">{t('admin.users.wardLabel', 'Ward')}</dt>
                          <dd className="mt-0.5 text-ink">
                            {userDetail.wardNumber} - {userDetail.wardName}
                          </dd>
                        </div>
                      )}
                    </dl>

                    {revealedContact && revealedContact.userId === userDetail.id && (
                      <div className="rounded-2xl border border-brand/40 bg-brand-soft p-3 text-xs">
                        <div className="font-semibold text-brand">
                          {t('admin.users.revealedHeading', 'Unmasked contact (logged)')}
                        </div>
                        <div className="mt-1 space-y-0.5 break-all font-ticket text-ink">
                          <div>{revealedContact.email ?? '-'}</div>
                          <div>{revealedContact.mobile ?? '-'}</div>
                        </div>
                      </div>
                    )}

                    {userDetail.suspensionReason && (
                      <div className="rounded-2xl border border-crimson/40 bg-crimson-bg p-3 text-xs text-crimson">
                        <span className="font-semibold">{t('admin.users.statuses.SUSPENDED')}: </span>
                        <span>{userDetail.suspensionReason}</span>
                      </div>
                    )}

                    {userDetail.restrictionReason && (
                      <div className="rounded-2xl border border-amber-signal/45 bg-amber-bg p-3 text-xs text-amber-text">
                        <span className="font-semibold">{t('admin.users.statuses.RESTRICTED')}: </span>
                        <span>{userDetail.restrictionReason}</span>
                      </div>
                    )}

                    {isAnonymized && (
                      <div className="rounded-2xl border border-border bg-surface p-3 text-xs text-ink-muted">
                        {t(
                          'admin.users.anonymizedBanner',
                          'This account is permanently anonymized and cannot be reactivated or unmasked.'
                        )}
                      </div>
                    )}
                  </section>

                  {/* Actions */}
                  {!isProtectedAdmin && !isAnonymized && (
                    <section className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 sm:flex sm:flex-wrap">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="max-sm:w-full"
                        onClick={() => openActionDialog('reveal')}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('admin.users.revealContactBtn', 'Reveal contact')}
                      </Button>

                      {userDetail.active ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          className="max-sm:w-full"
                          onClick={() => openActionDialog('suspend')}
                        >
                          <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('admin.users.suspendBtn', 'Suspend')}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          className="max-sm:w-full"
                          onClick={() => openActionDialog('reactivate')}
                        >
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('admin.users.reactivateBtn', 'Reactivate')}
                        </Button>
                      )}

                      {userDetail.role === 'CITIZEN' &&
                        userDetail.active &&
                        (!userDetail.postingRestricted ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="max-sm:w-full"
                            onClick={() => openActionDialog('restrict')}
                          >
                            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            {t('admin.users.restrictPostingBtn', 'Restrict posting')}
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="max-sm:w-full"
                            onClick={() => openActionDialog('allow')}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            {t('admin.users.allowPostingBtn', 'Allow posting')}
                          </Button>
                        ))}

                      {userDetail.role === 'CITIZEN' && userDetail.active && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="max-sm:w-full"
                          onClick={() => openActionDialog('reset')}
                        >
                          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('admin.users.sendResetBtn', 'Send password reset')}
                        </Button>
                      )}

                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-crimson hover:bg-crimson-bg max-sm:w-full min-[380px]:max-sm:col-span-2"
                        onClick={() => openActionDialog('anonymize')}
                      >
                        <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('admin.users.anonymizeBtn', 'Anonymize')}
                      </Button>
                    </section>
                  )}

                  {/* Aggregate complaint counts */}
                  <section className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <h4 className="font-bold text-ink">
                        {t(
                          'admin.users.complaintCountsTitle',
                          'Complaint counts by status (aggregate only)'
                        )}
                      </h4>
                      <span className="font-ticket font-semibold text-ink">
                        {t('admin.users.totalComplaints', 'Total complaints')}:{' '}
                        {userDetail.totalComplaints ?? 0}
                      </span>
                    </div>
                    {countEntries.length === 0 ? (
                      <p className="text-xs text-ink-muted">
                        {t('admin.users.noComplaints', 'No complaint records found.')}
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3">
                        {countEntries.map(([stKey, cnt]) => (
                          <div
                            key={stKey}
                            className="flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-border px-3 py-1.5 text-xs dark:border-white/[0.08]"
                          >
                            <span className="min-w-0 truncate text-ink-muted">{stKey}</span>
                            <span className="shrink-0 font-ticket font-semibold text-ink">{cnt}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Recent admin actions on this user */}
                  <section className="space-y-2">
                    <h4 className="text-xs font-bold text-ink">
                      {t('admin.users.recentActionsTitle', 'Recent admin actions on this account')}
                    </h4>
                    {(recentAudit?.content ?? []).length === 0 ? (
                      <p className="text-xs text-ink-muted">
                        {t(
                          'admin.users.noRecentActions',
                          'No admin actions recorded for this account yet.'
                        )}
                      </p>
                    ) : (
                      <ul className="divide-y divide-border rounded-2xl border border-border text-xs dark:divide-white/[0.06] dark:border-white/[0.08]">
                        {(recentAudit?.content ?? []).map((entry) => (
                          <li key={entry.id} className="space-y-0.5 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                              <span className="font-ticket font-semibold text-ink">
                                {entry.action}
                              </span>
                              <span className="font-ticket text-ink-muted">
                                {entry.createdAt
                                  ? new Date(entry.createdAt).toLocaleString()
                                  : '-'}
                              </span>
                            </div>
                            {entry.reason && <div className="break-words text-ink">{entry.reason}</div>}
                            <div className="break-all text-[11px] text-ink-muted">
                              {entry.actorEmail ?? '-'}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </>
              )}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Action Confirmation Dialog */}
      {activeDialog && (
        <Dialog
          open={Boolean(activeDialog)}
          onOpenChange={(open) => {
            if (!open) setActiveDialog(null);
          }}
          title={dialogMeta[activeDialog].title}
          description={dialogMeta[activeDialog].desc}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              actionMutation.mutate();
            }}
            className="space-y-4"
          >
            {activeDialog === 'reveal' && (
              <div className="flex items-start gap-2 rounded-2xl border border-amber-signal/45 bg-amber-bg p-3 text-xs text-amber-text">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {t(
                    'admin.users.revealNotice',
                    'Viewing full email and mobile details is recorded permanently in the admin audit log with your reason and IP.'
                  )}
                </span>
              </div>
            )}

            {activeDialog === 'anonymize' && (
              <div className="space-y-3">
                <div className="flex items-start gap-2 rounded-2xl border border-crimson/40 bg-crimson-bg p-3 text-xs text-crimson">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{dialogMeta.anonymize.desc}</span>
                </div>
                <Input
                  id="anonymize-phrase"
                  label={t('admin.users.confirmPhraseLabel', 'Type {{phrase}} to confirm', {
                    phrase: 'ANONYMIZE',
                  })}
                  value={confirmPhraseInput}
                  onChange={(e) => setConfirmPhraseInput(e.target.value)}
                  placeholder={t('admin.users.confirmPhrasePlaceholder', 'ANONYMIZE')}
                  required
                />
              </div>
            )}

            <Input
              id="user-action-reason"
              label={
                requiresReason
                  ? t('admin.users.reasonLabel', 'Audit reason (required, min 5 chars)')
                  : t('admin.users.reasonOptionalLabel', 'Audit reason (optional)')
              }
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              placeholder={t(
                'admin.users.reasonPlaceholder',
                'Explain why this administrative action is needed...'
              )}
              required={requiresReason}
            />

            {actionError && (
              <div
                role="alert"
                className="space-y-2 rounded-2xl border border-crimson/40 bg-crimson-bg p-3 text-xs text-crimson"
              >
                <p>{actionError}</p>
                {isConflictError && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => void refreshSelectedAndList()}
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('admin.reloadLatest', 'Reload the latest and re-apply')}
                  </Button>
                )}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setActiveDialog(null)}
              >
                {t('common.cancel', 'Cancel')}
              </Button>
              <Button
                type="submit"
                variant={dialogMeta[activeDialog].danger ? 'danger' : 'primary'}
                loading={actionMutation.isPending}
                disabled={reasonInvalid || phraseInvalid}
              >
                {dialogMeta[activeDialog].submitLabel}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
};
