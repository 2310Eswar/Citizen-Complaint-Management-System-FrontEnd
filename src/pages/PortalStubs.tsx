import React from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';

export const CitizenPortalPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <div
      className="civic-card mx-auto mt-8 max-w-3xl p-6"
      data-testid="citizen-portal"
    >
      <h1 className="text-xl font-bold text-ink">
        {t('portal.welcome', { name: user?.fullName ?? '' })}
      </h1>
      <p className="mt-1 text-xs text-ink-muted">{t('portal.roleBadge', { role: user?.role })}</p>
      <p className="mt-4 max-w-[72ch] text-sm text-ink">{t('portal.citizenSummary')}</p>
    </div>
  );
};

export const OfficerPortalPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <div
      className="civic-card mx-auto mt-8 max-w-3xl p-6"
      data-testid="officer-portal"
    >
      <h1 className="text-xl font-bold text-ink">
        {t('portal.welcome', { name: user?.fullName ?? '' })}
      </h1>
      <div className="mt-1 flex flex-wrap gap-3 text-xs text-ink-muted">
        <span>{t('portal.roleBadge', { role: user?.role })}</span>
        <span>{t('portal.levelBadge', { level: user?.level ?? 0 })}</span>
      </div>
      <p className="mt-4 max-w-[72ch] text-sm text-ink">{t('portal.officerSummary')}</p>
    </div>
  );
};

export const AdminPortalPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <div
      className="civic-card mx-auto mt-8 max-w-3xl p-6"
      data-testid="admin-portal"
    >
      <h1 className="text-xl font-bold text-ink">
        {t('portal.welcome', { name: user?.fullName ?? '' })}
      </h1>
      <p className="mt-1 text-xs text-ink-muted">{t('portal.roleBadge', { role: user?.role })}</p>
      <p className="mt-4 max-w-[72ch] text-sm text-ink">{t('portal.adminSummary')}</p>
    </div>
  );
};
