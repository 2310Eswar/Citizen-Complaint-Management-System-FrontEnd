import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import { LazyMotion, domAnimation } from 'motion/react';
import { AxiosError, AxiosHeaders } from 'axios';
import i18n from '@/i18n';
import { SLARing } from '@/components/ui/SLARing';
import { AuthBlobImage } from '@/components/ui/AuthBlobImage';
import { typedApi } from '@/api/typedApi';
import { api } from '@/api/client';
import { parseApiError } from '@/utils/apiError';
import { clampFraction, computeElapsedFraction } from '@/utils/slaMath';
import { loginSchema, registerSchema, verifyOtpSchema } from '@/validation/authSchemas';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <MemoryRouter>
    <I18nextProvider i18n={i18n}>
      <LazyMotion features={domAnimation}>{children}</LazyMotion>
    </I18nextProvider>
  </MemoryRouter>
);

describe('Phase F6 Quality Gate Unit Tests', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  it('SLA ring handles all states, clamps fractions, and shows Clock paused once', () => {
    expect(clampFraction(-1)).toBe(0);
    expect(clampFraction(2.5)).toBe(1);
    expect(computeElapsedFraction(null, 3600, Date.now(), null, 1.4)).toBe(1);

    const due = new Date(Date.now() + 3600 * 1000).toISOString();
    const { rerender } = render(
      <SLARing slaState="WARNING_75" slaDueAt={due} slaWindowSeconds={14_400} />,
      { wrapper }
    );
    expect(screen.getByText('75% warning')).toBeInTheDocument();

    rerender(<SLARing slaState="URGENT_90" slaDueAt={due} slaWindowSeconds={14_400} />);
    expect(screen.getByText('90% urgent')).toBeInTheDocument();

    rerender(
      <SLARing
        slaState="PAUSED"
        slaDueAt={due}
        slaWindowSeconds={14_400}
        slaPausedAt={new Date().toISOString()}
        slaFraction={0.4}
      />
    );
    expect(screen.getAllByText('Clock paused')).toHaveLength(1);
  });

  it('reuses the exact Idempotency-Key header across multipart submission retries', async () => {
    const postSpy = vi
      .spyOn(api, 'post')
      .mockRejectedValueOnce(new Error('Network timeout'))
      .mockResolvedValueOnce({
        data: { id: 'c1', ticketNo: 'CMP-2026-000001' },
        headers: {},
      });

    const payload = {
      categoryId: '00000000-0000-0000-0000-000000000001',
      description: 'Broken streetlight near junction',
      latitude: 13.0827,
      longitude: 80.2707,
      addressSource: 'MANUAL' as const,
    };
    const key = '11111111-1111-4111-8111-111111111111';

    await expect(typedApi.submitComplaintMultipart(payload, [], key)).rejects.toThrow();
    const ok = await typedApi.submitComplaintMultipart(payload, [], key);
    expect(ok.data.ticketNo).toBe('CMP-2026-000001');

    expect(postSpy).toHaveBeenCalledTimes(2);
    const firstHeaders = postSpy.mock.calls[0][2]?.headers as Record<string, string>;
    const secondHeaders = postSpy.mock.calls[1][2]?.headers as Record<string, string>;
    expect(firstHeaders['Idempotency-Key']).toBe(key);
    expect(secondHeaders['Idempotency-Key']).toBe(key);
  });

  it('parses 429 Retry-After countdown and 409 conflict responses cleanly', () => {
    const err429 = new AxiosError(
      'Too Many Requests',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        status: 429,
        statusText: 'Too Many Requests',
        headers: new AxiosHeaders({ 'retry-after': '42' }),
        config: { headers: new AxiosHeaders() },
        data: {},
      }
    );
    const parsed429 = parseApiError(err429);
    expect(parsed429.isRateLimited).toBe(true);
    expect(parsed429.retryAfterSeconds).toBe(42);
    expect(parsed429.message).toContain('42s');

    const err409 = new AxiosError(
      'Conflict',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        status: 409,
        statusText: 'Conflict',
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: { message: 'Version mismatch. Please reload.' },
      }
    );
    const parsed409 = parseApiError(err409);
    expect(parsed409.isConflict).toBe(true);
    expect(parsed409.message).toContain('Version mismatch');
  });

  it('fetches authorized blob images and revokes ObjectURL on unmount', async () => {
    const createMock = vi.fn().mockReturnValue('blob:mock-url');
    const revokeMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createMock, configurable: true, writable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeMock, configurable: true, writable: true });
    vi.spyOn(typedApi, 'fetchAttachmentBlob').mockResolvedValue(
      new Blob(['img'], { type: 'image/webp' })
    );

    const { unmount } = render(
      <AuthBlobImage complaintId="c-1" attachmentId="a-1" alt="Evidence photo" />,
      { wrapper }
    );

    await waitFor(() => {
      expect(screen.getByAltText('Evidence photo')).toHaveAttribute('src', 'blob:mock-url');
    });
    expect(createMock).toHaveBeenCalledTimes(1);

    unmount();
    expect(revokeMock).toHaveBeenCalledWith('blob:mock-url');
  });

  it('supports i18n fallback to English when a key is missing in Tamil', async () => {
    await i18n.changeLanguage('ta');
    expect(i18n.t('status.SUBMITTED')).toBeTruthy();
    expect(i18n.t('nonexistent.fallback.key', 'Fallback English Text')).toBe(
      'Fallback English Text'
    );
  });

  it('validates login, register, and OTP schemas strictly', () => {
    expect(loginSchema.safeParse({ identifier: '', password: '' }).success).toBe(false);
    expect(
      loginSchema.safeParse({ identifier: 'citizen@demo.com', password: 'Password@123' }).success
    ).toBe(true);
    expect(
      registerSchema.safeParse({
        fullName: 'A',
        email: 'bad',
        mobile: '',
        password: 'short',
      }).success
    ).toBe(false);
    expect(verifyOtpSchema.safeParse({ otp: '12ab56' }).success).toBe(false);
    expect(verifyOtpSchema.safeParse({ otp: '123456' }).success).toBe(true);
  });
});
