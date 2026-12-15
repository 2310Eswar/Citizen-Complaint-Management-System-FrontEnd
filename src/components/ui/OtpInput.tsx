import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';

export interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (code: string) => void;
  length?: number;
  disabled?: boolean;
  error?: boolean;
  shakeKey?: number;
  ariaLabelPrefix?: string;
  firstInputId?: string;
  firstInputAriaLabel?: string;
  size?: 'md' | 'lg';
}

/**
 * Accessible 6-digit OTP box input with auto-advance, backspace reverse navigation,
 * full-code paste support, mobile numeric keypad (`inputMode="numeric"` + `one-time-code`),
 * and horizontal shake feedback on invalid/expired codes.
 */
export const OtpInput: React.FC<OtpInputProps> = ({
  value,
  onChange,
  onComplete,
  length = 6,
  disabled = false,
  error = false,
  shakeKey = 0,
  ariaLabelPrefix = 'Digit',
  firstInputId,
  firstInputAriaLabel,
  size = 'md',
}) => {
  const reduceMotion = Boolean(useReducedMotion());
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] ?? '');

  // Return focus to box 0 when an OTP error shake triggers
  useEffect(() => {
    if (shakeKey > 0) {
      inputRefs.current[0]?.focus();
    }
  }, [shakeKey]);

  const commitDigits = (nextDigits: string[], focusIndex?: number) => {
    const joined = nextDigits.join('').slice(0, length);
    onChange(joined);
    if (focusIndex !== undefined && focusIndex >= 0 && focusIndex < length) {
      inputRefs.current[focusIndex]?.focus();
    }
    if (joined.length === length && /^\d+$/.test(joined) && onComplete) {
      onComplete(joined);
    }
  };

  const handleDigitChange = (idx: number, raw: string) => {
    if (disabled) return;
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[idx] = '';
      commitDigits(next);
      return;
    }

    // Handle multi-digit paste / autofill directly into box
    if (cleaned.length > 1) {
      const next = [...digits];
      for (let offset = 0; offset < cleaned.length && idx + offset < length; offset += 1) {
        next[idx + offset] = cleaned[offset];
      }
      const nextFocus = Math.min(length - 1, idx + cleaned.length);
      commitDigits(next, nextFocus);
      return;
    }

    const next = [...digits];
    next[idx] = cleaned;
    commitDigits(next, idx + 1 < length ? idx + 1 : undefined);
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = [...digits];
      if (next[idx]) {
        next[idx] = '';
        commitDigits(next);
      } else if (idx > 0) {
        next[idx - 1] = '';
        commitDigits(next, idx - 1);
      }
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault();
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < length - 1) {
      e.preventDefault();
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (idx: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!pasted) return;
    e.preventDefault();
    const next = [...digits];
    for (let i = 0; i < length; i += 1) {
      next[i] = pasted[i] ?? (i < idx ? next[i] : '');
    }
    const targetFocus = Math.min(length - 1, pasted.length);
    commitDigits(next, targetFocus);
  };

  return (
    <div
      key={shakeKey}
      className={`grid w-full max-w-[348px] grid-cols-6 gap-1.5 sm:flex sm:max-w-full sm:flex-wrap sm:items-center sm:gap-2.5 ${
        error && !reduceMotion ? 'civic-otp-shake' : ''
      }`}
    >
      {digits.map((digit, idx) => (
        <input
          key={idx}
          id={idx === 0 ? firstInputId : undefined}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={idx === 0 ? length : 1}
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          disabled={disabled}
          value={digit}
          aria-invalid={error || undefined}
          aria-label={
            idx === 0 && firstInputAriaLabel
              ? `${firstInputAriaLabel} (${ariaLabelPrefix} 1 of ${length})`
              : `${ariaLabelPrefix} ${idx + 1} of ${length}`
          }
          onChange={(e) => handleDigitChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={(e) => handlePaste(idx, e)}
          onFocus={(e) => e.target.select()}
          className={`${
            size === 'lg'
              ? 'h-12 w-full rounded-[14px] border-2 text-xl sm:h-[56px] sm:w-[52px] sm:rounded-[16px] sm:text-2xl'
              : 'h-11 w-full rounded-[14px] border-2 text-lg sm:h-[52px] sm:w-12 sm:rounded-[16px] sm:text-xl'
          } bg-[var(--surface-2)] text-center font-stat font-bold text-ink transition-[border-color,box-shadow,background-color,transform] duration-150 focus:scale-[1.03] focus:bg-[var(--shell)] focus:outline-none motion-reduce:transform-none ${
            error
              ? 'border-crimson ring-1 ring-crimson/35 focus:border-crimson focus:ring-crimson/40'
              : 'border-border focus:border-[var(--accent)] focus:ring-[3px] focus:ring-[var(--accent-soft)]'
          } disabled:cursor-not-allowed disabled:opacity-55`}
        />
      ))}
    </div>
  );
};
