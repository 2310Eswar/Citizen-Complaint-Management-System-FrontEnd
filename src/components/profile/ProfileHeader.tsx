import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { UserProfile } from '@/types';

export interface ProfileHeaderProps {
  profile: UserProfile;
  roleBadgeLabel: string;
}

function getInitials(name?: string | null): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function formatMemberSince(iso?: string, lang = 'en'): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(lang.startsWith('ta') ? 'ta-IN' : 'en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({ profile, roleBadgeLabel }) => {
  const { t, i18n } = useTranslation();
  const initials = getInitials(profile.fullName);
  const memberSince = formatMemberSince(profile.createdAt, i18n.language);

  return (
    <header className="civic-hero relative overflow-hidden p-5 sm:p-7">
      {/* Soft inline white arc swoosh */}
      <svg
        aria-hidden="true"
        viewBox="0 0 800 320"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-50 dark:opacity-10"
      >
        <path
          d="M-40 240 C 160 120, 380 300, 620 140 C 720 75, 790 110, 840 60"
          fill="none"
          stroke="#ffffff"
          strokeWidth="42"
          strokeLinecap="round"
        />
      </svg>

      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          {/* Avatar circle in signature accent gradient */}
          <div
            aria-hidden="true"
            className="civic-tile-accent flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-extrabold tracking-tight"
          >
            {initials}
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                {t('profile.title', 'My profile')}
              </h1>
              {memberSince && (
                <span className="text-xs font-medium text-ink-muted">
                  {t('profile.memberSince', 'Member since {{date}}', { date: memberSince })}
                </span>
              )}
            </div>
            <p className="max-w-[65ch] text-sm leading-relaxed text-ink-muted">
              {t(
                'profile.subtitle',
                'Manage your personal details, department/ward mapping, and contact verification.'
              )}
            </p>
          </div>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-solid)] sm:self-center">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{roleBadgeLabel}</span>
        </span>
      </div>
    </header>
  );
};
