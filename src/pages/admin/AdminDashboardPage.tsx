import React, { Suspense, lazy, useRef, useState } from 'react';
import {
  BarChart3,
  Building2,
  ChevronDown,
  Clock,
  FileText,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { HeroPanel } from '@/components/ui/HeroPanel';
import { Skeleton } from '@/components/ui/Skeleton';
import { ADMIN_SECTION_ENTER, MOTION_EASE_OUT } from '@/tokens/motion';
import {
  CategoriesPanel,
  SlaPoliciesPanel,
  SystemAndAuditPanel,
} from './AdminConfigPanels';
import {
  DepartmentsPanel,
  OfficersPanel,
  WardsPanel,
} from './AdminMasterPanels';
import { AdminUsersPanel } from './AdminUsersPanel';

const AdminAnalyticsPage = lazy(() => import('./AdminAnalyticsPage'));

type AdminTab =
  | 'users'
  | 'departments'
  | 'officers'
  | 'wardsAndCategories'
  | 'sla'
  | 'settings'
  | 'audit'
  | 'analytics';

const AnalyticsSkeletonFallback: React.FC = () => (
  <div className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-3">
      <Skeleton className="h-24 w-full rounded-3xl" />
      <Skeleton className="h-24 w-full rounded-3xl" />
      <Skeleton className="h-24 w-full rounded-3xl" />
    </div>
    <div className="grid gap-6 lg:grid-cols-2">
      <Skeleton className="h-72 w-full rounded-3xl" />
      <Skeleton className="h-72 w-full rounded-3xl" />
    </div>
  </div>
);

export const AdminDashboardPage: React.FC = () => {
  const { t } = useTranslation();
  const reduceMotion = Boolean(useReducedMotion());
  const [tab, setTab] = useState<AdminTab>('users');
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const prevIndexRef = useRef(0);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const tabs: ReadonlyArray<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'users', label: t('admin.tabs.users', 'Users'), icon: Users },
    { id: 'departments', label: t('admin.tabs.departments', 'Departments'), icon: Building2 },
    { id: 'officers', label: t('admin.tabs.officers', 'Officers'), icon: ShieldCheck },
    {
      id: 'wardsAndCategories',
      label: t('admin.tabs.wardsAndCategories', 'Wards and categories'),
      icon: MapPin,
    },
    { id: 'sla', label: t('admin.tabs.sla', 'SLA policies'), icon: Clock },
    { id: 'settings', label: t('admin.tabs.settings', 'Settings'), icon: Settings },
    { id: 'audit', label: t('admin.tabs.audit', 'Audit log'), icon: FileText },
    { id: 'analytics', label: t('admin.tabs.analytics', 'Analytics'), icon: BarChart3 },
  ];

  const handleTabChange = (nextTab: AdminTab) => {
    const nextIdx = tabs.findIndex((item) => item.id === nextTab);
    if (nextIdx !== -1 && nextIdx !== prevIndexRef.current) {
      setSlideDir(nextIdx > prevIndexRef.current ? 1 : -1);
      prevIndexRef.current = nextIdx;
    }
    setTab(nextTab);
    setMobileNavOpen(false);
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIndex = (index + 1) % tabs.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = tabs.length - 1;
    }
    if (nextIndex === null) return;
    e.preventDefault();
    const target = tabs[nextIndex];
    handleTabChange(target.id);
    tabRefs.current[target.id]?.focus();
  };

  const activeItem = tabs.find((item) => item.id === tab) ?? tabs[0];
  const ActiveIcon = activeItem.icon;

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 py-4">
      <m.div {...ADMIN_SECTION_ENTER(0, reduceMotion)}>
        <HeroPanel
          tagline={t('app.title', 'CivicCare')}
          title={t('nav.adminPortal', 'Admin portal')}
          subtitle={t(
            'admin.subtitle',
            'Single super-admin console for user governance, officers, departments, wards, SLA policies, and audit logs.'
          )}
          badge={
            <span
              data-testid="super-admin-role-badge"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-solid)] backdrop-blur-md"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('nav.superAdmin', 'Super admin')}</span>
            </span>
          }
        />
      </m.div>

      <div
        className={`grid gap-6 lg:items-start ${
          sidebarCollapsed ? 'lg:grid-cols-[84px_1fr]' : 'lg:grid-cols-[250px_1fr]'
        }`}
      >
        {/* Collapsible Glass Sidebar (desktop) & Glass Accordion Selector (mobile/tablet) */}
        <m.aside
          {...ADMIN_SECTION_ENTER(1, reduceMotion)}
          aria-label="Admin sections"
          className="civic-card p-3 lg:sticky lg:top-[calc(var(--navbar-height,72px)+16px)]"
        >
          {/* Mobile / Tablet collapse button */}
          <div className="flex items-center justify-between gap-2 lg:hidden">
            <button
              type="button"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((o) => !o)}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[14px] border border-[var(--glass-border-strong)] bg-[var(--glass-bg-muted)] px-3.5 py-2 text-sm font-semibold text-ink"
            >
              <span className="inline-flex items-center gap-2">
                <ActiveIcon className="h-4 w-4 text-[var(--accent-solid)]" aria-hidden="true" />
                <span>{activeItem.label}</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 text-ink-muted transition-transform duration-150 ${
                  mobileNavOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Desktop sidebar header with collapse toggle */}
          <div
            className={`hidden items-center pb-2 lg:flex ${
              sidebarCollapsed ? 'justify-center' : 'justify-between px-2'
            }`}
          >
            {!sidebarCollapsed && (
              <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                {t('admin.navigation', 'Console')}
              </span>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-[var(--glass-bg-hover)] hover:text-ink"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Admin sections"
            className={`${mobileNavOpen ? 'mt-2.5 grid gap-1' : 'hidden'} lg:mt-0 lg:grid lg:gap-1`}
          >
            {tabs.map((item, idx) => {
              const active = item.id === tab;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    tabRefs.current[item.id] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`admin-tab-${item.id}`}
                  data-testid={`admin-tab-${item.id}`}
                  aria-selected={active}
                  aria-controls={`admin-panel-${item.id}`}
                  tabIndex={active ? 0 : -1}
                  title={sidebarCollapsed ? item.label : undefined}
                  onClick={() => handleTabChange(item.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`relative flex min-h-[44px] w-full items-center gap-2.5 rounded-[14px] px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    sidebarCollapsed ? 'lg:justify-center lg:px-0' : ''
                  } ${
                    active
                      ? 'text-ink'
                      : 'text-ink-muted hover:bg-[var(--glass-bg-hover)] hover:text-ink'
                  }`}
                >
                  {active && (
                    <m.span
                      layoutId={reduceMotion ? undefined : 'admin-sidebar-active'}
                      transition={{ duration: 0.22, ease: MOTION_EASE_OUT }}
                      aria-hidden="true"
                      className="absolute inset-0 -z-10 rounded-[14px] border border-[var(--glass-border-strong)] bg-[var(--glass-bg-elevated)] shadow-xs"
                    />
                  )}
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-[var(--accent-solid)]' : 'text-ink-muted'
                    }`}
                    aria-hidden="true"
                  />
                  <span className={sidebarCollapsed ? 'lg:sr-only' : 'truncate'}>{item.label}</span>
                </button>
              );
            })}
          </div>
        </m.aside>

        {/* Active Admin Panel */}
        <m.div {...ADMIN_SECTION_ENTER(2, reduceMotion)} className="min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={tab}
              role="tabpanel"
              id={`admin-panel-${tab}`}
              aria-labelledby={`admin-tab-${tab}`}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: slideDir * 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: slideDir * -10 }}
              transition={{ duration: reduceMotion ? 0.12 : 0.26, ease: MOTION_EASE_OUT }}
            >
              {tab === 'users' && <AdminUsersPanel />}
              {tab === 'departments' && <DepartmentsPanel />}
              {tab === 'officers' && <OfficersPanel />}
              {tab === 'wardsAndCategories' && (
                <div className="space-y-8">
                  <section className="space-y-3">
                    <h2 className="text-base font-bold text-ink">{t('admin.tabs.wards', 'Wards')}</h2>
                    <WardsPanel />
                  </section>
                  <section className="space-y-3 border-t border-[var(--glass-border)] pt-6">
                    <h2 className="text-base font-bold text-ink">
                      {t('admin.tabs.categories', 'Categories')}
                    </h2>
                    <CategoriesPanel />
                  </section>
                </div>
              )}
              {tab === 'sla' && <SlaPoliciesPanel />}
              {tab === 'settings' && <SystemAndAuditPanel section="settings" />}
              {tab === 'audit' && <SystemAndAuditPanel section="audit" />}
              {tab === 'analytics' && (
                <Suspense fallback={<AnalyticsSkeletonFallback />}>
                  <AdminAnalyticsPage />
                </Suspense>
              )}
            </m.div>
          </AnimatePresence>
        </m.div>
      </div>
    </div>
  );
};
export default AdminDashboardPage;
