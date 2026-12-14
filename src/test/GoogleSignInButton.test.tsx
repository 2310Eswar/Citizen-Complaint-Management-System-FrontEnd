import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { authApi } from '@/api/authApi';

vi.mock('@/api/authApi', () => ({
  authApi: {
    googleLogin: vi.fn(),
  },
}));

describe('GoogleSignInButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it('shows setup guidance on click when Google Client ID is not configured', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <GoogleSignInButton mode="signup" onSuccess={vi.fn()} />
      </I18nextProvider>
    );

    const btn = screen.getByTestId('google-signin-fallback-btn');
    expect(btn).toHaveTextContent(/Sign up with Google/i);
    fireEvent.click(btn);
    expect(screen.getByText(/GOOGLE_CLIENT_ID/i)).toBeInTheDocument();
  });

  it('initializes Google Identity Services when configured and exchanges ID token via /auth/google', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'test-client-id.apps.googleusercontent.com');
    let capturedCallback: ((res: { credential?: string }) => void) | null = null;

    (window as unknown as { google: unknown }).google = {
      accounts: {
        id: {
          initialize: (opts: { callback: (res: { credential?: string }) => void }) => {
            capturedCallback = opts.callback;
          },
          renderButton: (host: HTMLElement) => {
            host.innerHTML = '<button type="button">Google GIS</button>';
          },
        },
      },
    };

    const userMock = {
      id: 'u-google-1',
      fullName: 'Eswar S',
      email: 'eswar@gmail.com',
      mobile: null,
      role: 'CITIZEN' as const,
      mustChangePassword: false,
      preferredLanguage: 'en',
      notificationPreferences: { emailUpdates: true, slaAlerts: true },
    };

    vi.mocked(authApi.googleLogin).mockResolvedValueOnce({
      accessToken: 'jwt-abc',
      expiresInSeconds: 900,
      user: userMock,
    });

    const onSuccess = vi.fn();
    render(
      <I18nextProvider i18n={i18n}>
        <GoogleSignInButton mode="signin" onSuccess={onSuccess} />
      </I18nextProvider>
    );

    await waitFor(() => {
      expect(capturedCallback).not.toBeNull();
    });

    capturedCallback!({ credential: 'fake-google-id-token' });

    await waitFor(() => {
      expect(authApi.googleLogin).toHaveBeenCalledWith({
        idToken: 'fake-google-id-token',
        preferredLanguage: expect.stringMatching(/^(en|ta)$/),
      });
      expect(onSuccess).toHaveBeenCalledWith(userMock);
    });
  });
});
