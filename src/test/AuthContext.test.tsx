import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from 'axios';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { authApi } from '@/api/authApi';
import { api, refreshAccessToken, setAccessToken, getAccessToken } from '@/api/client';
import type { AuthResponse } from '@/types';

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('axios')>();
  const mockPost = vi.fn();
  const mockCreate = vi.fn(() => actual.default.create());
  return {
    ...actual,
    default: {
      ...actual.default,
      post: mockPost,
      create: mockCreate,
    },
  };
});

const TestProbe = () => {
  const { user, isAuthenticated, isLoading, login, logout } = useAuth();
  if (isLoading) return <div>loading</div>;
  return (
    <div>
      <span data-testid="auth-status">{isAuthenticated ? 'yes' : 'no'}</span>
      <span data-testid="user-email">{user?.email ?? 'none'}</span>
      <button onClick={() => void login({ identifier: 'citizen2@demo.com', password: 'pw' })}>
        login-second
      </button>
      <button onClick={() => void logout()}>logout</button>
    </div>
  );
};

describe('AuthContext & Refresh Deduplication', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setAccessToken(null);
  });

  it('silently refreshes session on mount and updates in-memory token', async () => {
    const authPayload: AuthResponse = {
      accessToken: 'jwt-in-memory-1',
      expiresInSeconds: 900,
      user: {
        id: 'u-1',
        fullName: 'Test Citizen',
        email: 'citizen@demo.com',
        mobile: '+919876543210',
        role: 'CITIZEN',
        mustChangePassword: false,
      },
    };
    vi.mocked(axios.post).mockResolvedValueOnce({ data: authPayload });

    render(
      <AuthProvider>
        <TestProbe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('yes');
    });
    expect(screen.getByTestId('user-email')).toHaveTextContent('citizen@demo.com');
    expect(getAccessToken()).toBe('jwt-in-memory-1');
  });

  it('deduplicates concurrent refreshAccessToken calls into a single HTTP request', async () => {
    const authPayload: AuthResponse = {
      accessToken: 'dedup-token-2',
      expiresInSeconds: 900,
      user: {
        id: 'u-1',
        fullName: 'Test Citizen',
        email: 'citizen@demo.com',
        mobile: null,
        role: 'CITIZEN',
        mustChangePassword: false,
      },
    };

    let resolvePromise!: (val: { data: AuthResponse }) => void;
    const deferred = new Promise<{ data: AuthResponse }>((resolve) => {
      resolvePromise = resolve;
    });
    vi.mocked(axios.post).mockReturnValueOnce(deferred as never);

    const p1 = refreshAccessToken();
    const p2 = refreshAccessToken();
    const p3 = refreshAccessToken();

    expect(axios.post).toHaveBeenCalledTimes(1);
    resolvePromise({ data: authPayload });

    const [r1, r2, r3] = await Promise.all([p1, p2, p3]);
    expect(r1.accessToken).toBe('dedup-token-2');
    expect(r2.accessToken).toBe('dedup-token-2');
    expect(r3.accessToken).toBe('dedup-token-2');
  });

  it('clears session across tabs when BroadcastChannel emits LOGOUT', async () => {
    const listeners: Array<(event: MessageEvent<{ type: string }>) => void> = [];
    class MockBroadcastChannel {
      name: string;
      onmessage: ((event: MessageEvent<{ type: string }>) => void) | null = null;
      constructor(name: string) {
        this.name = name;
        setTimeout(() => {
          if (this.onmessage) listeners.push(this.onmessage);
        }, 0);
      }
      postMessage() {}
      close() {}
    }
    vi.stubGlobal('BroadcastChannel', MockBroadcastChannel);

    const authPayload: AuthResponse = {
      accessToken: 'jwt-cross-tab',
      expiresInSeconds: 900,
      user: {
        id: 'u-2',
        fullName: 'Cross Tab User',
        email: 'tab@demo.com',
        mobile: null,
        role: 'CITIZEN',
        mustChangePassword: false,
      },
    };
    vi.mocked(axios.post).mockResolvedValueOnce({ data: authPayload });

    render(
      <AuthProvider>
        <TestProbe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('yes');
    });

    await act(async () => {
      listeners.forEach((fn) => fn({ data: { type: 'LOGOUT' } } as MessageEvent<{ type: string }>));
    });

    expect(screen.getByTestId('auth-status')).toHaveTextContent('no');
    expect(getAccessToken()).toBeNull();
    vi.unstubAllGlobals();
    // Ensure api export is referenced cleanly
    expect(api).toBeDefined();
  });

  it('clears React Query cache and saved complaint draft on logout and account switch', async () => {
    const firstCitizen: AuthResponse = {
      accessToken: 'jwt-citizen-1',
      expiresInSeconds: 900,
      user: {
        id: 'c-1',
        fullName: 'First Citizen',
        email: 'citizen1@demo.com',
        mobile: null,
        role: 'CITIZEN',
        mustChangePassword: false,
      },
    };
    const secondCitizen: AuthResponse = {
      accessToken: 'jwt-citizen-2',
      expiresInSeconds: 900,
      user: {
        id: 'c-2',
        fullName: 'Second Citizen',
        email: 'citizen2@demo.com',
        mobile: null,
        role: 'CITIZEN',
        mustChangePassword: false,
      },
    };

    vi.mocked(axios.post).mockResolvedValueOnce({ data: firstCitizen });
    vi.spyOn(authApi, 'logout').mockResolvedValue(undefined);
    vi.spyOn(authApi, 'login').mockResolvedValueOnce(secondCitizen);

    const qc = new QueryClient({
      defaultOptions: { queries: { staleTime: 30_000 } },
    });
    qc.setQueryData(['citizen-complaints', { page: 0 }], {
      content: [{ id: 't-1', description: 'First citizen secret issue' }],
    });
    window.localStorage.setItem('civic_report_draft_v1', JSON.stringify({ description: 'Draft 1' }));

    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <TestProbe />
        </AuthProvider>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('user-email')).toHaveTextContent('citizen1@demo.com');
    });
    expect(qc.getQueryCache().getAll()).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'logout' }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('no');
    });
    expect(qc.getQueryCache().getAll()).toHaveLength(0);
    expect(window.localStorage.getItem('civic_report_draft_v1')).toBeNull();

    // Even if cache was populated before second login, login clears prior user's cache cleanly
    qc.setQueryData(['citizen-complaints', { page: 0 }], {
      content: [{ id: 'stale', description: 'Stale issue' }],
    });
    fireEvent.click(screen.getByRole('button', { name: 'login-second' }));

    await waitFor(() => {
      expect(screen.getByTestId('user-email')).toHaveTextContent('citizen2@demo.com');
    });
    expect(qc.getQueryCache().getAll()).toHaveLength(0);
  });
});
