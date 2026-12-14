import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail } from 'lucide-react';
import { authApi } from '@/api/authApi';
import { useApiErrorMapper, useOtpVerificationFlow } from '@/hooks/useAuthActions';
import {
  ForgotPasswordFormValues,
  ResetPasswordFormValues,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '@/validation/authSchemas';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { HeroPanel } from '@/components/ui/HeroPanel';

export const ForgotPasswordPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const mapError = useApiErrorMapper();

  const [step, setStep] = useState<'REQUEST' | 'RESET'>('REQUEST');
  const [targetIdentifier, setTargetIdentifier] = useState<string>('');
  const [resetDone, setResetDone] = useState<string | null>(null);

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

  const requestForm = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const resetForm = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
  });

  const onRequestSubmit = async (values: ForgotPasswordFormValues) => {
    setServerError(null);
    setServerMessage(null);
    try {
      await authApi.forgotPassword(values.identifier);
      setTargetIdentifier(values.identifier.trim());
      setServerMessage(t('auth.genericOtpSuccess'));
      startCooldown(60);
      setStep('RESET');
    } catch (err) {
      setServerError(mapError(err));
    }
  };

  const onResetSubmit = async (values: ResetPasswordFormValues) => {
    setServerError(null);
    setServerMessage(null);
    try {
      await authApi.resetPassword({
        identifier: targetIdentifier,
        otp: values.otp,
        newPassword: values.newPassword,
      });
      setResetDone(t('auth.passwordResetSuccess'));
      window.setTimeout(() => navigate('/login'), 1200);
    } catch (err) {
      setServerError(mapError(err));
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl items-stretch gap-6 py-4 lg:grid-cols-12">
      <div className="hidden lg:col-span-5 lg:flex">
        <HeroPanel
          tagline={t('nav.civicCare', 'CivicCare')}
          title={t('landing.heroTitle', 'Report civic issues in minutes')}
          subtitle={t(
            'landing.heroSubtitle',
            'Track municipal repairs, transparent SLA deadlines, and field inspections in real time.'
          )}
          showCivicTiles
          className="flex w-full flex-col justify-between"
        />
      </div>
      <div className="civic-card mx-auto w-full max-w-md p-6 sm:p-8 lg:col-span-7 lg:max-w-none">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
          {t('auth.forgotTitle')}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">{t('auth.forgotSubtitle')}</p>

      {serverError && (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-crimson/40 bg-crimson-bg p-3 text-sm font-medium text-crimson"
        >
          {serverError}
        </div>
      )}

      {serverMessage && (
        <div
          role="status"
          className="mt-4 rounded-2xl border border-brand/35 bg-brand-soft p-3 text-sm font-medium text-brand"
        >
          {serverMessage}
        </div>
      )}

      {resetDone && (
        <div
          role="status"
          className="mt-4 rounded-2xl border border-success/40 bg-success-bg p-3 text-sm font-medium text-success"
        >
          {resetDone}
        </div>
      )}

      {step === 'REQUEST' ? (
        <form onSubmit={requestForm.handleSubmit(onRequestSubmit)} className="mt-6 space-y-4" noValidate>
          <Input
            id="fp-identifier"
            type="text"
            label={t('auth.identifierLabel')}
            placeholder={t('auth.identifierPlaceholder')}
            error={
              requestForm.formState.errors.identifier?.message
                ? t(requestForm.formState.errors.identifier.message)
                : undefined
            }
            {...requestForm.register('identifier')}
          />

          <Button
            type="submit"
            variant="primary"
            loading={requestForm.formState.isSubmitting}
            className="w-full"
          >
            {requestForm.formState.isSubmitting ? t('auth.sendingOtp') : t('auth.requestResetOtp')}
          </Button>
        </form>
      ) : (
        <form onSubmit={resetForm.handleSubmit(onResetSubmit)} className="mt-6 space-y-4" noValidate>
          <Input
            id="fp-otp"
            type="text"
            inputMode="numeric"
            maxLength={6}
            label={t('auth.otpLabel')}
            placeholder={t('auth.otpPlaceholder')}
            className="font-ticket tracking-widest"
            error={
              resetForm.formState.errors.otp?.message
                ? t(resetForm.formState.errors.otp.message)
                : undefined
            }
            {...resetForm.register('otp')}
          />

          <Input
            id="fp-newPassword"
            type="password"
            label={t('auth.newPasswordLabel')}
            placeholder={t('auth.passwordPlaceholder')}
            error={
              resetForm.formState.errors.newPassword?.message
                ? t(resetForm.formState.errors.newPassword.message)
                : undefined
            }
            {...resetForm.register('newPassword')}
          />

          <Input
            id="fp-confirmPassword"
            type="password"
            label={t('auth.confirmPasswordLabel')}
            placeholder={t('auth.passwordPlaceholder')}
            error={
              resetForm.formState.errors.confirmPassword?.message
                ? t(resetForm.formState.errors.confirmPassword.message)
                : undefined
            }
            {...resetForm.register('confirmPassword')}
          />

          <Button
            type="submit"
            variant="primary"
            loading={resetForm.formState.isSubmitting}
            className="w-full"
          >
            {t('auth.resetPasswordButton')}
          </Button>

          <Button
            type="button"
            variant="secondary"
            disabled={isCoolingDown}
            onClick={() => resendOtp(targetIdentifier, 'PASSWORD_RESET')}
            className="w-full"
          >
            {isCoolingDown
              ? t('auth.resendCooldown', { seconds: secondsLeft })
              : t('auth.resendOtp')}
          </Button>
        </form>
      )}

      <div className="mt-5 border-t border-border pt-4 text-center text-xs text-ink-muted">
        <Link to="/login" className="font-semibold text-[var(--accent-solid)] hover:underline">
          {t('auth.backToLogin')}
        </Link>
      </div>

      {import.meta.env.DEV && (
        <p
          data-testid="dev-mailhog-hint"
          className="mt-4 flex items-start gap-2 rounded-md border border-border bg-surface-muted/60 p-2.5 text-xs text-ink-muted"
        >
          <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
          <span>{t('auth.devMailhogHint')}</span>
        </p>
      )}
      </div>
    </div>
  );
};
