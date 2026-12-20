import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { authApi } from '@/api/authApi';
import { useAuth } from '@/context/AuthContext';
import { useApiErrorMapper } from '@/hooks/useAuthActions';
import { ChangePasswordFormValues, changePasswordSchema } from '@/validation/authSchemas';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export const ChangePasswordPage: React.FC = () => {
  const { t } = useTranslation();
  const { user, markPasswordChanged } = useAuth();
  const navigate = useNavigate();
  const mapError = useApiErrorMapper();

  const [serverError, setServerError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
  });

  const onSubmit = async (values: ChangePasswordFormValues) => {
    setServerError(null);
    setSuccessMsg(null);
    try {
      await authApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      markPasswordChanged();
      setSuccessMsg(t('auth.passwordChangedSuccess'));
      const destination =
        user?.role === 'ADMIN' ? '/admin' : user?.role === 'OFFICER' ? '/officer' : '/citizen';
      window.setTimeout(() => navigate(destination, { replace: true }), 800);
    } catch (err) {
      setServerError(mapError(err));
    }
  };

  return (
    <div className="civic-card mx-auto mt-10 max-w-md p-6 sm:p-8">
      <h1 className="text-xl font-bold tracking-tight text-ink">{t('auth.changePasswordTitle')}</h1>

      {user?.mustChangePassword && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-signal/45 bg-amber-bg p-3 text-xs font-medium text-amber-text"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-signal" aria-hidden="true" />
          <span>{t('auth.forcedChangeNotice')}</span>
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-crimson/40 bg-crimson-bg p-3 text-sm font-medium text-crimson"
        >
          {serverError}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="mt-4 rounded-2xl border border-success/40 bg-success-bg p-3 text-sm font-medium text-success"
        >
          {successMsg}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <Input
          id="currentPassword"
          type="password"
          floating
          label={t('auth.currentPasswordLabel')}
          error={errors.currentPassword?.message ? t(errors.currentPassword.message) : undefined}
          {...register('currentPassword')}
        />

        <Input
          id="newPassword"
          type="password"
          floating
          label={t('auth.newPasswordLabel')}
          placeholder={t('auth.passwordPlaceholder')}
          error={errors.newPassword?.message ? t(errors.newPassword.message) : undefined}
          {...register('newPassword')}
        />

        <Input
          id="confirmPassword"
          type="password"
          floating
          label={t('auth.confirmPasswordLabel')}
          placeholder={t('auth.passwordPlaceholder')}
          error={errors.confirmPassword?.message ? t(errors.confirmPassword.message) : undefined}
          {...register('confirmPassword')}
        />

        <Button type="submit" variant="primary" loading={isSubmitting} className="w-full">
          {t('auth.updatePasswordButton')}
        </Button>
      </form>
    </div>
  );
};
