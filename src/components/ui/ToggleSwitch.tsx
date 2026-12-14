import React from 'react';
import { useReducedMotion } from 'motion/react';

export interface ToggleSwitchProps {
  id: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

/**
 * Accessible toggle switch (`role="switch"`, `aria-checked`) using accent-solid when active.
 */
export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  id,
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
}) => {
  const reduceMotion = Boolean(useReducedMotion());
  const descId = description ? `${id}-desc` : undefined;

  return (
    <div className="flex items-start justify-between gap-4 rounded-[16px] border border-border bg-[var(--surface-2)] px-4 py-3 transition-colors duration-150 hover:border-border-strong dark:border-white/[0.08]">
      <div className="min-w-0 space-y-0.5">
        <label htmlFor={id} className="block cursor-pointer text-[15px] font-medium text-ink">
          {label}
        </label>
        {description && (
          <p id={descId} className="text-xs leading-relaxed text-ink-muted">
            {description}
          </p>
        )}
      </div>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={descId}
        disabled={disabled}
        onClick={() => !disabled && onCheckedChange(!checked)}
        className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${
          checked
            ? 'border-brand bg-brand'
            : 'border-border-strong bg-[var(--shell)] dark:border-white/20 dark:bg-white/10'
        }`}
      >
        <span
          aria-hidden="true"
          style={{
            transform: checked ? 'translateX(20px)' : 'translateX(0px)',
            transition: reduceMotion
              ? 'none'
              : 'transform 300ms cubic-bezier(0.34, 1.56, 0.64, 1)',
          }}
          className={`pointer-events-none block h-5.5 w-5.5 rounded-full shadow-sm ${
            checked ? 'bg-white' : 'bg-ink-muted/70 dark:bg-ink'
          }`}
        />
      </button>
    </div>
  );
};
