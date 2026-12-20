import React from 'react';
import { Toaster, toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';

// eslint-disable-next-line react-refresh/only-export-components
export { toast };

export const AppToaster: React.FC = () => {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      theme={resolvedTheme}
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast:
            'border border-[var(--glass-border-strong)] bg-[var(--glass-bg-modal)] backdrop-blur-xl text-ink shadow-[var(--glass-shadow-hover)] rounded-[20px] px-4 py-3',
        },
      }}
    />
  );
};
