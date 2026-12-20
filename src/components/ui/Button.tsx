import React from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  hideArrowCircle?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'civic-btn-shine bg-gradient-to-r from-[#4f8cff] via-[#5b6ef5] to-[#8b5cf6] text-white border border-white/25 shadow-[0_6px_22px_rgba(79,140,255,0.34)] hover:shadow-[var(--shadow-accent)] civic-btn-glow',
  secondary:
    'civic-btn-shine bg-[var(--glass-bg-elevated)] text-ink border border-[var(--glass-border-strong)] backdrop-blur-md shadow-[var(--glass-shadow)] hover:bg-[var(--glass-bg-hover)] hover:border-glow/50',
  ghost:
    'bg-transparent text-ink-muted hover:bg-[var(--glass-bg-hover)] hover:text-ink border border-transparent',
  danger:
    'bg-[var(--glass-bg-muted)] text-crimson border border-crimson/55 backdrop-blur-sm hover:bg-crimson hover:text-white',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[40px] max-md:min-h-[44px] rounded-full px-4 py-1.5 text-xs',
  md: 'min-h-[48px] rounded-full px-5 py-2 text-[15px]',
  lg: 'min-h-[52px] rounded-full px-6 py-2.5 text-base',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      leftIcon,
      hideArrowCircle = false,
      disabled,
      className = '',
      children,
      type = 'button',
      ...rest
    },
    ref
  ) => {
    const isDisabled = disabled || loading;
    const showCircleArrow = variant === 'primary' && !hideArrowCircle && size !== 'sm';

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={`group/btn inline-flex max-w-full items-center justify-center gap-2 font-semibold tracking-[0.01em] transition-[transform,opacity,background-color,border-color,box-shadow] duration-150 ease-out hover:scale-[1.03] active:scale-[0.97] motion-reduce:transform-none disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:scale-100 disabled:active:scale-100 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
        {...rest}
      >
        {loading && !showCircleArrow ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          leftIcon && <span className="inline-flex shrink-0 items-center">{leftIcon}</span>
        )}
        <span className="inline-flex items-center justify-center gap-1.5 text-center max-sm:whitespace-normal sm:whitespace-nowrap">
          {children}
        </span>
        {showCircleArrow && (
          <span
            aria-hidden="true"
            className="ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-white/85 bg-white/10"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
            ) : (
              <ArrowRight className="h-3.5 w-3.5 text-white transition-transform duration-150 group-hover/btn:translate-x-[3px] motion-reduce:transform-none" />
            )}
          </span>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
