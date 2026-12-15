import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { LazyMotion, domAnimation } from 'motion/react';
import i18n from '@/i18n';
import { authApi } from '@/api/authApi';
import { ProfilePage } from '@/pages/ProfilePage';

const mockUser = {
  id: '5bae947d-cc09-426d-a03c-5656be0aeb53',
  fullName: 'Eswar S',
  email: 'priyasaravananro1983@gmail.com',
  mobile: '+917812815290',
  role: 'CITIZEN' as const,
  mustChangePassword: false,
  preferredLanguage: 'en',
  notificationPreferences: { emailUpdates: true, slaAlerts: true },
  createdAt: '2026-06-15T10:00:00Z',
};

const refreshProfileMock = vi.fn().mockResolvedValue(undefined);

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: mockUser,
    isAuthenticated: true,
    isLoading: false,
    refreshProfile: refreshProfileMock,
  }),
}));

function renderProfile() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <LazyMotion features={domAnimation}>
        <I18nextProvider i18n={i18n}>
          <MemoryRouter>
            <ProfilePage />
          </MemoryRouter>
        </I18nextProvider>
      </LazyMotion>
    </QueryClientProvider>
  );
}

describe('ProfilePage UI upgrade', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
    vi.spyOn(authApi, 'getMe').mockResolvedValue(mockUser);
  });

  it('excludes User ID and Active sessions, masks contact by default, and toggles reveal', async () => {
    renderProfile();
    await waitFor(() => expect(screen.getByText('My profile')).toBeInTheDocument());

    expect(screen.queryByText('User ID')).not.toBeInTheDocument();
    expect(screen.queryByText('Active sessions')).not.toBeInTheDocument();
    expect(screen.getAllByText('p***@gmail.com').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('+91*****90')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reveal email and mobile/i }));
    expect(screen.getByText('priyasaravananro1983@gmail.com')).toBeInTheDocument();
    expect(screen.getByText('+917812815290')).toBeInTheDocument();
  });

  it('shows floating unsaved-changes bar when preferences change and runs 3-step contact OTP flow', async () => {
    vi.spyOn(authApi, 'requestContactChange').mockResolvedValue({ message: 'OTP dispatched' });
    vi.spyOn(authApi, 'verifyContactChange').mockResolvedValue(mockUser);

    renderProfile();
    await waitFor(() => expect(screen.getByText('My profile')).toBeInTheDocument());

    const nameInput = screen.getByLabelText('Full name');
    fireEvent.change(nameInput, { target: { value: 'Eswar Saravanan' } });
    expect(screen.getByText('You have unsaved changes')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    await waitFor(() =>
      expect(screen.queryByText('You have unsaved changes')).not.toBeInTheDocument()
    );

    const contactInput = screen.getByLabelText('New email address');
    fireEvent.change(contactInput, { target: { value: 'newuser@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send verification OTP' }));

    await waitFor(() => expect(screen.getByLabelText('Digit 1 of 6')).toBeInTheDocument());
    fireEvent.paste(screen.getByLabelText('Digit 1 of 6'), {
      clipboardData: { getData: () => '123456' },
    });

    await waitFor(() => expect(screen.getByText('Email updated')).toBeInTheDocument(), {
      timeout: 3000,
    });
  });
});
