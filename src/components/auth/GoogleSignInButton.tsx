import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { authApi } from '@/api/authApi';
import type { Schemas } from '@/api/typedApi';
import { useOptionalAuth } from '@/context/AuthContext';
import type { UserProfile } from '@/types';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (options: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              logo_alignment?: 'left' | 'center';
              width?: number;
            }
          ) => void;
        };
      };
    };
  }
}

export interface GoogleSignInButtonProps {
  mode?: 'signin' | 'signup';
  onSuccess: (user: UserProfile) => void;
  onError?: (error: unknown) => void;
  disabled?: boolean;
}

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
let gisScriptPromise: Promise<void> | null = null;
let cachedPublicClientId: string | null | undefined;

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.google?.accounts?.id) return Promise.resolve();
  if (import.meta.env.MODE === 'test') return Promise.reject(new Error('Test mode without mocked GIS'));
  if (gisScriptPromise) return gisScriptPromise;

  gisScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById('google-identity-script') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In')), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.id = 'google-identity-script';
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisScriptPromise = null;
      reject(new Error('Failed to load Google Sign-In script'));
    };
    document.head.appendChild(script);
  });

  return gisScriptPromise;
}

const GoogleGLogo: React.FC = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.88z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.95H1.29v3.1A12 12 0 0 0 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.3 14.28A7.2 7.2 0 0 1 4.92 12c0-.79.14-1.56.38-2.28V6.62H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l4.01-3.1z"
    />
    <path
      fill="#EA4335"
      d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l4.01 3.1C6.24 6.88 8.88 4.77 12 4.77z"
    />
  </svg>
);

export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  mode = 'signin',
  onSuccess,
  onError,
  disabled = false,
}) => {
  const { t, i18n } = useTranslation();
  const auth = useOptionalAuth();
  const buttonHostRef = useRef<HTMLDivElement | null>(null);
  const [clientId, setClientId] = useState<string | null>(() => {
    const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
    if (envId) return envId;
    return cachedPublicClientId ?? null;
  });
  const [gisReady, setGisReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [setupHintVisible, setSetupHintVisible] = useState(false);

  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  useEffect(() => {
    if (clientId || cachedPublicClientId !== undefined) return undefined;
    if (import.meta.env.MODE === 'test') return undefined;

    let cancelled = false;
    void api
      .get<Schemas['PublicSettingsDto']>('/public/settings')
      .then((res) => {
        const fetched = res.data?.googleClientId?.trim() || null;
        cachedPublicClientId = fetched;
        if (!cancelled && fetched) setClientId(fetched);
      })
      .catch(() => {
        cachedPublicClientId = null;
      });
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  useEffect(() => {
    if (!clientId) return undefined;
    let cancelled = false;

    void loadGoogleIdentityScript()
      .then(() => {
        if (cancelled || !window.google?.accounts?.id || !buttonHostRef.current) return;
        const lang: 'en' | 'ta' = i18n.language?.startsWith('ta') ? 'ta' : 'en';
        const isDark =
          typeof document !== 'undefined' &&
          document.documentElement.classList.contains('dark');

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            if (!response.credential) return;
            setSubmitting(true);
            try {
              const user = auth?.loginWithGoogle
                ? await auth.loginWithGoogle({ idToken: response.credential, preferredLanguage: lang })
                : (await authApi.googleLogin({ idToken: response.credential, preferredLanguage: lang })).user;
              onSuccessRef.current(user);
            } catch (err) {
              onErrorRef.current?.(err);
            } finally {
              setSubmitting(false);
            }
          },
        });

        buttonHostRef.current.innerHTML = '';
        const hostWidth = Math.min(Math.max(buttonHostRef.current.clientWidth || 320, 220), 400);
        window.google.accounts.id.renderButton(buttonHostRef.current, {
          theme: isDark ? 'filled_black' : 'outline',
          size: 'large',
          shape: 'pill',
          text: mode === 'signup' ? 'signup_with' : 'continue_with',
          logo_alignment: 'center',
          width: hostWidth,
        });
        if (!cancelled) setGisReady(true);
      })
      .catch(() => {
        if (!cancelled) setGisReady(false);
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, mode, i18n.language, auth]);

  const label =
    mode === 'signup'
      ? t('auth.signUpWithGoogle', 'Sign up with Google')
      : t('auth.continueWithGoogle', 'Continue with Google');

  return (
    <div className="space-y-2">
      <div className="relative flex items-center py-1" aria-hidden="true">
        <span className="flex-grow border-t border-border" />
        <span className="mx-3 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
          {t('auth.orDivider', 'or')}
        </span>
        <span className="flex-grow border-t border-border" />
      </div>

      {clientId ? (
        <div className="relative">
          <div
            ref={buttonHostRef}
            data-testid="google-gsi-button-host"
            className={`flex min-h-[44px] w-full items-center justify-center ${
              disabled || submitting ? 'pointer-events-none opacity-60' : ''
            }`}
          />
          {!gisReady && (
            <button
              type="button"
              disabled
              className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-full border border-border bg-[var(--shell)] px-5 py-2.5 text-sm font-semibold text-ink shadow-card transition-colors"
            >
              <Loader2 className="h-4 w-4 animate-spin text-ink-muted" aria-hidden="true" />
              <span>{label}</span>
            </button>
          )}
          {submitting && (
            <div className="mt-1.5 flex items-center justify-center gap-1.5 text-xs font-medium text-ink-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>{t('auth.signingInWithGoogle', 'Signing in with Google…')}</span>
            </div>
          )}
        </div>
      ) : (
        <>
          <button
            type="button"
            data-testid="google-signin-fallback-btn"
            disabled={disabled}
            onClick={() => setSetupHintVisible((v) => !v)}
            className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-full border border-border bg-[var(--shell)] px-5 py-2.5 text-sm font-semibold text-ink shadow-card transition-[background-color,border-color,transform] duration-150 hover:border-border-strong hover:bg-[var(--surface-2)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <GoogleGLogo />
            <span>{label}</span>
          </button>
          {setupHintVisible && (
            <div
              role="status"
              className="rounded-2xl border border-amber-signal/35 bg-amber-bg p-3 text-xs leading-relaxed text-amber-text"
            >
              {t(
                'auth.googleClientIdMissing',
                'Google Sign-In is ready once GOOGLE_CLIENT_ID is set in .env (or VITE_GOOGLE_CLIENT_ID in .env.local) with http://localhost:5173 authorized in Google Cloud Console.'
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
