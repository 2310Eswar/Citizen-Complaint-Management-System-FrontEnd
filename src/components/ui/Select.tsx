import React from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  id?: string;
  label: string;
  hideLabel?: boolean;
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
}

export const Select: React.FC<SelectProps> = ({
  id,
  label,
  hideLabel = false,
  value,
  onValueChange,
  options,
  placeholder,
  error,
  disabled = false,
  className = '',
  triggerClassName = '',
}) => {
  const generatedId = React.useId();
  const triggerId = id ?? generatedId;
  const errorId = `${triggerId}-error`;

  return (
    <div className={`space-y-1.5 ${className}`}>
      <label
        htmlFor={triggerId}
        className={
          hideLabel
            ? 'sr-only'
            : 'block text-xs font-semibold tracking-wide text-ink-muted'
        }
      >
        {label}
      </label>
      <SelectPrimitive.Root value={value} onValueChange={onValueChange} disabled={disabled}>
        <SelectPrimitive.Trigger
          id={triggerId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`group/select inline-flex min-h-[48px] w-full items-center justify-between gap-2 rounded-full border bg-[var(--glass-bg-muted)] px-4 py-2 text-base text-ink backdrop-blur-md transition-[border-color,background-color,box-shadow] duration-150 sm:text-[15px] ${
            error
              ? 'border-crimson focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson/25'
              : 'border-[var(--glass-border-strong)] hover:border-glow/60 focus-visible:border-[var(--accent-solid)] focus-visible:bg-[var(--glass-bg-elevated)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--accent-soft)]'
          } disabled:cursor-not-allowed disabled:opacity-60 ${triggerClassName}`}
        >
          <span className="truncate">
            <SelectPrimitive.Value placeholder={placeholder} />
          </span>
          <SelectPrimitive.Icon className="shrink-0">
            <ChevronDown
              className="h-4 w-4 text-ink-muted transition-transform duration-200 group-data-[state=open]/select:rotate-180 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>

        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={6}
            className="civic-select-content z-50 max-h-64 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-[18px] border border-[var(--glass-border-strong)] bg-[var(--glass-bg-modal)] shadow-[var(--glass-shadow-hover)] backdrop-blur-xl"
          >
            <SelectPrimitive.Viewport className="civic-select-inner p-1.5">
              {options.map((opt) => (
                <SelectPrimitive.Item
                  key={opt.value}
                  value={opt.value}
                  disabled={opt.disabled}
                  className="relative flex min-h-[42px] cursor-pointer select-none items-center rounded-full py-1.5 pl-8 pr-3 text-sm text-ink outline-none data-[disabled]:pointer-events-none data-[highlighted]:bg-[var(--accent-soft)] data-[disabled]:opacity-50"
                >
                  <span className="absolute left-2.5 flex h-4 w-4 items-center justify-center">
                    <SelectPrimitive.ItemIndicator>
                      <Check className="h-4 w-4 text-brand" aria-hidden="true" />
                    </SelectPrimitive.ItemIndicator>
                  </span>
                  <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-crimson">
          {error}
        </p>
      )}
    </div>
  );
};
