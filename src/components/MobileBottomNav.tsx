import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BarChart3, FilePlus2, Home, LogIn, User as UserIcon, UserPlus } from 'lucide-react';
import type { UserProfile } from '@/types';

interface MobileBottomNavProps {
  user: UserProfile | null;
  isAuthenticated: boolean;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ user, isAuthenticated }) => {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  const isLinkActive = (path: string) =>
    path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);

  const portalPath =
    user?.role === 'ADMIN' ? '/admin' : user?.role === 'OFFICER' ? '/officer' : '/citizen';

  const bottomNavItems =
    isAuthenticated && user
      ? [
          {
            to: portalPath,
            label:
              user.role === 'ADMIN'
                ? t('nav.adminShort', 'Admin')
                : user.role === 'OFFICER'
                  ? t('nav.queueShort', 'Queue')
                  : t('nav.homeShort', 'Reports'),
            icon: Home,
          },
          ...(user.role === 'CITIZEN'
            ? [
                {
                  to: '/citizen/report',
                  label: t('nav.reportShort', 'Report'),
                  icon: FilePlus2,
                },
              ]
            : user.role === 'ADMIN'
              ? [
                  {
                    to: '/admin/analytics',
                    label: t('admin.tabs.analytics', 'Analytics'),
                    icon: BarChart3,
                  },
                ]
              : [
                  {
                    to: '/public/sla-report',
                    label: t('nav.slaShort', 'SLA'),
                    icon: BarChart3,
                  },
                ]),
          {
            to: '/profile',
            label: t('nav.profile', 'Profile'),
            icon: UserIcon,
          },
        ]
      : [
          { to: '/', label: t('nav.homeShort', 'Home'), icon: Home },
          {
            to: '/public/sla-report',
            label: t('nav.slaShort', 'SLA'),
            icon: BarChart3,
          },
          { to: '/login', label: t('nav.login', 'Sign in'), icon: LogIn },
          { to: '/register', label: t('nav.register', 'Register'), icon: UserPlus },
        ];

  return (
    <nav
      aria-label={t('nav.mobileBottom', 'Mobile navigation')}
      className="civic-bottom-nav md:hidden"
    >
      <ul className="grid auto-cols-fr grid-flow-col items-center gap-1 p-1.5">
        {bottomNavItems.map((item) => {
          const Icon = item.icon;
          const active = isLinkActive(item.to);
          return (
            <li key={item.to}>
              <Link
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-[16px] px-2 py-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--glass-bg-elevated)] text-[var(--accent-solid)] shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="h-1 w-4 rounded-full bg-gradient-to-r from-[#4f8cff] to-[#22d3c5]"
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default MobileBottomNav;
