import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  LazyMotion,
  MotionConfig,
  domAnimation,
  m,
  useReducedMotion,
} from 'motion/react';
import { AlertCircle, ArrowRight, KeyRound, Loader2, ShieldCheck, X } from 'lucide-react';
import {
  DefaultGoldKeySvg,
  DefaultGoldPadlockSvg,
  LockShatterBurst,
  VerifiedScallopedSeal,
} from './KeyPadlockArt';
import {
  createInitialOtpContext,
  otpVerifyReducer,
  type OtpVerifyState,
} from './otpVerifyMachine';

export type { OtpVerifyState } from './otpVerifyMachine';

export interface OtpVerifyResult {
  ok: boolean;
  attemptsLeft?: number;
}

export interface OtpVerifyColors {
  background?: string;
  card?: string;
  primary?: string;
  primaryDisabled?: string;
  primaryText?: string;
  success?: string;
  danger?: string;
  gold?: string;
  ink?: string;
  muted?: string;
}

export interface OtpVerifyProps {
  length?: number;
  phone: string;
  onVerify: (code: string) => Promise<OtpVerifyResult>;
  onResend: () => void | Promise<void>;
  onSuccess: () => void;
  brandName?: string;
  logo?: React.ReactNode;
  colors?: OtpVerifyColors;
  resendCooldownSeconds?: number;
  onStateChange?: (state: OtpVerifyState) => void;
  /** Optional custom SVG key slot */
  renderKey?: (ctx: {
    digits: string[];
    activeIndex: number;
    state: OtpVerifyState;
  }) => React.ReactNode;
  /** Optional custom SVG padlock slot */
  renderPadlock?: (ctx: {
    digits: string[];
    state: OtpVerifyState;
    brandName: string;
  }) => React.ReactNode;
  /** Render inside an existing parent card without full-bleed blue background wrapper */
  embedded?: boolean;
  /** Top badge label (default: "Two-step sign-in") */
  badgeText?: string;
  /** Primary verify button label (default: "Verify") */
  verifyButtonLabel?: string;
  /** Optional custom DOM id on the first digit input */
  firstInputId?: string;
  /** Optional test id on the resend button */
  resendButtonTestId?: string;
  /** Optional external error description override */
  errorMessage?: string | null;
  /** Optional guard run before entering padlock verifying animation; return false to abort */
  beforeVerify?: () => boolean | Promise<boolean>;
  /** Automatically submit when all digits are entered (default: true) */
  autoSubmit?: boolean;
  /** Optional simulated/prefilled autofill trigger { code, nonce } for demos */
  autofillTrigger?: { code: string; nonce: number } | null;
  className?: string;
}

const DEFAULT_COLORS: Required<OtpVerifyColors> = {
  background: 'linear-gradient(155deg, #eef6ff 0%, #dbeafe 52%, #f4f8ff 100%)',
  card: '#ffffff',
  primary: '#4f46e5',
  primaryDisabled: '#e0e7ff',
  primaryText: '#ffffff',
  success: '#16a34a',
  danger: '#dc2626',
  gold: '#eab308',
  ink: '#0f172a',
  muted: '#64748b',
};

const DefaultBrandLogo: React.FC<{ color: string }> = ({ color }) => (
  <span
    aria-hidden="true"
    style={{ backgroundColor: color }}
    className="inline-flex h-4 w-4 items-center justify-center rounded-full text-white"
  >
    <ShieldCheck className="h-2.5 w-2.5" />
  </span>
);

