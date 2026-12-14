import React, { useEffect } from 'react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';

export const SwUpdatePrompt: React.FC = () => {
  const { t } = useTranslation();

  useEffect(() => {
    if (import.meta.env.MODE === 'test' || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    let cancelled = false;
    void import('virtual:pwa-register')
      .then(({ registerSW }) => {
        if (cancelled) return;
        const updateSW = registerSW({
          onNeedRefresh() {
            toast.info(t('app.updateAvailable', 'A new version is available.'), {
              duration: 15_000,
              action: {
                label: t('app.reloadToUpdate', 'Update'),
                onClick: () => {
                  void updateSW(true);
                },
              },
            });
          },
        });
      })
      .catch(() => {
        // Ignore in dev/non-PWA contexts
      });

    return () => {
      cancelled = true;
    };
  }, [t]);

  return null;
};
