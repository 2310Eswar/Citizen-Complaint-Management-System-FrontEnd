import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  floating?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ id, label, error, hint, floating = false, placeholder, className = '', ...rest }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;

    const describedBy =
      [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;

    if (floating) {
      return (
        <div className="space-y-1.5">
          <div className="civic-float-group">
            <input
              ref={ref}
              id={inputId}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy}
              placeholder={placeholder || ' '}
              className={`civic-float-input ${
                error
                  ? '!border-crimson focus:!border-crimson focus:!ring-2 focus:!ring-crimson/25'
                  : ''
              } disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
              {...rest}
            />
            <label htmlFor={inputId} className="civic-float-label">
              {label}
            </label>
          </div>
          {hint && !error && (
            <p id={hintId} className="px-1 text-xs text-ink-muted">
              {hint}
            </p>
          )}
          {error && (
            <p id={errorId} role="alert" className="px-1 text-xs font-medium text-crimson">
              {error}
            </p>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-1.5">
        <label htmlFor={inputId} className="block text-xs font-semibold tracking-wide text-ink-muted">
          {label}
        </label>
        <input
          ref={ref}
          id={inputId}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`min-h-[48px] w-full rounded-full border bg-[var(--glass-bg-muted)] px-4 py-2 text-base text-ink backdrop-blur-md placeholder:text-ink-muted/70 transition-[border-color,background-color,box-shadow] duration-150 sm:text-[15px] ${
            error
              ? 'border-crimson focus-visible:border-crimson focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson/25'
              : 'border-[var(--glass-border-strong)] hover:border-glow/60 focus-visible:border-[var(--accent-solid)] focus-visible:bg-[var(--glass-bg-elevated)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--accent-soft)]'
          } disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
          {...rest}
        />
        {hint && !error && (
          <p id={hintId} className="text-xs text-ink-muted">
            {hint}
          </p>
        )}
        {error && (
          <p id={errorId} role="alert" className="text-xs font-medium text-crimson">
            {error}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