export const OtpVerify: React.FC<OtpVerifyProps> = ({
  length = 6,
  phone,
  onVerify,
  onResend,
  onSuccess,
  brandName = 'CivicCare',
  logo,
  colors,
  resendCooldownSeconds = 30,
  onStateChange,
  renderKey,
  renderPadlock,
  embedded = false,
  badgeText = 'Two-step sign-in',
  verifyButtonLabel = 'Verify',
  firstInputId,
  resendButtonTestId,
  errorMessage,
  beforeVerify,
  autoSubmit = true,
  autofillTrigger,
  className = '',
}) => {
  const palette = { ...DEFAULT_COLORS, ...colors };
  const reduce = Boolean(useReducedMotion());

  const [ctx, dispatch] = useReducer(
    otpVerifyReducer,
    length,
    createInitialOtpContext
  );

  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const [lockVisible, setLockVisible] = useState(false);
  const [lockShattered, setLockShattered] = useState(false);
  const [showErrorBoxes, setShowErrorBoxes] = useState(false);
  const [fallingDigits, setFallingDigits] = useState<string[] | null>(null);
  const [cooldown, setCooldown] = useState(resendCooldownSeconds);
  const [focusReturnNonce, setFocusReturnNonce] = useState(0);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const verifyingRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const scheduleTimeout = useCallback((fn: () => void, ms: number): number => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearScheduledTimeouts = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearScheduledTimeouts();
  }, [clearScheduledTimeouts]);

  useEffect(() => {
    onStateChange?.(ctx.state);
  }, [ctx.state, onStateChange]);

  // Resend cooldown countdown
  const cooldownActive = cooldown > 0;
  useEffect(() => {
    if (!cooldownActive) return undefined;
    const interval = window.setInterval(() => {
      setCooldown((c) => {
        if (c <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [cooldownActive]);

  const submitCode = useCallback(
    async (code: string) => {
      if (verifyingRef.current || code.length !== length) return;
      if (beforeVerify) {
        const canProceed = await beforeVerify();
        if (!canProceed) return;
      }
      verifyingRef.current = true;
      setShowErrorBoxes(false);
      setLockShattered(false);
      setLockVisible(true);
      dispatch({ type: 'START_VERIFY' });

      try {
        const result = await onVerify(code);
        if (result.ok) {
          dispatch({ type: 'VERIFY_SUCCESS' });
          scheduleTimeout(() => {
            setLockShattered(true);
          }, reduce ? 120 : 480);
          return;
        }

        dispatch({ type: 'VERIFY_ERROR', attemptsLeft: result.attemptsLeft });
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate([40, 50, 40]);
          } catch {
            // Ignore unsupported vibration permission errors
          }
        }

        // After ~1s, dissolve lock, reappear red digit boxes, drop digits off key, and focus box 1
        scheduleTimeout(() => {
          setLockVisible(false);
          setShowErrorBoxes(true);
          setFallingDigits(code.split(''));
          dispatch({ type: 'DISSOLVE_ERROR_RESET', length });
          setFocusedIndex(0);
          scheduleTimeout(() => {
            setFallingDigits(null);
            setFocusReturnNonce((n) => n + 1);
            inputRefs.current[0]?.focus();
          }, reduce ? 80 : 380);
        }, reduce ? 450 : 1000);
      } catch {
        dispatch({ type: 'VERIFY_ERROR' });
        scheduleTimeout(() => {
          setLockVisible(false);
          setShowErrorBoxes(true);
          setFallingDigits(code.split(''));
          dispatch({ type: 'DISSOLVE_ERROR_RESET', length });
          setFocusedIndex(0);
          scheduleTimeout(() => {
            setFallingDigits(null);
            setFocusReturnNonce((n) => n + 1);
            inputRefs.current[0]?.focus();
          }, reduce ? 80 : 380);
        }, reduce ? 450 : 1000);
      } finally {
        verifyingRef.current = false;
      }
    },
    [beforeVerify, length, onVerify, reduce, scheduleTimeout]
  );

  // Staggered 60ms notch cutting for paste and SMS autofill
  const applyBulkDigits = useCallback(
    (rawDigits: string, startIdx = 0) => {
      const cleaned = rawDigits.replace(/\D/g, '').slice(0, length);
      if (!cleaned) return;
      clearScheduledTimeouts();
      setShowErrorBoxes(false);
      setFallingDigits(null);

      const chars = cleaned.split('');
      const working = [...ctx.digits];
      const baseStart = cleaned.length === length ? 0 : startIdx;

      if (reduce || chars.length === 1) {
        chars.forEach((ch, offset) => {
          if (baseStart + offset < length) {
            working[baseStart + offset] = ch;
          }
        });
        const nextIdx = Math.min(length - 1, baseStart + chars.length - 1);
        dispatch({ type: 'SET_DIGITS', digits: working, cutIndex: nextIdx });
        setFocusedIndex(Math.min(length - 1, baseStart + chars.length));
        if (autoSubmit && working.every(Boolean)) {
          void submitCode(working.join(''));
        }
        return;
      }

      chars.forEach((ch, offset) => {
        const targetIdx = baseStart + offset;
        if (targetIdx >= length) return;
        scheduleTimeout(() => {
          working[targetIdx] = ch;
          dispatch({
            type: 'SET_DIGITS',
            digits: [...working],
            cutIndex: targetIdx,
          });
          setFocusedIndex(Math.min(length - 1, targetIdx + 1));

          if (autoSubmit && offset === chars.length - 1 && working.every(Boolean)) {
            scheduleTimeout(() => {
              void submitCode(working.join(''));
            }, 90);
          }
        }, offset * 60);
      });
    },
    [autoSubmit, clearScheduledTimeouts, ctx.digits, length, reduce, scheduleTimeout, submitCode]
  );

  const handleDigitInput = (idx: number, raw: string) => {
    if (ctx.state === 'verifying' || ctx.state === 'success') return;
    setShowErrorBoxes(false);
    setFallingDigits(null);

    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      dispatch({ type: 'BACKSPACE', index: idx });
      return;
    }

    if (cleaned.length > 1) {
      applyBulkDigits(cleaned, idx);
      return;
    }

    const nextDigits = [...ctx.digits];
    nextDigits[idx] = cleaned;
    dispatch({ type: 'TYPE_DIGIT', index: idx, digit: cleaned });

    const nextFocus = idx + 1 < length ? idx + 1 : idx;
    setFocusedIndex(nextFocus);
    if (idx + 1 < length) {
      inputRefs.current[idx + 1]?.focus();
    }

    if (autoSubmit && nextDigits.every(Boolean)) {
      void submitCode(nextDigits.join(''));
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (ctx.state === 'verifying' || ctx.state === 'success') return;

    if (e.key === 'Backspace') {
      e.preventDefault();
      setShowErrorBoxes(false);
      if (ctx.digits[idx]) {
        dispatch({ type: 'BACKSPACE', index: idx });
      } else if (idx > 0) {
        dispatch({ type: 'BACKSPACE', index: idx - 1 });
        setFocusedIndex(idx - 1);
        inputRefs.current[idx - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault();
      setFocusedIndex(idx - 1);
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < length - 1) {
      e.preventDefault();
      setFocusedIndex(idx + 1);
      inputRefs.current[idx + 1]?.focus();
    } else if (e.key === 'Enter' && ctx.digits.every(Boolean)) {
      e.preventDefault();
      void submitCode(ctx.digits.join(''));
    }
  };

  const handlePaste = (idx: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    if (ctx.state === 'verifying' || ctx.state === 'success') return;
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!pasted) return;
    e.preventDefault();
    applyBulkDigits(pasted, idx);
  };

  const handleResendClick = async () => {
    if (cooldown > 0 || ctx.state === 'verifying' || ctx.state === 'success') return;
    setCooldown(resendCooldownSeconds);
    setShowErrorBoxes(false);
    dispatch({ type: 'RESET', length });
    setFocusedIndex(0);
    await onResend();
    inputRefs.current[0]?.focus();
  };

  const isErrorState = ctx.state === 'error' || ctx.errorTitleActive;
  const allFilled = ctx.digits.every(Boolean);
  const showBoxes = !lockVisible && ctx.state !== 'success';

  useEffect(() => {
    if (focusReturnNonce > 0 && showBoxes) {
      inputRefs.current[0]?.focus();
    }
  }, [focusReturnNonce, showBoxes]);

  const headingTitle =
    ctx.state === 'success'
      ? "You're in"
      : ctx.errorTitleActive
        ? "That key didn't fit"
        : 'Enter your code';

  const headingSubtitle =
    ctx.state === 'success'
      ? 'This device is now trusted.'
      : ctx.errorTitleActive
        ? 'Check the code and cut a new key.'
        : `We sent ${length} digits to ${phone}`;

  const attemptsText =
    ctx.attemptsLeft !== null
      ? `Wrong code · ${ctx.attemptsLeft} ${ctx.attemptsLeft === 1 ? 'attempt' : 'attempts'} left`
      : errorMessage || 'Wrong code';

  // Support external SMS-autofill demo trigger (staggered notch cutting + auto verify)
  const lastAutofillNonceRef = useRef<number>(0);
  useEffect(() => {
    if (!autofillTrigger || autofillTrigger.nonce === lastAutofillNonceRef.current) return;
    lastAutofillNonceRef.current = autofillTrigger.nonce;
    applyBulkDigits(autofillTrigger.code, 0);
  }, [autofillTrigger, applyBulkDigits]);

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <div
          data-testid="otp-verify-screen"
          data-state={ctx.state}
          style={embedded ? undefined : { background: palette.background }}
          className={
            embedded
              ? `flex w-full items-center justify-center ${className}`
              : `flex min-h-[540px] w-full items-center justify-center p-4 ${className}`
          }
        >
          <m.section
            key={`card-shake-${ctx.errorSequence}`}
            animate={
              ctx.state === 'error' && !reduce
                ? { x: [0, -8, 8, -6, 6, -3, 3, 0] }
                : { x: 0 }
            }
            transition={{ duration: 0.42, ease: 'easeInOut' }}
            style={
              embedded
                ? { color: palette.ink }
                : { backgroundColor: palette.card, color: palette.ink }
            }
            className={
              embedded
                ? 'w-full max-w-[390px] rounded-[24px] border border-slate-200/85 bg-white p-5 shadow-sm'
                : 'w-full max-w-[368px] rounded-[28px] border border-white/80 p-6 shadow-[0_20px_50px_rgba(15,23,42,0.1)]'
            }
          >
            {/* Top Pill Badge */}
            <div className="flex justify-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 shadow-xs">
                {logo ?? <DefaultBrandLogo color={palette.primary} />}
                <span>{badgeText}</span>
              </div>
            </div>

            {/* Heading + Subtitle with blur-back transition when typing after error */}
            <div className="mt-4 text-center">
              <m.div
                key={headingTitle}
                initial={reduce ? { opacity: 0 } : { opacity: 0, filter: 'blur(4px)', y: 3 }}
                animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
                transition={{ duration: 0.18 }}
              >
                <h1
                  style={{
                    color:
                      ctx.state === 'success'
                        ? palette.success
                        : ctx.errorTitleActive
                          ? palette.danger
                          : palette.ink,
                  }}
                  className="text-2xl font-extrabold tracking-tight"
                >
                  {headingTitle}
                </h1>
                <p style={{ color: palette.muted }} className="mt-1 text-sm">
                  {headingSubtitle}
                </p>
              </m.div>
            </div>

            {/* Live screen-reader announcements */}
            <div className="sr-only" aria-live="polite" aria-atomic="true">
              {ctx.state === 'verifying' && 'Verifying your code. The pins are testing your key.'}
              {ctx.state === 'error' && `That key didn't fit. ${attemptsText}.`}
              {ctx.state === 'success' && "You're in. This device is now trusted."}
            </div>

            {/* Stage Area: Boxes + Dotted Guides + Light Beam + Gold Key + Padlock / Seal */}
            <div className="relative mt-6 min-h-[168px]">
              {/* Success Seal + Shatter Layer */}
              {ctx.state === 'success' && (
                <div className="relative flex min-h-[168px] flex-col items-center justify-center">
                  {!lockShattered ? (
                    <div className="relative w-[220px]">
                      {renderPadlock ? (
                        renderPadlock({ digits: ctx.digits, state: ctx.state, brandName })
                      ) : (
                        <DefaultGoldPadlockSvg
                          digits={ctx.digits}
                          state={ctx.state}
                          brandName={brandName}
                          goldColor={palette.gold}
                          successColor={palette.success}
                          dangerColor={palette.danger}
                          reducedMotion={reduce}
                        />
                      )}
                    </div>
                  ) : (
                    <div className="relative flex items-center justify-center">
                      <LockShatterBurst
                        successColor={palette.success}
                        reducedMotion={reduce}
                      />
                      <VerifiedScallopedSeal
                        successColor={palette.success}
                        reducedMotion={reduce}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Verifying / Error Lock Window Stage */}
              {lockVisible && ctx.state !== 'success' && (
                <m.div
                  initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.22 }}
                  className="flex min-h-[168px] flex-col items-center justify-center gap-2"
                >
                  <div className="relative w-[224px]">
                    {renderPadlock ? (
                      renderPadlock({ digits: ctx.digits, state: ctx.state, brandName })
                    ) : (
                      <DefaultGoldPadlockSvg
                        digits={ctx.digits}
                        state={ctx.state}
                        brandName={brandName}
                        goldColor={palette.gold}
                        successColor={palette.success}
                        dangerColor={palette.danger}
                        reducedMotion={reduce}
                      />
                    )}
                  </div>

                  {/* Key sliding into padlock */}
                  <m.div
                    initial={reduce ? { opacity: 1 } : { x: -34, opacity: 0.75 }}
                    animate={
                      ctx.state === 'error'
                        ? { x: 0, opacity: 1 }
                        : { x: 10, opacity: 1 }
                    }
                    transition={
                      reduce
                        ? { duration: 0.1 }
                        : { type: 'spring', stiffness: 280, damping: 22 }
                    }
                    className="w-[210px] -mt-5"
                  >
                    {renderKey ? (
                      renderKey({
                        digits: ctx.digits,
                        activeIndex: focusedIndex,
                        state: ctx.state,
                      })
                    ) : (
                      <DefaultGoldKeySvg
                        digits={ctx.digits}
                        activeIndex={-1}
                        state={ctx.state}
                        lastCutIndex={null}
                        cutNonce={0}
                        goldColor={palette.gold}
                        reducedMotion={reduce}
                      />
                    )}
                  </m.div>
                </m.div>
              )}

              {/* Idle / Typing Key-Cutting Stage */}
              {showBoxes && (
                <div className="relative">
                  {/* Digit Boxes aligned to blade 78% width */}
                  <div
                    style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}
                    className="relative z-10 grid w-[78%] gap-1.5"
                  >
                    {ctx.digits.map((digit, idx) => {
                      const isFocused = focusedIndex === idx;
                      const boxError = showErrorBoxes || ctx.state === 'error';
                      const fallingChar = fallingDigits?.[idx];

                      return (
                        <m.div
                          key={idx}
                          animate={
                            !reduce && ctx.lastCutIndex === idx && digit
                              ? { scale: [1, 1.1, 1] }
                              : { scale: 1 }
                          }
                          transition={{ duration: 0.18 }}
                          className="relative"
                        >
                          <input
                            id={idx === 0 ? firstInputId : undefined}
                            ref={(el) => {
                              inputRefs.current[idx] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={idx === 0 ? length : 1}
                            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                            value={digit}
                            aria-label={`Digit ${idx + 1} of ${length}`}
                            aria-invalid={boxError || undefined}
                            onFocus={(e) => {
                              setFocusedIndex(idx);
                              e.target.select();
                            }}
                            onChange={(e) => handleDigitInput(idx, e.target.value)}
                            onKeyDown={(e) => handleKeyDown(idx, e)}
                            onPaste={(e) => handlePaste(idx, e)}
                            style={
                              boxError
                                ? { borderColor: palette.danger }
                                : isFocused
                                  ? {
                                      borderColor: palette.primary,
                                      boxShadow: '0 0 0 3px rgba(79,70,229,0.22)',
                                    }
                                  : undefined
                            }
                            className={`h-12 w-full rounded-xl border-2 bg-white text-center font-mono text-lg font-bold text-slate-900 transition-colors focus:outline-none ${
                              boxError
                                ? 'bg-red-50/60 text-red-700'
                                : 'border-slate-200 hover:border-slate-300'
                            }`}
                          />

                          {/* Blinking caret inside empty focused box */}
                          {isFocused && !digit && !fallingChar && (
                            <span
                              aria-hidden="true"
                              style={{ backgroundColor: palette.primary }}
                              className="pointer-events-none absolute left-1/2 top-1/2 h-5 w-0.5 -translate-x-1/2 -translate-y-1/2 animate-pulse"
                            />
                          )}

                          {/* Falling digit shards after mismatch reset */}
                          {fallingChar && !reduce && (
                            <m.span
                              aria-hidden="true"
                              initial={{ opacity: 1, y: 0, rotate: 0 }}
                              animate={{
                                opacity: 0,
                                y: 34,
                                rotate: idx % 2 === 0 ? -18 : 18,
                              }}
                              transition={{ duration: 0.34, delay: idx * 0.03, ease: 'easeIn' }}
                              className="pointer-events-none absolute inset-0 flex items-center justify-center font-mono text-lg font-bold text-red-600"
                            >
                              {fallingChar}
                            </m.span>
                          )}
                        </m.div>
                      );
                    })}
                  </div>

                  {/* Dotted Vertical Guide Lines + Faint Light Beam from Active Box */}
                  <div className="relative h-8 w-full">
                    <div
                      style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}
                      className="grid h-full w-[78%]"
                    >
                      {ctx.digits.map((digit, idx) => {
                        const active = focusedIndex === idx;
                        return (
                          <div key={idx} className="relative flex justify-center">
                            {active && (
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 w-6 bg-gradient-to-b from-indigo-500/30 via-indigo-400/12 to-transparent blur-[1.5px]"
                              />
                            )}
                            <span
                              aria-hidden="true"
                              className={`h-full border-l-2 border-dotted transition-colors ${
                                active
                                  ? 'border-indigo-500'
                                  : digit
                                    ? 'border-amber-500/75'
                                    : 'border-slate-300'
                              }`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Horizontal Gold Key Stage */}
                  <div className="relative -mt-2 w-full">
                    {renderKey ? (
                      renderKey({
                        digits: ctx.digits,
                        activeIndex: focusedIndex,
                        state: ctx.state,
                      })
                    ) : (
                      <DefaultGoldKeySvg
                        digits={ctx.digits}
                        activeIndex={focusedIndex}
                        state={ctx.state}
                        lastCutIndex={ctx.lastCutIndex}
                        cutNonce={ctx.cutNonce}
                        goldColor={palette.gold}
                        reducedMotion={reduce}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Stage Hint / Status Line */}
            <div className="mt-3 flex min-h-[24px] items-center justify-center text-center text-xs font-medium">
              {ctx.state === 'verifying' ? (
                <span style={{ color: palette.primary }} className="inline-flex items-center gap-1.5">
                  The pins are testing your key...
                </span>
              ) : ctx.state === 'success' ? (
                <span style={{ color: palette.success }} className="font-semibold">
                  Perfect fit · signed in securely
                </span>
              ) : isErrorState ? (
                <span
                  role="alert"
                  style={{ color: palette.danger }}
                  className="inline-flex items-center gap-1.5 font-semibold"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{attemptsText}</span>
                </span>
              ) : (
                <span style={{ color: palette.muted }} className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true">🔑</span>
                  <span>Every digit cuts your key</span>
                </span>
              )}
            </div>

            {/* Full-Width Pill Primary Action Button */}
            <div className="mt-4">
              {ctx.state === 'success' ? (
                <button
                  type="button"
                  onClick={onSuccess}
                  style={{ backgroundColor: palette.success, color: '#ffffff' }}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold shadow-sm transition hover:opacity-95 active:scale-[0.98]"
                >
                  <span>Continue</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : ctx.state === 'error' ? (
                <button
                  type="button"
                  disabled
                  style={{ backgroundColor: palette.danger, color: '#ffffff' }}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold shadow-sm"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>Didn't fit</span>
                </button>
              ) : ctx.state === 'verifying' ? (
                <button
                  type="button"
                  disabled
                  style={{ backgroundColor: palette.primary, color: palette.primaryText }}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold shadow-sm"
                >
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Verifying</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!allFilled}
                  onClick={() => void submitCode(ctx.digits.join(''))}
                  style={{
                    backgroundColor: allFilled ? palette.primary : palette.primaryDisabled,
                    color: allFilled ? palette.primaryText : '#6366f1',
                  }}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold shadow-sm transition-[background-color,transform] duration-150 enabled:hover:opacity-95 enabled:active:scale-[0.98] disabled:cursor-not-allowed"
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  <span>{verifyButtonLabel}</span>
                </button>
              )}
            </div>

            {/* Footer: Resend Cooldown */}
            {ctx.state !== 'success' && (
              <div className="mt-4 text-center text-xs" style={{ color: palette.muted }}>
                <span>Didn't get it? </span>
                {cooldown > 0 ? (
                  <button
                    type="button"
                    disabled
                    data-testid={resendButtonTestId}
                    className="cursor-not-allowed font-semibold text-slate-500"
                  >
                    Resend code in {cooldown}s
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid={resendButtonTestId}
                    onClick={() => void handleResendClick()}
                    style={{ color: palette.primary }}
                    className="font-semibold hover:underline"
                  >
                    Resend code
                  </button>
                )}
              </div>
            )}
          </m.section>
        </div>
      </MotionConfig>
    </LazyMotion>
  );
};

export default OtpVerify;
