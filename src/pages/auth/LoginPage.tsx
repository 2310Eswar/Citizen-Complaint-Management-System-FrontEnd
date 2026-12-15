import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LogIn } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useApiErrorMapper } from '@/hooks/useAuthActions';
import { LoginFormValues, loginSchema } from '@/validation/authSchemas';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { HeroPanel } from '@/components/ui/HeroPanel';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import type { UserProfile } from '@/types';

interface LocationState {
  from?: { pathname: string };
}


export const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const mapError = useApiErrorMapper();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const resolveDefaultRedirect = (loggedInUser: UserProfile): string => {
    if (loggedInUser.mustChangePassword) return '/change-password';
    const fromPath = (location.state as LocationState | null)?.from?.pathname;
    if (fromPath && fromPath !== '/login') {
      const roleMatches =
        (fromPath.startsWith('/admin') && loggedInUser.role === 'ADMIN') ||
        (fromPath.startsWith('/officer') && loggedInUser.role === 'OFFICER') ||
        (fromPath.startsWith('/citizen') && loggedInUser.role === 'CITIZEN') ||
        (!fromPath.startsWith('/admin') &&
          !fromPath.startsWith('/officer') &&
          !fromPath.startsWith('/citizen'));
      if (roleMatches) return fromPath;
    }
    if (loggedInUser.role === 'ADMIN') return '/admin';
    if (loggedInUser.role === 'OFFICER') return '/officer';
    return '/citizen';
  };

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const loggedInUser = await login(values);
      navigate(resolveDefaultRedirect(loggedInUser), { replace: true });
    } catch (err) {
      setServerError(mapError(err));
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl items-stretch gap-6 py-4 sm:py-8 lg:grid-cols-2">
      <div className="civic-card flex min-w-0 flex-col justify-center p-5 sm:p-8">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
          {t('auth.loginTitle')}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">{t('auth.loginSubtitle')}</p>

        {serverError && (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-crimson/40 bg-crimson-bg p-3 text-sm font-medium text-crimson"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <Input
            id="identifier"
            type="text"
            autoComplete="username"
            label={t('auth.identifierLabel')}
            placeholder={t('auth.identifierPlaceholder')}
            error={errors.identifier?.message ? t(errors.identifier.message) : undefined}
            {...register('identifier')}
          />

          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            label={t('auth.passwordLabel')}
            placeholder={t('auth.passwordPlaceholder')}
            error={errors.password?.message ? t(errors.password.message) : undefined}
            {...register('password')}
          />

          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={isSubmitting}
            className="w-full"
            leftIcon={<LogIn className="h-4 w-4" aria-hidden="true" />}
          >
            {isSubmitting ? t('auth.signingIn') : t('auth.signInButton')}
          </Button>
        </form>

        <div className="mt-4">
          <GoogleSignInButton
            mode="signin"
            onSuccess={(loggedInUser) =>
              navigate(resolveDefaultRedirect(loggedInUser), { replace: true })
            }
            onError={(err) => setServerError(mapError(err))}
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-ink-muted">
          <Link to="/forgot-password" className="civic-text-link min-h-[36px]">
            {t('auth.forgotPasswordLink')}
          </Link>
          <span>
            {t('auth.noAccount')}{' '}
            <Link to="/register" className="civic-text-link">
              {t('auth.registerLink')}
            </Link>
          </span>
        </div>
      </div>

      <HeroPanel
        tagline={t('public.heroTagline', 'CivicCare Portal')}
        title={t('auth.loginHeroTitle', 'Faster resolution for every neighborhood issue.')}
        subtitle={t(
          'auth.loginHeroSubtitle',
          'Track live SLA deadlines, officer handoffs, and verified photo proof from a single portal.'
        )}
        showCivicTiles
        className="hidden lg:flex lg:flex-col lg:justify-center"
      />
    </div>
  );
};
