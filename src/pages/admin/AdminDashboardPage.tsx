import React, { Suspense, lazy, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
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
import { AdminTabs, type AdminTabItem } from './AdminTabs';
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
  const prevIndexRef = useRef(0);

  const tabs: ReadonlyArray<AdminTabItem<AdminTab>> = [
    { id: 'users', label: t('admin.tabs.users', 'Users') },
    { id: 'departments', label: t('admin.tabs.departments', 'Departments') },
    { id: 'officers', label: t('admin.tabs.officers', 'Officers') },
    {
      id: 'wardsAndCategories',
      label: t('admin.tabs.wardsAndCategories', 'Wards and categories'),
    },
    { id: 'sla', label: t('admin.tabs.sla', 'SLA policies') },
    { id: 'settings', label: t('admin.tabs.settings', 'Settings') },
    { id: 'audit', label: t('admin.tabs.audit', 'Audit log') },
    { id: 'analytics', label: t('admin.tabs.analytics', 'Analytics') },
  ];

  const handleTabChange = (nextTab: AdminTab) => {
    const nextIdx = tabs.findIndex((item) => item.id === nextTab);
    if (nextIdx !== -1 && nextIdx !== prevIndexRef.current) {
      setSlideDir(nextIdx > prevIndexRef.current ? 1 : -1);
      prevIndexRef.current = nextIdx;
    }
    setTab(nextTab);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 py-4">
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
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-solid)]"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('nav.superAdmin', 'Super admin')}</span>
            </span>
          }
        />
      </m.div>

      <m.div {...ADMIN_SECTION_ENTER(1, reduceMotion)}>
        <AdminTabs
          tabs={tabs}
          activeTab={tab}
          onChange={handleTabChange}
          ariaLabel="Admin sections"
        />
      </m.div>

      <m.div {...ADMIN_SECTION_ENTER(2, reduceMotion)}>
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={tab}
            role="tabpanel"
            id={`admin-panel-${tab}`}
            aria-labelledby={`admin-tab-${tab}`}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: slideDir * 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: slideDir * -10 }}
            transition={{ duration: reduceMotion ? 0.12 : 0.25, ease: MOTION_EASE_OUT }}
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
                <section className="space-y-3 border-t border-border pt-6">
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
  );
};
export default AdminDashboardPage;
