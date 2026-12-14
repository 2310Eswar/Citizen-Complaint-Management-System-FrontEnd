import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import axios from 'axios';
import { AuthProvider } from '@/context/AuthContext';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { ForbiddenPage } from '@/pages/ForbiddenPage';
import type { AuthResponse } from '@/types';

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('axios')>();
  return {
    ...actual,
    default: {
      ...actual.default,
      post: vi.fn(),
      create: vi.fn(() => actual.default.create()),
    },
  };
});

describe('ProtectedRoute Guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects unauthenticated users to /login', async () => {
    vi.mocked(axios.post).mockRejectedValueOnce(new Error('No session'));

    render(
      <MemoryRouter initialEntries={['/citizen']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<div data-testid="login-page">Login</div>} />
            <Route
              path="/citizen"
              element={
                <ProtectedRoute allowedRoles={['CITIZEN']}>
                  <div data-testid="citizen-page">Citizen</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('login-page')).toBeInTheDocument();
    });
  });

  it('forces newly provisioned officers with mustChangePassword=true to /change-password', async () => {
    const payload: AuthResponse = {
      accessToken: 'officer-token',
      expiresInSeconds: 900,
      user: {
        id: 'off-1',
        fullName: 'New Officer',
        email: 'new.officer@civic.gov',
        mobile: '+919000000010',
        role: 'OFFICER',
        level: 0,
        mustChangePassword: true,
      },
    };
    vi.mocked(axios.post).mockResolvedValueOnce({ data: payload });

    render(
      <MemoryRouter initialEntries={['/officer']}>
        <AuthProvider>
          <Routes>
            <Route path="/change-password" element={<div data-testid="change-pw-page">ChangePw</div>} />
            <Route
              path="/officer"
              element={
                <ProtectedRoute allowedRoles={['OFFICER']}>
                  <div data-testid="officer-page">Officer</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('change-pw-page')).toBeInTheDocument();
    });
  });

  it('renders 403 Forbidden when officer level is below minOfficerLevel', async () => {
    const payload: AuthResponse = {
      accessToken: 'l0-token',
      expiresInSeconds: 900,
      user: {
        id: 'off-0',
        fullName: 'Field Officer',
        email: 'l0@civic.gov',
        mobile: '+919000000011',
        role: 'OFFICER',
        level: 0,
        mustChangePassword: false,
      },
    };
    vi.mocked(axios.post).mockResolvedValueOnce({ data: payload });

    render(
      <MemoryRouter initialEntries={['/officer/commissioner']}>
        <AuthProvider>
          <Routes>
            <Route path="/forbidden" element={<ForbiddenPage />} />
            <Route
              path="/officer/commissioner"
              element={
                <ProtectedRoute allowedRoles={['OFFICER', 'ADMIN']} minOfficerLevel={3}>
                  <div data-testid="commissioner-page">Commissioner</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/403 - Access Denied/i)).toBeInTheDocument();
    });
  });
});
