import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import { LazyMotion, domAnimation } from 'motion/react';
import { AxiosError, AxiosHeaders } from 'axios';
import i18n from '@/i18n';
import AdminDashboardPage from '@/pages/admin/AdminDashboardPage';
import { typedApi } from '@/api/typedApi';

const renderWithProviders = (ui: React.ReactNode) => {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <LazyMotion features={domAnimation}>
        <MemoryRouter>
          <I18nextProvider i18n={i18n}>{ui}</I18nextProvider>
        </MemoryRouter>
      </LazyMotion>
    </QueryClientProvider>
  );
};

describe('Super Admin Navigation and Users Management UI', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  it('shows Super admin badge and exact navigation tabs with no create-admin action', async () => {
    vi.spyOn(typedApi, 'get').mockImplementation(async (path: string) => {
      if (path === '/api/admin/users') {
        return {
          content: [
            {
              id: 'u-1',
              fullName: 'Eswar Citizen',
              maskedEmail: 'e***@gmail.com',
              maskedMobile: '78*****90',
              role: 'CITIZEN',
              status: 'ACTIVE',
              active: true,
              postingRestricted: false,
              mustChangePassword: false,
              createdAt: '2026-12-01T00:00:00Z',
              lastLoginAt: '2026-12-01T06:00:00Z',
              version: 0,
            },
          ],
          page: 0,
          size: 15,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        } as never;
      }
      return { content: [] } as never;
    });

    renderWithProviders(<AdminDashboardPage />);

    expect(screen.getByTestId('super-admin-role-badge')).toHaveTextContent('Super admin');
    const adminTablist = screen.getByRole('tablist', { name: 'Admin sections' });
    const navTabs = within(adminTablist);
    const usersTab = navTabs.getByRole('tab', { name: 'Users' });
    const deptsTab = navTabs.getByRole('tab', { name: 'Departments' });
    const analyticsTab = navTabs.getByRole('tab', { name: 'Analytics' });
    expect(usersTab).toHaveAttribute('aria-selected', 'true');
    expect(deptsTab).toBeInTheDocument();
    expect(navTabs.getByRole('tab', { name: 'Officers' })).toBeInTheDocument();
    expect(navTabs.getByRole('tab', { name: 'Wards and categories' })).toBeInTheDocument();
    expect(navTabs.getByRole('tab', { name: 'SLA policies' })).toBeInTheDocument();
    expect(navTabs.getByRole('tab', { name: 'Settings' })).toBeInTheDocument();
    expect(navTabs.getByRole('tab', { name: 'Audit log' })).toBeInTheDocument();
    expect(analyticsTab).toBeInTheDocument();
    expect(screen.queryByText(/Create admin|Add admin|Promote/i)).not.toBeInTheDocument();

    // Verify ArrowRight / End / Home keyboard navigation on AdminTabs
    usersTab.focus();
    fireEvent.keyDown(usersTab, { key: 'ArrowRight' });
    expect(deptsTab).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(deptsTab, { key: 'End' });
    expect(analyticsTab).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(analyticsTab, { key: 'Home' });
    expect(usersTab).toHaveAttribute('aria-selected', 'true');

    expect(await screen.findByText('Eswar Citizen')).toBeInTheDocument();
    expect(screen.getByText('e***@gmail.com')).toBeInTheDocument();
    expect(screen.getByText('78*****90')).toBeInTheDocument();
  });

  it('opens user detail drawer, requires reason to reveal contact, enforces ANONYMIZE phrase, and recovers from 409', async () => {
    let detailCalls = 0;
    vi.spyOn(typedApi, 'get').mockImplementation(async (path: string) => {
      if (path === '/api/admin/users') {
        return {
          content: [
            {
              id: 'u-1',
              fullName: 'Kaveri Sundaram',
              maskedEmail: 'k***@gmail.com',
              maskedMobile: '78*****90',
              role: 'CITIZEN',
              status: 'ACTIVE',
              active: true,
              postingRestricted: false,
              version: 1,
            },
          ],
          page: 0,
          size: 15,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        } as never;
      }
      if (path === '/api/admin/users/{id}') {
        detailCalls += 1;
        return {
          id: 'u-1',
          fullName: 'Kaveri Sundaram',
          maskedEmail: 'k***@gmail.com',
          maskedMobile: '78*****90',
          role: 'CITIZEN',
          status: 'ACTIVE',
          active: true,
          postingRestricted: false,
          createdAt: '2026-12-01T00:00:00Z',
          version: detailCalls === 1 ? 1 : 2,
          complaintCountsByStatus: { SUBMITTED: 2 },
          totalComplaints: 2,
        } as never;
      }
      if (path === '/api/admin/audit-log') {
        return { content: [], totalPages: 0 } as never;
      }
      return { content: [] } as never;
    });

    const postSpy = vi.spyOn(typedApi, 'post').mockImplementation(async (path: string) => {
      if (path === '/api/admin/users/{id}/reveal-contact') {
        return {
          userId: 'u-1',
          email: 'kaveri@gmail.com',
          mobile: '7812345690',
          revealedAt: '2026-12-01T08:00:00Z',
        } as never;
      }
      if (path === '/api/admin/users/{id}/suspend') {
        throw new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
          status: 409,
          statusText: 'Conflict',
          headers: new AxiosHeaders(),
          config: { headers: new AxiosHeaders() },
          data: { message: 'User was updated concurrently.' },
        });
      }
      return {} as never;
    });

    renderWithProviders(<AdminDashboardPage />);

    const inspectBtn = await screen.findByRole('button', { name: /Inspect/i });
    fireEvent.click(inspectBtn);

    expect(await screen.findByText('Complaint counts by status (aggregate only)')).toBeInTheDocument();

    // Reveal contact requires reason and shows logged notice
    fireEvent.click(screen.getByRole('button', { name: /Reveal contact/i }));
    expect(screen.getAllByText(/recorded permanently in the admin audit log/i).length).toBeGreaterThan(0);
    const reasonInput = screen.getByLabelText(/Audit reason/i);
    fireEvent.change(reasonInput, { target: { value: 'Phone verification' } });
    fireEvent.click(screen.getAllByRole('button', { name: /Reveal contact/i }).pop()!);

    await waitFor(() => expect(postSpy).toHaveBeenCalledWith('/api/admin/users/{id}/reveal-contact', expect.anything()));
    expect(await screen.findByText('kaveri@gmail.com')).toBeInTheDocument();

    // Suspend -> simulate 409 Conflict and click "Reload the latest and re-apply"
    fireEvent.click(screen.getByRole('button', { name: /^Suspend$/i }));
    fireEvent.change(screen.getByLabelText(/Audit reason/i), { target: { value: 'Abuse check' } });
    fireEvent.click(screen.getAllByRole('button', { name: /^Suspend$/i }).pop()!);

    expect(await screen.findByText(/User was updated concurrently/i)).toBeInTheDocument();
    const reloadBtn = screen.getByRole('button', { name: /Reload the latest and re-apply/i });
    fireEvent.click(reloadBtn);
    await waitFor(() => expect(detailCalls).toBeGreaterThanOrEqual(2));

    // Close suspend dialog and verify Anonymize requires typing ANONYMIZE phrase
    const cancelBtn = screen.queryByRole('button', { name: /^Cancel$/i });
    if (cancelBtn) fireEvent.click(cancelBtn);
    fireEvent.click(screen.getByRole('button', { name: /^Anonymize$/i }));
    fireEvent.change(screen.getByLabelText(/Audit reason/i), { target: { value: 'GDPR erasure request' } });
    const confirmAnonymizeBtn = screen.getAllByRole('button', { name: /^Anonymize$/i }).pop()!;
    expect(confirmAnonymizeBtn).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Type ANONYMIZE to confirm/i), { target: { value: 'WRONG' } });
    expect(confirmAnonymizeBtn).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Type ANONYMIZE to confirm/i), { target: { value: 'ANONYMIZE' } });
    expect(confirmAnonymizeBtn).not.toBeDisabled();
    const closeAnonBtn = screen.queryByRole('button', { name: /^Cancel$/i });
    if (closeAnonBtn) fireEvent.click(closeAnonBtn);

    // Switch to Tamil cleanly
    await i18n.changeLanguage('ta');
    expect(await screen.findByText('சூப்பர் அட்மின்')).toBeInTheDocument();
  });
});
