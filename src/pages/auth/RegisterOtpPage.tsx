import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { Check, CheckCircle2, Mail, X } from 'lucide-react';
import { authApi } from '@/api/authApi';
import { useApiErrorMapper, useOtpVerificationFlow } from '@/hooks/useAuthActions';
import {
  RegisterFormValues,
  registerSchema,
} from '@/validation/authSchemas';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { AuthModeToggle } from '@/components/auth/AuthModeToggle';
import { AuthShowcasePanel } from '@/components/auth/AuthShowcasePanel';
import { OtpVerify } from '@/components/auth/OtpVerify';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { MOTION_EASE_OUT } from '@/tokens/motion';

function getPasswordStrength(pw: string): { score: number; label: string; colorClass: string } {
  if (!pw) return { score: 0, label: '', colorClass: 'bg-slate-200' };
  let score = 0;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', colorClass: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'Fair', colorClass: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', colorClass: 'bg-indigo-500' };
  return { score: 4, label: 'Strong', colorClass: 'bg-emerald-500' };
}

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

export const RegisterOtpPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const mapError = useApiErrorMapper();
  const reduce = Boolean(useReducedMotion());

  const [step, setStep] = useState<'REGISTER' | 'VERIFY'>('REGISTER');
  const [targetIdentifier, setTargetIdentifier] = useState<string>('');
  const [verifiedNotice, setVerifiedNotice] = useState<string | null>(null);
  const [mailhogDismissed, setMailhogDismissed] = useState(false);

  const {
    serverError,
    setServerError,
    serverMessage,
    setServerMessage,
    startCooldown,
    resendOtp,
  } = useOtpVerificationFlow();

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', mobile: '', password: '' },
  });

  const watchedFullName = registerForm.watch('fullName') ?? '';
  const watchedEmail = registerForm.watch('email') ?? '';
  const watchedMobile = registerForm.watch('mobile') ?? '';
  const watchedPassword = registerForm.watch('password') ?? '';
  const pwStrength = getPasswordStrength(watchedPassword);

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

  const activeStepIdx = verifiedNotice ? 2 : step === 'VERIFY' ? 1 : 0;
  const steps = [
    { key: 'register', label: t('auth.stepRegister', 'Register') },
    { key: 'verify', label: t('auth.stepVerify', 'Verify') },
    { key: 'done', label: t('auth.stepDone', 'Done') },
  ];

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
        {/* Left Glassmorphic Sign-Up Card (swapped side relative to Login just like video) */}
        <m.div
          initial={reduce ? false : { opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.28, ease: MOTION_EASE_OUT }}
          className="flex min-w-0 items-center md:col-span-6"
        >
          <div className="w-full min-w-0 rounded-[24px] border border-border/80 bg-[var(--shell)]/90 p-5 shadow-card backdrop-blur-xl dark:border-white/[0.1] sm:p-8">
            <div className="mb-5">
              <AuthModeToggle active="register" />
            </div>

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

                    {/* Live Password Strength Bar */}
                    {watchedPassword.length > 0 && (
                      <div className="space-y-1 px-1">
                        <div className="flex items-center justify-between text-[11px] font-medium text-ink-muted">
                          <span>10+ chars · upper, lower, digit & symbol</span>
                          <span className="font-semibold text-ink">{pwStrength.label}</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {[1, 2, 3, 4].map((idx) => (
                            <span
                              key={idx}
                              className={`h-1.5 rounded-full transition-colors duration-200 ${
                                pwStrength.score >= idx ? pwStrength.colorClass : 'bg-border/60'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    )}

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
                  className="space-y-4"
                >
                  {serverMessage && !verifiedNotice && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-success/30 bg-success-bg px-3.5 py-1.5 text-xs font-medium text-success"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{serverMessage}</span>
                    </div>
                  )}

                  <OtpVerify
                    embedded
                    length={6}
                    phone={maskedTarget || targetIdentifier}
                    brandName="CivicCare"
                    badgeText={t('auth.verifyAccountChip', 'Verify your account')}
                    verifyButtonLabel={t('auth.verifyButton')}
                    firstInputId="otp"
                    resendButtonTestId="resend-otp-btn"
                    resendCooldownSeconds={60}
                    errorMessage={serverError}
                    onVerify={async (code) => {
                      setServerError(null);
                      setServerMessage(null);
                      try {
                        await authApi.verifyOtp({
                          identifier: targetIdentifier,
                          otp: code,
                          purpose: 'SIGNUP',
                        });
                        setVerifiedNotice(t('auth.otpVerifiedSuccess'));
                        return { ok: true };
                      } catch (err) {
                        const msg = mapError(err);
                        setServerError(msg);
                        return { ok: false };
                      }
                    }}
                    onResend={() => resendOtp(targetIdentifier, 'SIGNUP')}
                    onSuccess={() => navigate('/login')}
                  />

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
        </m.div>

        {/* Right Live Citizen Pass Showcase Panel */}
        <m.div
          initial={reduce ? false : { opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.28, ease: MOTION_EASE_OUT }}
          className="md:col-span-6"
        >
          <AuthShowcasePanel
            mode="signup"
            fullName={watchedFullName}
            contact={targetIdentifier || watchedEmail || watchedMobile}
            step={step}
            verified={Boolean(verifiedNotice)}
            subtitle={t(
              'landing.heroSubtitle',
              'Track municipal repairs, transparent SLA deadlines, and field inspections in real time.'
            )}
          />
        </m.div>
      </div>
    </div>
  );
};
