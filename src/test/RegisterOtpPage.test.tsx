import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RegisterOtpPage } from '@/pages/auth/RegisterOtpPage';
import { authApi } from '@/api/authApi';

vi.mock('@/api/authApi', () => ({
  authApi: {
    register: vi.fn(),
    verifyOtp: vi.fn(),
    resendOtp: vi.fn(),
  },
}));

describe('RegisterOtpPage Validation & OTP States', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates missing email/mobile and password rules via Zod', async () => {
    render(
      <MemoryRouter>
        <RegisterOtpPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'John Doe' } });
    fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: /Send Verification OTP/i }));

    await waitFor(() => {
      expect(screen.getByText(/Provide at least an email address or a mobile number/i)).toBeInTheDocument();
      expect(screen.getByText(/Password must be at least 10 characters/i)).toBeInTheDocument();
    });
    expect(authApi.register).not.toHaveBeenCalled();
  });

  it('transitions to OTP verification step with 60s resend cooldown and submits OTP', async () => {
    vi.mocked(authApi.register).mockResolvedValueOnce({
      message: 'If the provided details are eligible, a verification OTP has been sent.',
    });
    vi.mocked(authApi.verifyOtp).mockResolvedValueOnce({
      message: 'OTP verified successfully.',
    });

    render(
      <MemoryRouter>
        <RegisterOtpPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Jane Citizen' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'jane@example.com' } });
    fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: 'CitizenStrong#2026' } });
    fireEvent.click(screen.getByRole('button', { name: /Send Verification OTP/i }));

    await waitFor(() => {
      expect(screen.getByText(/Verify 6-Digit OTP/i)).toBeInTheDocument();
    });

    const resendBtn = screen.getByTestId('resend-otp-btn');
    expect(resendBtn).toBeDisabled();
    expect(resendBtn).toHaveTextContent(/Resend available in/i);

    fireEvent.change(screen.getByLabelText(/Verification Code/i), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify & Activate Account/i }));

    await waitFor(() => {
      expect(authApi.verifyOtp).toHaveBeenCalledWith({
        identifier: 'jane@example.com',
        otp: '123456',
        purpose: 'SIGNUP',
      });
      expect(screen.getByText(/Account verified!/i)).toBeInTheDocument();
    });
  });
});
