import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldOff } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export const ForbiddenPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();

  const homePath =
    user?.role === 'ADMIN'
      ? '/admin'
      : user?.role === 'OFFICER'
      ? '/officer'
      : user?.role === 'CITIZEN'
      ? '/citizen'
      : '/login';

  return (
    <div className="civic-card mx-auto mt-16 max-w-md p-6 sm:p-8">
      <div className="flex items-center gap-2.5 text-crimson">
        <ShieldOff className="h-5 w-5 shrink-0" aria-hidden="true" />
        <h1 className="text-xl font-bold">{t('errors.forbiddenTitle')}</h1>
      </div>
      <p className="mt-3 text-sm text-ink-muted">{t('errors.forbiddenMessage')}</p>
      <Link
        to={homePath}
        className="civic-btn-glow mt-5 inline-flex min-h-[44px] items-center rounded-full bg-brand px-5 py-2 text-sm font-semibold text-brand-fg transition-colors hover:bg-brand-hover"
      >
        {t('errors.goHome')}
      </Link>
    </div>
  );
};
