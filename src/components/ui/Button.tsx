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
    'bg-brand text-white border border-transparent shadow-sm hover:bg-brand-hover civic-btn-glow',
  secondary:
    'bg-[var(--shell)] text-ink border border-border shadow-xs hover:border-border-strong hover:bg-surface-muted',
  ghost:
    'bg-transparent text-ink-muted hover:bg-surface-muted hover:text-ink border border-transparent',
  danger:
    'bg-transparent text-crimson border border-crimson/55 hover:bg-crimson hover:text-white',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[40px] rounded-full px-4 py-1.5 text-xs',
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
        className={`group/btn inline-flex max-w-full items-center justify-center gap-2 font-semibold tracking-[0.01em] transition-[transform,opacity,background-color,border-color,box-shadow] duration-150 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0 disabled:active:scale-100 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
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
            className="ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-white/85"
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
