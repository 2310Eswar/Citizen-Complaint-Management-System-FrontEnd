import React from 'react';
import { useNavigate } from 'react-router-dom';
import { m, useReducedMotion } from 'motion/react';
import { useTranslation } from 'react-i18next';

export interface AuthModeToggleProps {
  active: 'login' | 'register';
}

/**
 * Animated segmented pill switcher ("Log in" / "Sign up") matching the split-screen
 * auth transition, using a spring-animated active pill when switching modes.
 */
export const AuthModeToggle: React.FC<AuthModeToggleProps> = ({ active }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const reduce = Boolean(useReducedMotion());

  const tabs: Array<{ id: 'login' | 'register'; label: string; to: string }> = [
    { id: 'login', label: t('auth.loginTab', 'Log in'), to: '/login' },
    { id: 'register', label: t('auth.signupTab', 'Sign up'), to: '/register' },
  ];

  return (
    <div
      role="tablist"
      aria-label={t('auth.modeSwitchLabel', 'Authentication mode')}
      className="grid grid-cols-2 rounded-full border border-[var(--glass-border-strong)] bg-[var(--glass-bg-muted)] p-1 backdrop-blur-md"
    >
      {tabs.map((tab) => {
        const isSelected = active === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => {
              if (!isSelected) navigate(tab.to);
            }}
            className={`relative z-10 inline-flex min-h-[40px] items-center justify-center rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
              isSelected ? 'text-ink' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {isSelected && (
              <m.span
                layoutId="auth-mode-active-pill"
                transition={
                  reduce
                    ? { duration: 0.1 }
                    : { type: 'spring', stiffness: 420, damping: 32 }
                }
                aria-hidden="true"
                className="absolute inset-0 -z-10 rounded-full border border-[var(--glass-border-strong)] bg-[var(--glass-bg-elevated)] shadow-sm"
              />
            )}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
};

export default AuthModeToggle;
