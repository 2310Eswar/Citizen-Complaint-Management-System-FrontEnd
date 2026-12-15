import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { UserProfile } from '@/types';

export interface AccountMappingCardProps {
  profile: UserProfile;
  roleBadgeLabel: string;
  wardDisplay: string;
  recentlyUpdatedField?: 'EMAIL' | 'MOBILE' | null;
  onScrollToContactUpdate: (channel: 'EMAIL' | 'MOBILE') => void;
}

function maskEmail(email: string): string {
  const atIdx = email.indexOf('@');
  if (atIdx <= 0) return email;
  const local = email.slice(0, atIdx);
  const domain = email.slice(atIdx);
  return `${local[0]}***${domain}`;
}

function maskMobile(mobile: string): string {
  const trimmed = mobile.trim();
  if (trimmed.length <= 4) return '****';
  if (trimmed.startsWith('+91') && trimmed.length >= 6) {
    return `+91*****${trimmed.slice(-2)}`;
  }
  return `${trimmed.slice(0, 2)}*****${trimmed.slice(-2)}`;
}

/**
 * Read-only identity and role-mapping card.
 * Client-side mask toggle hides PII by default and crossfades cleanly on reveal.
 * Intentionally excludes raw internal User ID.
 */
export const AccountMappingCard: React.FC<AccountMappingCardProps> = ({
  profile,
  roleBadgeLabel,
  wardDisplay,
  recentlyUpdatedField,
  onScrollToContactUpdate,
}) => {
  const { t } = useTranslation();
  const [revealContact, setRevealContact] = useState(false);
  const [copiedField, setCopiedField] = useState<'email' | 'mobile' | null>(null);

  const handleCopy = async (field: 'email' | 'mobile', value: string) => {
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedField(field);
      toast.success(t('common.copied', 'Copied'));
      window.setTimeout(() => setCopiedField(null), 1500);
    } catch {
      toast.info(value);
    }
  };

  const emailDisplay = profile.email
    ? revealContact
      ? profile.email
      : maskEmail(profile.email)
    : t('profile.notSet', 'Not set');

  const mobileDisplay = profile.mobile
    ? revealContact
      ? profile.mobile
      : maskMobile(profile.mobile)
    : t('profile.notSet', 'Not set');

  return (
    <section
      aria-labelledby="account-mapping-heading"
      className="civic-card space-y-4 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <UserIcon className="h-4.5 w-4.5 text-[var(--accent)]" aria-hidden="true" />
          <h2 id="account-mapping-heading" className="text-base font-semibold text-ink">
            {t('profile.accountMappingHeading', 'Account & role mapping')}
          </h2>
        </div>

        {(profile.email || profile.mobile) && (
          <button
            type="button"
            onClick={() => setRevealContact((r) => !r)}
            aria-pressed={revealContact}
            aria-label={
              revealContact
                ? t('profile.hideContactAria', 'Hide email and mobile details')
                : t('profile.showContactAria', 'Reveal email and mobile details')
            }
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-medium text-ink transition-[transform,border-color,background-color] duration-150 hover:-translate-y-px hover:border-border-strong active:scale-[0.97] dark:border-white/[0.1]"
          >
            {revealContact ? (
              <EyeOff className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            ) : (
              <Eye className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            )}
            <span>
              {revealContact ? t('profile.hideDetails', 'Hide') : t('profile.showDetails', 'Show')}
            </span>
          </button>
        )}
      </div>

      <dl className="grid gap-3.5 text-sm sm:grid-cols-2">
        {/* Full name */}
        <div className="civic-inner-tile p-4 transition-transform duration-150 hover:-translate-y-px motion-reduce:transform-none">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
            <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('profile.fullNameLabel', 'Full name')}</span>
          </dt>
          <dd className="mt-1.5 text-[15px] font-semibold text-ink">{profile.fullName}</dd>
        </div>

        {/* Email */}
        <div
          className={`group/tile rounded-[16px] border p-4 transition-[transform,border-color,background-color] duration-700 hover:-translate-y-px motion-reduce:transform-none ${
            recentlyUpdatedField === 'EMAIL'
              ? 'border-[var(--accent)]/50 bg-[var(--accent-soft)]'
              : 'border-[var(--border)] bg-[var(--surface-2)]'
          }`}
        >
          <dt className="flex items-center justify-between gap-2 text-xs font-medium text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('profile.emailLabel', 'Email')}</span>
            </span>
            {profile.email ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-success/35 bg-success-bg px-2 py-0.5 text-[11px] font-semibold text-success">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                <span>{t('profile.verifiedBadge', 'Verified')}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onScrollToContactUpdate('EMAIL')}
                className="inline-flex items-center gap-1 rounded-full border border-amber-signal/40 bg-amber-bg px-2 py-0.5 text-[11px] font-semibold text-amber-text hover:underline"
              >
                <AlertCircle className="h-3 w-3" aria-hidden="true" />
                <span>{t('profile.unverifiedBadge', 'Unverified · Add')}</span>
              </button>
            )}
          </dt>
          <dd className="mt-1.5 flex items-center justify-between gap-2">
            <span
              key={revealContact ? 'email-open' : 'email-masked'}
              className="min-w-0 truncate text-[15px] font-medium text-ink transition-opacity duration-200"
            >
              {emailDisplay}
            </span>
            {profile.email && (
              <button
                type="button"
                onClick={() => void handleCopy('email', profile.email!)}
                aria-label={t('profile.copyEmailAria', 'Copy email address')}
                title={t('common.copy', 'Copy')}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-muted opacity-0 transition-[opacity,background-color,color] duration-150 hover:bg-surface hover:text-ink focus-visible:opacity-100 group-hover/tile:opacity-100 max-sm:opacity-100"
              >
                {copiedField === 'email' ? (
                  <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            )}
          </dd>
        </div>

        {/* Mobile */}
        <div
          className={`group/tile rounded-[16px] border p-4 transition-[transform,border-color,background-color] duration-700 hover:-translate-y-px motion-reduce:transform-none ${
            recentlyUpdatedField === 'MOBILE'
              ? 'border-[var(--accent)]/50 bg-[var(--accent-soft)]'
              : 'border-[var(--border)] bg-[var(--surface-2)]'
          }`}
        >
          <dt className="flex items-center justify-between gap-2 text-xs font-medium text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('profile.mobileLabel', 'Mobile')}</span>
            </span>
            {profile.mobile ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-success/35 bg-success-bg px-2 py-0.5 text-[11px] font-semibold text-success">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                <span>{t('profile.verifiedBadge', 'Verified')}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onScrollToContactUpdate('MOBILE')}
                className="inline-flex items-center gap-1 rounded-full border border-amber-signal/40 bg-amber-bg px-2 py-0.5 text-[11px] font-semibold text-amber-text hover:underline"
              >
                <AlertCircle className="h-3 w-3" aria-hidden="true" />
                <span>{t('profile.unverifiedBadge', 'Unverified · Add')}</span>
              </button>
            )}
          </dt>
          <dd className="mt-1.5 flex items-center justify-between gap-2">
            <span
              key={revealContact ? 'mobile-open' : 'mobile-masked'}
              className="min-w-0 truncate font-ticket text-[15px] font-medium text-ink transition-opacity duration-200"
            >
              {mobileDisplay}
            </span>
            {profile.mobile && (
              <button
                type="button"
                onClick={() => void handleCopy('mobile', profile.mobile!)}
                aria-label={t('profile.copyMobileAria', 'Copy mobile number')}
                title={t('common.copy', 'Copy')}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-muted opacity-0 transition-[opacity,background-color,color] duration-150 hover:bg-surface hover:text-ink focus-visible:opacity-100 group-hover/tile:opacity-100 max-sm:opacity-100"
              >
                {copiedField === 'mobile' ? (
                  <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            )}
          </dd>
        </div>

        {/* Officer department / ward scope mapping when applicable */}
        {profile.role === 'OFFICER' && (
          <>
            <div className="civic-inner-tile p-4 transition-transform duration-150 hover:-translate-y-px motion-reduce:transform-none">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('profile.departmentLabel', 'Assigned department')}</span>
              </dt>
              <dd className="mt-1.5 text-[15px] font-semibold text-ink">
                {profile.departmentName ?? profile.departmentId ?? '—'}
              </dd>
            </div>
            <div className="civic-inner-tile p-4 transition-transform duration-150 hover:-translate-y-px motion-reduce:transform-none">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('profile.wardLabel', 'Assigned ward scope')}</span>
              </dt>
              <dd className="mt-1.5 text-[15px] font-semibold text-ink">{wardDisplay}</dd>
            </div>
            <div className="civic-inner-tile p-4 transition-transform duration-150 hover:-translate-y-px motion-reduce:transform-none">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('profile.designationLabel', 'Designation')}</span>
              </dt>
              <dd className="mt-1.5 text-[15px] font-semibold text-ink">
                {profile.designation ?? roleBadgeLabel}
              </dd>
            </div>
            {profile.officerId && (
              <div className="civic-inner-tile p-4 transition-transform duration-150 hover:-translate-y-px motion-reduce:transform-none">
                <dt className="text-xs font-medium text-ink-muted">
                  {t('profile.officerIdLabel', 'Officer ID')}
                </dt>
                <dd className="mt-1.5 break-all font-ticket text-xs text-ink">
                  {profile.officerId}
                </dd>
              </div>
            )}
          </>
        )}
      </dl>
    </section>
  );
};
