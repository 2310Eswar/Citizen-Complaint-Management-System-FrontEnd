import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { OtpVerify, type OtpVerifyState } from '@/components/auth/OtpVerify';
import { getNotchDepth } from '@/components/auth/otpVerifyMachine';

describe('OtpVerify Key & Padlock Verification Screen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders initial idle state with 6 numeric inputs, disabled Verify, and resend countdown', () => {
    render(
      <OtpVerify
        length={6}
        phone="+91 98•• ••• 821"
        onVerify={vi.fn()}
        onResend={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    const root = screen.getByTestId('otp-verify-screen');
    expect(root).toHaveAttribute('data-state', 'idle');
    expect(screen.getByText('Two-step sign-in')).toBeInTheDocument();
    expect(screen.getByText('Enter your code')).toBeInTheDocument();
    expect(screen.getByText('We sent 6 digits to +91 98•• ••• 821')).toBeInTheDocument();
    expect(screen.getByText('Every digit cuts your key')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Verify/i })).toBeDisabled();
    expect(screen.getByText(/Resend code in 30s/i)).toBeInTheDocument();

    const firstBox = screen.getByLabelText('Digit 1 of 6');
    expect(firstBox).toHaveAttribute('autocomplete', 'one-time-code');
    expect(firstBox).toHaveAttribute('inputmode', 'numeric');
  });

  it('scales key notch depth monotonically from digit 0 to 9 and handles typing + backspace', () => {
    expect(getNotchDepth('0')).toBeLessThan(getNotchDepth('5'));
    expect(getNotchDepth('5')).toBeLessThan(getNotchDepth('9'));

    const states: OtpVerifyState[] = [];
    render(
      <OtpVerify
        length={6}
        phone="+91 98•• ••• 821"
        onStateChange={(s) => states.push(s)}
        onVerify={vi.fn()}
        onResend={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    const box1 = screen.getByLabelText('Digit 1 of 6');
    const box2 = screen.getByLabelText('Digit 2 of 6');

    fireEvent.change(box1, { target: { value: '4' } });
    expect(box1).toHaveValue('4');
    expect(screen.getByTestId('otp-verify-screen')).toHaveAttribute('data-state', 'typing');

    fireEvent.keyDown(box2, { key: 'Backspace' });
    expect(box1).toHaveValue('');
    expect(screen.getByTestId('otp-verify-screen')).toHaveAttribute('data-state', 'idle');
    expect(states).toContain('typing');
  });

  it('supports staggered SMS autofill/paste, transitions through verifying to success, and fires onSuccess on Continue', async () => {
    vi.useFakeTimers();
    const onVerify = vi.fn(async () => ({ ok: true }));
    const onSuccess = vi.fn();

    render(
      <OtpVerify
        length={6}
        phone="+91 98•• ••• 821"
        onVerify={onVerify}
        onResend={vi.fn()}
        onSuccess={onSuccess}
      />
    );

    const box1 = screen.getByLabelText('Digit 1 of 6');
    fireEvent.paste(box1, {
      clipboardData: { getData: () => '123456' },
    });

    // Advance through 60ms * 5 stagger + 90ms submit + verify resolution
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(onVerify).toHaveBeenCalledWith('123456');
    expect(screen.getByTestId('otp-verify-screen')).toHaveAttribute('data-state', 'success');
    expect(screen.getByText("You're in")).toBeInTheDocument();
    expect(screen.getByText('This device is now trusted.')).toBeInTheDocument();
    expect(screen.getByText('Perfect fit · signed in securely')).toBeInTheDocument();

    const continueBtn = screen.getByRole('button', { name: /Continue/i });
    fireEvent.click(continueBtn);
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it('shows error state, vibrates, dissolves lock after ~1s, and clears error heading when user types again', async () => {
    vi.useFakeTimers();
    const vibrateMock = vi.fn();
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: vibrateMock,
    });

    const onVerify = vi.fn(async () => ({ ok: false, attemptsLeft: 2 }));

    render(
      <OtpVerify
        length={6}
        phone="+91 98•• ••• 821"
        onVerify={onVerify}
        onResend={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    const box1 = screen.getByLabelText('Digit 1 of 6');
    fireEvent.change(box1, { target: { value: '987654' } });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(onVerify).toHaveBeenCalledWith('987654');
    expect(vibrateMock).toHaveBeenCalled();
    expect(screen.getByTestId('otp-verify-screen')).toHaveAttribute('data-state', 'error');
    expect(screen.getByText("That key didn't fit")).toBeInTheDocument();
    expect(screen.getByText('Check the code and cut a new key.')).toBeInTheDocument();
    expect(screen.getByText('Wrong code · 2 attempts left')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Didn't fit/i })).toBeInTheDocument();

    // After ~1s lock dissolves and digits reset, focus returns to box 1
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1450);
    });

    const resetBox1 = screen.getByLabelText('Digit 1 of 6');
    expect(resetBox1).toHaveValue('');
    expect(document.activeElement).toBe(resetBox1);

    // Typing again restores "Enter your code"
    fireEvent.change(resetBox1, { target: { value: '1' } });
    expect(screen.getByText('Enter your code')).toBeInTheDocument();
  });

  it('enables Resend code after cooldown and supports custom brandName, logo, and asset slots', async () => {
    vi.useFakeTimers();
    const onResend = vi.fn();

    render(
      <OtpVerify
        length={6}
        phone="+91 98•• ••• 821"
        brandName="AcmeLock"
        logo={<span data-testid="custom-logo">AL</span>}
        resendCooldownSeconds={2}
        renderKey={() => <svg data-testid="custom-key-svg" />}
        onVerify={vi.fn()}
        onResend={onResend}
        onSuccess={vi.fn()}
      />
    );

    expect(screen.getByTestId('custom-logo')).toBeInTheDocument();
    expect(screen.getByTestId('custom-key-svg')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2100);
    });

    const resendBtn = screen.getByRole('button', { name: /Resend code/i });
    await act(async () => {
      fireEvent.click(resendBtn);
    });
    expect(onResend).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Resend code in 2s/i)).toBeInTheDocument();
  });
});
