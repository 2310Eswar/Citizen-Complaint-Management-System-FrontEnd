import React, { useEffect, useState } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { CheckCircle2, MailCheck, Phone, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { OtpInput } from '@/components/ui/OtpInput';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { MOTION_EASE_OUT } from '@/tokens/motion';

export type ContactStep = 'ENTER' | 'VERIFY' | 'DONE';

export interface ContactUpdateCardProps {
  id?: string;
  currentEmail?: string | null;
  currentMobile?: string | null;
  channel: 'EMAIL' | 'MOBILE';
  newContact: string;
  otpCode: string;
  step: ContactStep;
  onChannelChange: (channel: 'EMAIL' | 'MOBILE') => void;
  onNewContactChange: (value: string) => void;
  onOtpChange: (otp: string) => void;
  onRequestOtp: () => void;
  onVerifyOtp: (codeOverride?: string) => void;
  onChangeDestination: () => void;
  onResetDone: () => void;
  sendingOtp: boolean;
  verifyingOtp: boolean;
  otpError?: string | null;
  otpShakeKey?: number;
}

function maskDestination(channel: 'EMAIL' | 'MOBILE', val?: string | null): string {
  if (!val) return '';
  if (channel === 'EMAIL') {
    const idx = val.indexOf('@');
    if (idx <= 0) return val;
    return `${val[0]}***${val.slice(idx)}`;
  }
  const digits = val.replace(/\D/g, '');
  if (digits.length >= 4) {
    return `+91*****${digits.slice(-2)}`;
  }
  return val;
}

function validateContactFormat(channel: 'EMAIL' | 'MOBILE', raw: string): boolean {
  const cleaned = raw.trim();
  if (!cleaned) return false;
  if (channel === 'EMAIL') {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned);
  }
  const digits = cleaned.replace(/\D/g, '');
  // Accept either 10-digit Indian mobile or +91XXXXXXXXXX (normalized to 10-12 digits)
  return digits.length === 10 || (digits.length === 12 && digits.startsWith('91'));
}

/**
 * Guided 3-step verified contact update flow (ENTER -> VERIFY -> DONE)
 * with directional 16px step transitions, format validation helper,
 * 6-box auto-submitting OTP entry, 30s resend cooldown, and stroke-draw success check.
 */
