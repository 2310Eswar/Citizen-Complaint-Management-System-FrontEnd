import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';

export const NotFoundPage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="civic-card mx-auto mt-16 max-w-md p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted text-ink-muted">
        <Compass className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-xl font-bold text-ink">
        {t('errors.notFoundTitle', '404 - Page not found')}
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        {t(
          'errors.notFoundMessage',
          'The page you requested does not exist or may have moved.'
        )}
      </p>
      <div className="mt-6">
        <Link to="/">
          <Button variant="primary">{t('errors.goHome', 'Return to dashboard')}</Button>
        </Link>
      </div>
    </div>
  );
};
