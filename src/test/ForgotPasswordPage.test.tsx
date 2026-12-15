import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { authApi } from '@/api/authApi';

vi.mock('@/api/authApi', () => ({
  authApi: {
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
    resendOtp: vi.fn(),
  },
}));

describe('ForgotPasswordPage OTP Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses Key & Padlock OtpVerify during password reset and calls authApi.resetPassword', async () => {
    vi.mocked(authApi.forgotPassword).mockResolvedValueOnce({
      message: 'OTP sent.',
    });
    vi.mocked(authApi.resetPassword).mockResolvedValueOnce({
      message: 'Password reset successfully.',
    });

    render(
      <MemoryRouter>
        <ForgotPasswordPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Email or mobile number/i), {
      target: { value: 'citizen@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send reset OTP/i }));

    await waitFor(() => {
      expect(screen.getByText('Enter your code')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/^New password$/i), {
      target: { value: 'NewStrong#2026' },
    });
    fireEvent.change(screen.getByLabelText(/^Confirm new password$/i), {
      target: { value: 'NewStrong#2026' },
    });

    fireEvent.paste(screen.getByLabelText('Digit 1 of 6'), {
      clipboardData: { getData: () => '654321' },
    });

    const resetBtn = await screen.findByRole('button', { name: /Reset password/i });
    await waitFor(() => expect(resetBtn).toBeEnabled());
    fireEvent.click(resetBtn);

    await waitFor(() => {
      expect(authApi.resetPassword).toHaveBeenCalledWith({
        identifier: 'citizen@example.com',
        otp: '654321',
        newPassword: 'NewStrong#2026',
      });
      expect(screen.getByText("You're in")).toBeInTheDocument();
    });
  });
});