export const ContactUpdateCard: React.FC<ContactUpdateCardProps> = ({
  id = 'contact-update-section',
  currentEmail,
  currentMobile,
  channel,
  newContact,
  otpCode,
  step,
  onChannelChange,
  onNewContactChange,
  onOtpChange,
  onRequestOtp,
  onVerifyOtp,
  onChangeDestination,
  onResetDone,
  sendingOtp,
  verifyingOtp,
  otpError,
  otpShakeKey = 0,
}) => {
  const { t } = useTranslation();
  const reduce = Boolean(useReducedMotion());
  const [contactTouched, setContactTouched] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [slideDir, setSlideDir] = useState<1 | -1>(1);

  const isContactValid = validateContactFormat(channel, newContact);
  const showFormatError = contactTouched && newContact.trim().length > 0 && !isContactValid;

  const currentValue = channel === 'EMAIL' ? currentEmail : currentMobile;
  const currentMasked = currentValue ? maskDestination(channel, currentValue) : null;

  // Start 30-second cooldown whenever entering VERIFY
  useEffect(() => {
    if (step !== 'VERIFY') {
      setResendSeconds(0);
      return undefined;
    }
    setResendSeconds(30);
    const interval = window.setInterval(() => {
      setResendSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [step]);

  // Automatically reset DONE screen back to Step 1 after brief confirmation window
  useEffect(() => {
    if (step !== 'DONE') return undefined;
    const timer = window.setTimeout(() => {
      setSlideDir(-1);
      onResetDone();
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [step, onResetDone]);

  const handleSubmitStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    setContactTouched(true);
    if (!isContactValid) return;
    setSlideDir(1);
    onRequestOtp();
  };

  const handleResend = () => {
    if (resendSeconds > 0 || sendingOtp) return;
    setResendSeconds(30);
    onRequestOtp();
  };

  const helperReason =
    channel === 'EMAIL'
      ? t('profile.enterValidEmailHint', 'Enter a valid email address to continue.')
      : t('profile.enterValidMobileHint', 'Enter a valid 10-digit mobile number to continue.');

  return (
    <section
      id={id}
      aria-labelledby="contact-update-heading"
      className="civic-card scroll-mt-[calc(var(--navbar-height,68px)+60px)] space-y-4 overflow-hidden p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MailCheck className="h-4.5 w-4.5 text-[var(--accent)]" aria-hidden="true" />
          <h2 id="contact-update-heading" className="text-base font-semibold text-ink">
            {t('profile.contactChangeHeading', 'Update verified email or mobile')}
          </h2>
        </div>

        {currentMasked && (
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-muted px-3 py-1 text-xs dark:border-white/[0.08]">
            <span className="text-ink-muted">
              {t('profile.currentContactPrefix', 'Current')}:{' '}
              <span className="font-ticket font-semibold text-ink">{currentMasked}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-success-bg px-2 py-0.5 text-[11px] font-semibold text-success">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              <span>{t('profile.verifiedBadge', 'Verified')}</span>
            </span>
          </div>
        )}
      </div>

      {/* Directional 16px cross-fade across ENTER -> VERIFY -> DONE steps */}
      <AnimatePresence mode="wait" initial={false}>
        {step === 'ENTER' && (
          <m.form
            key="step-enter"
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 16 * slideDir }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: -16 * slideDir }}
            transition={{ duration: 0.28, ease: MOTION_EASE_OUT }}
            onSubmit={handleSubmitStep1}
            className="space-y-4"
            noValidate
          >
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contact-channel-group"
                  className="mb-1.5 block text-xs font-semibold tracking-wide text-ink-muted"
                >
                  {t('profile.contactChannelLabel', 'Channel')}
                </label>
                <SegmentedControl<'EMAIL' | 'MOBILE'>
                  id="contact-channel-group"
                  ariaLabel={t('profile.contactChannelLabel', 'Channel')}
                  value={channel}
                  options={[
                    { value: 'EMAIL', label: t('profile.emailLabel', 'Email') },
                    { value: 'MOBILE', label: t('profile.mobileLabel', 'Mobile') },
                  ]}
                  onChange={(next) => {
                    setContactTouched(false);
                    onChannelChange(next);
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-contact-input"
                  className="block text-xs font-semibold tracking-wide text-ink-muted"
                >
                  {channel === 'EMAIL'
                    ? t('profile.newEmailLabel', 'New email address')
                    : t('profile.newMobileLabel', 'New mobile number')}
                </label>
                <div className="relative flex items-center">
                  {channel === 'MOBILE' && (
                    <span className="pointer-events-none absolute left-3 inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted px-2.5 py-1 font-ticket text-xs font-semibold text-ink dark:border-white/[0.1]">
                      <Phone className="h-3 w-3 text-ink-muted" aria-hidden="true" />
                      +91
                    </span>
                  )}
                  <input
                    id="new-contact-input"
                    type={channel === 'EMAIL' ? 'email' : 'tel'}
                    inputMode={channel === 'EMAIL' ? 'email' : 'numeric'}
                    required
                    aria-invalid={showFormatError ? true : undefined}
                    aria-describedby={showFormatError ? 'new-contact-error' : undefined}
                    placeholder={channel === 'EMAIL' ? 'name@example.com' : '9876543210'}
                    value={newContact}
                    onBlur={() => setContactTouched(true)}
                    onChange={(e) => onNewContactChange(e.target.value)}
                    className={`min-h-[48px] w-full rounded-full border bg-[var(--surface-2)] py-2 pr-4 text-[15px] text-ink placeholder:text-ink-muted/65 transition-[border-color,background-color,box-shadow] duration-150 ${
                      channel === 'MOBILE' ? 'pl-[84px]' : 'pl-4'
                    } ${
                      showFormatError
                        ? 'border-crimson focus-visible:border-crimson focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson/25'
                        : 'border-[var(--border)] hover:border-border-strong focus-visible:border-[var(--accent)] focus-visible:bg-[var(--shell)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--accent-soft)]'
                    }`}
                  />
                </div>
                {showFormatError && (
                  <p id="new-contact-error" role="alert" className="text-xs font-medium text-crimson">
                    {helperReason}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Button
                type="submit"
                variant="primary"
                disabled={!isContactValid}
                loading={sendingOtp}
                className="civic-btn-shine"
              >
                {t('profile.sendOtpBtn', 'Send verification OTP')}
              </Button>
              {!isContactValid && (
                <p className="text-xs text-ink-muted">{helperReason}</p>
              )}
            </div>
          </m.form>
        )}

        {step === 'VERIFY' && (
          <m.div
            key="step-verify"
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 16 * slideDir }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: -16 * slideDir }}
            transition={{ duration: 0.28, ease: MOTION_EASE_OUT }}
            className="space-y-4"
          >
            <div className="rounded-[16px] border border-border bg-surface-muted/70 p-4 dark:border-white/[0.08]">
              <p className="text-sm text-ink">
                {t('profile.otpSentToMasked', 'Enter the 6-digit verification code sent to')}{' '}
                <strong className="font-ticket font-semibold text-ink">
                  {maskDestination(channel, newContact)}
                </strong>
              </p>

              <div className="mt-4">
                <OtpInput
                  value={otpCode}
                  onChange={onOtpChange}
                  onComplete={(completed) => onVerifyOtp(completed)}
                  disabled={verifyingOtp}
                  error={Boolean(otpError)}
                  shakeKey={otpShakeKey}
                  ariaLabelPrefix={t('profile.otpDigitPrefix', 'Digit')}
                />
              </div>

              <div aria-live="polite" className="mt-2.5 min-h-[18px]">
                {otpError && (
                  <p role="alert" className="text-xs font-medium text-crimson">
                    {otpError}
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="primary"
                  disabled={otpCode.trim().length !== 6}
                  loading={verifyingOtp}
                  onClick={() => onVerifyOtp()}
                >
                  {t('profile.verifyOtpBtn', 'Verify & update')}
                </Button>

                <button
                  type="button"
                  disabled={resendSeconds > 0 || sendingOtp}
                  onClick={handleResend}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[var(--accent-solid)] transition-colors hover:bg-[var(--surface-2)] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {resendSeconds > 0
                      ? t('profile.resendInSeconds', 'Resend code in {{s}}s', { s: resendSeconds })
                      : t('profile.resendOtp', 'Resend code')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSlideDir(-1);
                    onChangeDestination();
                  }}
                  className="inline-flex min-h-[38px] items-center rounded-full px-3 text-xs font-medium text-ink-muted hover:text-ink hover:underline"
                >
                  {channel === 'EMAIL'
                    ? t('profile.changeEmailLink', 'Change email address')
                    : t('profile.changeMobileLink', 'Change mobile number')}
                </button>
              </div>
            </div>
          </m.div>
        )}

        {step === 'DONE' && (
          <m.div
            key="step-done"
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: MOTION_EASE_OUT }}
            aria-live="polite"
            className="flex flex-col items-center justify-center gap-3 rounded-[16px] border border-success/35 bg-success-bg/60 px-5 py-7 text-center"
          >
            <svg
              width="48"
              height="48"
              viewBox="0 0 48 48"
              fill="none"
              aria-hidden="true"
              className="text-success"
            >
              <circle
                cx="24"
                cy="24"
                r="20"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeOpacity="0.3"
              />
              <m.path
                d="M15.5 24.5L21.5 30.5L33 18.5"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={reduce ? { pathLength: 1 } : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.45, ease: MOTION_EASE_OUT }}
              />
            </svg>
            <div className="space-y-1">
              <p className="text-base font-semibold text-ink">
                {channel === 'EMAIL'
                  ? t('profile.emailUpdatedTitle', 'Email updated')
                  : t('profile.mobileUpdatedTitle', 'Mobile updated')}
              </p>
              <p className="font-ticket text-xs text-ink-muted">
                {maskDestination(channel, newContact)}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setSlideDir(-1);
                onResetDone();
              }}
            >
              {t('common.done', 'Done')}
            </Button>
          </m.div>
        )}
      </AnimatePresence>
    </section>
  );
};
