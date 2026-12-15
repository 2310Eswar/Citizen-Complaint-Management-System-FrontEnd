import React, { useEffect } from 'react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { getEnabledMockGroups } from '@/api/mockConfig';

export const SwUpdatePrompt: React.FC = () => {
  const { t } = useTranslation();

  useEffect(() => {
    // Avoid registering PWA Workbox SW at `/` when MSW mockServiceWorker is active at `/`.
    if (
      import.meta.env.MODE === 'test' ||
      getEnabledMockGroups().size > 0 ||
      typeof navigator === 'undefined' ||
      !('serviceWorker' in navigator)
    ) {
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
