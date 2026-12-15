import React, { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { Check, CheckCircle2, Mail, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { authApi } from '@/api/authApi';
import { useApiErrorMapper, useOtpVerificationFlow } from '@/hooks/useAuthActions';
import {
  RegisterFormValues,
  VerifyOtpFormValues,
  registerSchema,
  verifyOtpSchema,
} from '@/validation/authSchemas';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { OtpInput } from '@/components/ui/OtpInput';
import { AuthSplitHero } from '@/components/auth/AuthSplitHero';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { MOTION_EASE_OUT } from '@/tokens/motion';

function maskIdentifier(identifier: string): string {
  const trimmed = identifier.trim();
  if (!trimmed) return '';
  const atIdx = trimmed.indexOf('@');
  if (atIdx > 0) {
    const local = trimmed.slice(0, atIdx);
    const domain = trimmed.slice(atIdx);
    const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
    return `${visible}****${domain}`;
  }
  if (trimmed.length >= 6) {
    return `${trimmed.slice(0, 3)}******${trimmed.slice(-2)}`;
  }
  return trimmed;
}

function formatCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = String(seconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export const RegisterOtpPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const mapError = useApiErrorMapper();
  const reduce = Boolean(useReducedMotion());

  const [step, setStep] = useState<'REGISTER' | 'VERIFY'>('REGISTER');
  const [targetIdentifier, setTargetIdentifier] = useState<string>('');
  const [verifiedNotice, setVerifiedNotice] = useState<string | null>(null);
  const [otpShakeKey, setOtpShakeKey] = useState(0);
  const [mailhogDismissed, setMailhogDismissed] = useState(false);
  const submittingOtpRef = useRef(false);

  const {
    serverError,
    setServerError,
    serverMessage,
    setServerMessage,
    secondsLeft,
    startCooldown,
    isCoolingDown,
    resendOtp,
  } = useOtpVerificationFlow();

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', mobile: '', password: '' },
  });

  const otpForm = useForm<VerifyOtpFormValues>({
    resolver: zodResolver(verifyOtpSchema),
    defaultValues: { otp: '' },
  });

  const otpValue = otpForm.watch('otp') ?? '';
  const otpValidationErr = otpForm.formState.errors.otp?.message
    ? t(otpForm.formState.errors.otp.message)
    : undefined;
  const effectiveOtpError =
    otpValidationErr ?? (step === 'VERIFY' ? serverError ?? undefined : undefined);

  const onRegisterSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    setServerMessage(null);
    try {
      await authApi.register({
        fullName: values.fullName,
        email: values.email || undefined,
        mobile: values.mobile || undefined,
        password: values.password,
        preferredLanguage: i18n.language?.startsWith('ta') ? 'ta' : 'en',
      });
      const identifier = values.email ? values.email.trim() : values.mobile.trim();
      setTargetIdentifier(identifier);
      setServerMessage(t('auth.genericRegisterSuccess'));
      startCooldown(60);
      setStep('VERIFY');
    } catch (err) {
      setServerError(mapError(err));
    }
  };

  const onVerifySubmit = async (values: VerifyOtpFormValues) => {
    if (submittingOtpRef.current) return;
    submittingOtpRef.current = true;
    setServerError(null);
    setServerMessage(null);
    try {
      await authApi.verifyOtp({
        identifier: targetIdentifier,
        otp: values.otp,
        purpose: 'SIGNUP',
      });
      setVerifiedNotice(t('auth.otpVerifiedSuccess'));
      window.setTimeout(() => navigate('/login'), 1200);
    } catch (err) {
      setOtpShakeKey((k) => k + 1);
      setServerError(mapError(err));
    } finally {
      submittingOtpRef.current = false;
    }
  };

  const activeStepIdx = verifiedNotice ? 2 : step === 'VERIFY' ? 1 : 0;
  const steps = [
    { key: 'register', label: t('auth.stepRegister', 'Register') },
    { key: 'verify', label: t('auth.stepVerify', 'Verify') },
    { key: 'done', label: t('auth.stepDone', 'Done') },
  ];

  // Circular countdown progress calculation (60s baseline window)
  const cooldownMax = 60;
  const ringRadius = 9;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - Math.min(1, secondsLeft / cooldownMax));

  const maskedTarget = maskIdentifier(targetIdentifier);

  return (
    <div className="relative flex min-h-[calc(100vh-11rem)] items-center py-4 lg:py-6">
      {/* Soft radial gradient mesh for subtle depth behind split cards */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[28px]"
      >
        <div
          className="absolute -left-24 -top-20 h-72 w-72 rounded-full opacity-55 dark:opacity-25"
          style={{ background: 'radial-gradient(circle, rgba(227,244,248,0.95) 0%, transparent 70%)' }}
        />
        <div
          className="absolute -bottom-20 -right-24 h-80 w-80 rounded-full opacity-45 dark:opacity-20"
          style={{ background: 'radial-gradient(circle, rgba(255,77,28,0.14) 0%, transparent 70%)' }}
        />
      </div>

      <div className="mx-auto grid w-full max-w-5xl items-stretch gap-5 md:grid-cols-12 lg:gap-7">
        {/* Left Hero Panel (compact top banner <768px, full split hero md+) */}
        <div className="md:col-span-5">
          <AuthSplitHero
            subtitle={t(
              'landing.heroSubtitle',
              'Track municipal repairs, transparent SLA deadlines, and field inspections in real time.'
            )}
          />
        </div>

        {/* Right Glassmorphic Auth Card */}
        <div className="flex min-w-0 items-center md:col-span-7">
          <div className="w-full min-w-0 rounded-[24px] border border-border/80 bg-[var(--shell)]/90 p-4 shadow-card backdrop-blur-xl dark:border-white/[0.1] sm:p-8">
            {/* Step Progress Indicator (Register -> Verify -> Done) */}
            <nav aria-label="Registration steps" className="mb-5 sm:mb-6">
              <ol className="flex items-center justify-between gap-1.5 sm:gap-2">
                {steps.map((s, idx) => {
                  const isDone = idx < activeStepIdx || Boolean(verifiedNotice);
                  const isCurrent = idx === activeStepIdx && !verifiedNotice;
                  return (
                    <li key={s.key} className="flex flex-1 items-center gap-1.5 last:flex-none sm:gap-2">
                      <span
                        aria-current={isCurrent ? 'step' : undefined}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors duration-200 sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                          isDone
                            ? 'bg-success-bg text-success'
                            : isCurrent
                              ? 'bg-[var(--accent-soft)] text-[var(--accent-solid)] ring-1 ring-[var(--accent)]/35'
                              : 'bg-[var(--surface-2)] text-ink-muted'
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                            isDone
                              ? 'bg-success text-white'
                              : isCurrent
                                ? 'bg-[var(--accent-solid)] text-white'
                                : 'bg-border-strong/50 text-ink-muted'
                          }`}
                        >
                          {isDone ? <Check className="h-2.5 w-2.5" aria-hidden="true" /> : idx + 1}
                        </span>
                        <span>{s.label}</span>
                      </span>
                      {idx < steps.length - 1 && (
                        <span
                          aria-hidden="true"
                          className={`h-[2px] flex-1 rounded-full transition-colors duration-300 ${
                            idx < activeStepIdx ? 'bg-success/65' : 'bg-border'
                          }`}
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>

            <AnimatePresence mode="wait" initial={false}>
              {step === 'REGISTER' ? (
                <m.div
                  key="step-register"
                  initial={reduce ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.18, ease: MOTION_EASE_OUT }}
                >
                  <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-[28px]">
                    {t('auth.registerTitle')}
                  </h1>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                    {t('auth.registerSubtitle')}
                  </p>

                  {serverError && (
                    <div
                      role="alert"
                      aria-live="polite"
                      className="mt-4 rounded-2xl border border-crimson/40 bg-crimson-bg p-3 text-sm font-medium text-crimson"
                    >
                      {serverError}
                    </div>
                  )}

                  <form
                    onSubmit={registerForm.handleSubmit(onRegisterSubmit)}
                    className="mt-6 space-y-4"
                    noValidate
                  >
                    <Input
                      id="fullName"
                      type="text"
                      label={t('auth.fullNameLabel')}
                      placeholder={t('auth.fullNamePlaceholder')}
                      error={
                        registerForm.formState.errors.fullName?.message
                          ? t(registerForm.formState.errors.fullName.message)
                          : undefined
                      }
                      {...registerForm.register('fullName')}
                    />

                    <Input
                      id="email"
                      type="email"
                      label={t('auth.emailLabel')}
                      placeholder={t('auth.emailPlaceholder')}
                      error={
                        registerForm.formState.errors.email?.message
                          ? t(registerForm.formState.errors.email.message)
                          : undefined
                      }
                      {...registerForm.register('email')}
                    />

                    <Input
                      id="mobile"
                      type="tel"
                      label={t('auth.mobileLabel')}
                      placeholder={t('auth.mobilePlaceholder')}
                      error={
                        registerForm.formState.errors.mobile?.message
                          ? t(registerForm.formState.errors.mobile.message)
                          : undefined
                      }
                      {...registerForm.register('mobile')}
                    />

                    <Input
                      id="reg-password"
                      type="password"
                      label={t('auth.passwordLabel')}
                      placeholder={t('auth.passwordPlaceholder')}
                      error={
                        registerForm.formState.errors.password?.message
                          ? t(registerForm.formState.errors.password.message)
                          : undefined
                      }
                      {...registerForm.register('password')}
                    />

                    <Button
                      type="submit"
                      variant="primary"
                      loading={registerForm.formState.isSubmitting}
                      className="w-full bg-gradient-to-r from-[#ff5a28] to-[#d93a0b] hover:from-[#ff4d1c] hover:to-[#c23107]"
                    >
                      {registerForm.formState.isSubmitting
                        ? t('auth.sendingOtp')
                        : t('auth.sendOtpButton')}
                    </Button>
                  </form>

                  <div className="mt-4">
                    <GoogleSignInButton
                      mode="signup"
                      onSuccess={(loggedInUser) => {
                        const dest = loggedInUser.mustChangePassword
                          ? '/change-password'
                          : loggedInUser.role === 'ADMIN'
                            ? '/admin'
                            : loggedInUser.role === 'OFFICER'
                              ? '/officer'
                              : '/citizen';
                        navigate(dest, { replace: true });
                      }}
                      onError={(err) => setServerError(mapError(err))}
                    />
                  </div>
                </m.div>
              ) : (
                <m.div
                  key="step-verify"
                  initial={reduce ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: MOTION_EASE_OUT }}
                >
                  <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-solid)]">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('auth.verifyAccountChip', 'Verify your account')}</span>
                  </div>

                  <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-[28px]">
                    {t('auth.verifyOtpTitle')}
                  </h1>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                    {t('auth.verifyOtpSubtitle')}
                    {maskedTarget && (
                      <>
                        {' '}
                        <span className="inline-flex items-center gap-1 font-medium text-ink">
                          ({t('auth.sentToPrefix', 'Code sent to')}{' '}
                          <span className="font-ticket font-semibold">{maskedTarget}</span>)
                        </span>
                      </>
                    )}
                  </p>

                  {/* Compact emerald check inline notice replacing the heavy pink banner */}
                  {serverMessage && !verifiedNotice && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="mt-4 inline-flex items-center gap-2 rounded-full border border-success/30 bg-success-bg px-3.5 py-1.5 text-xs font-medium text-success"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{serverMessage}</span>
                    </div>
                  )}

                  {/* Success check animation notice */}
                  {verifiedNotice && (
                    <m.div
                      role="status"
                      aria-live="polite"
                      initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.22, ease: MOTION_EASE_OUT }}
                      className="mt-4 flex items-center gap-2.5 rounded-2xl border border-success/40 bg-success-bg p-3.5 text-sm font-semibold text-success"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-success text-white">
                        <Check className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span>{verifiedNotice}</span>
                    </m.div>
                  )}

                  {/* Clear red error state */}
                  {effectiveOtpError && (
                    <div
                      role="alert"
                      aria-live="polite"
                      className="mt-4 rounded-2xl border border-crimson/40 bg-crimson-bg px-3.5 py-2.5 text-sm font-medium text-crimson"
                    >
                      {effectiveOtpError}
                    </div>
                  )}

                  <form
                    onSubmit={otpForm.handleSubmit(onVerifySubmit)}
                    className="mt-6 space-y-5"
                    noValidate
                  >
                    <div className="space-y-2">
                      <label
                        htmlFor="otp"
                        className="block text-xs font-semibold tracking-wide text-ink-muted"
                      >
                        {t('auth.otpLabel')}
                      </label>
                      <OtpInput
                        size="lg"
                        length={6}
                        firstInputId="otp"
                        firstInputAriaLabel={t('auth.otpLabel')}
                        ariaLabelPrefix={t('auth.digitPrefix', 'Digit')}
                        value={otpValue}
                        disabled={otpForm.formState.isSubmitting || Boolean(verifiedNotice)}
                        error={Boolean(effectiveOtpError)}
                        shakeKey={otpShakeKey}
                        onChange={(nextVal) => {
                          if (serverError) setServerError(null);
                          otpForm.setValue('otp', nextVal, {
                            shouldValidate: nextVal.length === 6,
                          });
                        }}
                        onComplete={(completedCode) => {
                          otpForm.setValue('otp', completedCode, { shouldValidate: true });
                          if (!verifiedNotice && !submittingOtpRef.current) {
                            queueMicrotask(() => {
                              void otpForm.handleSubmit(onVerifySubmit)();
                            });
                          }
                        }}
                      />
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      disabled={otpValue.length < 6 || Boolean(verifiedNotice)}
                      loading={otpForm.formState.isSubmitting}
                      className="civic-btn-shine w-full bg-gradient-to-r from-[#ff5a28] to-[#d93a0b] shadow-[var(--shadow-accent)] hover:from-[#ff4d1c] hover:to-[#c23107]"
                    >
                      {otpForm.formState.isSubmitting
                        ? t('auth.verifying')
                        : t('auth.verifyButton')}
                    </Button>

                    {/* Resend section with circular SVG countdown ring or active text button */}
                    <div className="flex items-center justify-center">
                      <button
                        type="button"
                        data-testid="resend-otp-btn"
                        aria-live="polite"
                        disabled={isCoolingDown || Boolean(verifiedNotice)}
                        onClick={() => resendOtp(targetIdentifier, 'SIGNUP')}
                        className={`inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-[color,background-color,transform] duration-150 ${
                          isCoolingDown
                            ? 'cursor-not-allowed bg-[var(--surface-2)] text-ink-muted'
                            : 'text-[var(--accent-solid)] hover:bg-[var(--accent-soft)] active:scale-[0.97]'
                        } disabled:opacity-80`}
                      >
                        {isCoolingDown ? (
                          <>
                            <svg
                              aria-hidden="true"
                              viewBox="0 0 24 24"
                              className="h-5 w-5 -rotate-90"
                            >
                              <circle
                                cx="12"
                                cy="12"
                                r={ringRadius}
                                fill="none"
                                stroke="currentColor"
                                strokeOpacity="0.2"
                                strokeWidth="2.5"
                              />
                              <circle
                                cx="12"
                                cy="12"
                                r={ringRadius}
                                fill="none"
                                stroke="var(--accent)"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                                strokeDasharray={ringCircumference}
                                strokeDashoffset={ringOffset}
                                className="transition-[stroke-dashoffset] duration-700 ease-linear motion-reduce:transition-none"
                              />
                            </svg>
                            <span>
                              {t('auth.resendCooldown', { seconds: secondsLeft })}{' '}
                              <span className="font-stat text-sm tabular-nums text-ink">
                                ({formatCountdown(secondsLeft)})
                              </span>
                            </span>
                          </>
                        ) : (
                          <>
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{t('auth.resendOtp')}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Dismissible dev-mode MailHog chip */}
                    {import.meta.env.DEV && !mailhogDismissed && (
                      <div
                        data-testid="dev-mailhog-hint"
                        className="flex items-center justify-between gap-2 rounded-full border border-border bg-[var(--surface-2)] px-3.5 py-2 text-xs text-ink-muted"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                          <span className="truncate">{t('auth.devMailhogHint')}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setMailhogDismissed(true)}
                          aria-label={t('common.dismiss', 'Dismiss')}
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-[var(--shell)] hover:text-ink"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </form>
                </m.div>
              )}
            </AnimatePresence>

            <div className="mt-6 border-t border-border pt-4 text-center text-xs text-ink-muted">
              {t('auth.haveAccount')}{' '}
              <Link to="/login" className="civic-text-link">
                {t('auth.backToLogin')}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
