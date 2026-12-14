import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { Bell, Check, KeyRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { MOTION_EASE_OUT } from '@/tokens/motion';

export interface PreferencesCardProps {
  initialFullName: string;
  initialLanguage: 'en' | 'ta';
  initialEmailUpdates: boolean;
  initialSlaAlerts: boolean;
  fullName: string;
  preferredLanguage: 'en' | 'ta';
  emailUpdates: boolean;
  slaAlerts: boolean;
  onFullNameChange: (val: string) => void;
  onLanguageChange: (val: 'en' | 'ta') => void;
  onEmailUpdatesChange: (val: boolean) => void;
  onSlaAlertsChange: (val: boolean) => void;
  onDiscard: () => void;
  onSave: () => void;
  saving: boolean;
  savedCheck: boolean;
  saveError?: string | null;
}

/**
 * Editable personal preferences section with unified 48px 2-col alignment,
 * instant language switching, accessible ToggleSwitch switches, dirty-state tracking,
 * a bottom floating save bar, and gentle browser unload protection.
 */
export const PreferencesCard: React.FC<PreferencesCardProps> = ({
  initialFullName,
  initialLanguage,
  initialEmailUpdates,
  initialSlaAlerts,
  fullName,
  preferredLanguage,
  emailUpdates,
  slaAlerts,
  onFullNameChange,
  onLanguageChange,
  onEmailUpdatesChange,
  onSlaAlertsChange,
  onDiscard,
  onSave,
  saving,
  savedCheck,
  saveError,
}) => {
  const { t } = useTranslation();
  const reduce = Boolean(useReducedMotion());
  const [nameTouched, setNameTouched] = useState(false);

  const trimmedName = fullName.trim();
  const nameTooShort = trimmedName.length < 2;
  const showNameError = nameTouched && nameTooShort;

  // Dirty state compares current controlled inputs against persisted profile baseline
  const isDirty =
    fullName !== initialFullName ||
    preferredLanguage !== initialLanguage ||
    emailUpdates !== initialEmailUpdates ||
    slaAlerts !== initialSlaAlerts;

  // Gentle browser warning when leaving the tab with unsaved profile edits
  useEffect(() => {
    if (!isDirty) return undefined;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNameTouched(true);
    if (!nameTooShort && isDirty) {
      onSave();
    }
  };

  return (
    <>
      <section aria-labelledby="preferences-heading" className="civic-card space-y-5 p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Bell className="h-4.5 w-4.5 text-[var(--accent)]" aria-hidden="true" />
          <h2 id="preferences-heading" className="text-base font-semibold text-ink">
            {t('profile.preferencesHeading', 'Personal preferences')}
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {/* Aligned 2-column grid with matching 48px control heights */}
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <div>
              <Input
                id="profile-fullname"
                type="text"
                minLength={2}
                maxLength={150}
                required
                label={t('profile.fullNameLabel', 'Full name')}
                value={fullName}
                onBlur={() => setNameTouched(true)}
                onChange={(e) => onFullNameChange(e.target.value)}
                error={
                  showNameError
                    ? t('profile.fullNameMinError', 'Full name must be at least 2 characters.')
                    : undefined
                }
              />
              <div className="mt-1 flex justify-end px-2">
                <span className="font-ticket text-[11px] text-ink-muted">
                  {fullName.length}/150
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-language-group"
                className="mb-1.5 block text-xs font-semibold tracking-wide text-ink-muted"
              >
                {t('app.language', 'Language')}
              </label>
              <SegmentedControl<'en' | 'ta'>
                id="profile-language-group"
                ariaLabel={t('app.language', 'Language')}
                value={preferredLanguage}
                options={[
                  { value: 'en', label: 'English' },
                  { value: 'ta', label: 'தமிழ்' },
                ]}
                onChange={onLanguageChange}
              />
            </div>
          </div>

          <fieldset className="space-y-2.5">
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              {t('profile.notificationsLegend', 'Notification alerts')}
            </legend>
            <ToggleSwitch
              id="pref-email-updates"
              checked={emailUpdates}
              onCheckedChange={onEmailUpdatesChange}
              label={t('profile.emailUpdatesPref', 'Email status updates')}
              description={t(
                'profile.emailUpdatesHint',
                'Get an email when your complaint status changes.'
              )}
            />
            <ToggleSwitch
              id="pref-sla-alerts"
              checked={slaAlerts}
              onCheckedChange={onSlaAlertsChange}
              label={t('profile.slaAlertsPref', 'SLA & escalation alerts')}
              description={t(
                'profile.slaAlertsHint',
                'Get notified when a complaint nears its deadline or escalates.'
              )}
            />
          </fieldset>

          {saveError && (
            <p
              role="alert"
              className="rounded-2xl border border-crimson/35 bg-crimson-bg px-3.5 py-2.5 text-xs font-medium text-crimson"
            >
              {saveError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              type="submit"
              variant="primary"
              disabled={!isDirty || nameTooShort}
              loading={saving}
              title={!isDirty ? t('profile.noChangesHint', 'No changes to save') : undefined}
              leftIcon={savedCheck ? <Check className="h-4 w-4" aria-hidden="true" /> : undefined}
              className="civic-btn-shine"
            >
              {t('common.save', 'Save changes')}
            </Button>

            <Link
              to="/change-password"
              className="group/key inline-flex min-h-[48px] items-center gap-2 rounded-full border border-border-strong/75 bg-surface px-5 text-[15px] font-medium text-ink shadow-card transition-[transform,border-color,background-color] duration-150 hover:-translate-y-px hover:border-border-strong hover:bg-surface-muted active:scale-[0.97] motion-reduce:transform-none"
            >
              <KeyRound
                className="h-4 w-4 text-ink-muted transition-transform duration-150 group-hover/key:-rotate-12 motion-reduce:transform-none"
                aria-hidden="true"
              />
              <span>{t('nav.changePassword', 'Change password')}</span>
            </Link>
          </div>
        </form>
      </section>

      {/* Bottom floating unsaved-changes save bar */}
      <AnimatePresence>
        {isDirty && (
          <m.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
            transition={{ duration: 0.22, ease: MOTION_EASE_OUT }}
            role="region"
            aria-label={t('profile.unsavedChangesTitle', 'Unsaved changes')}
            className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-5"
          >
            <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--shell)]/95 px-4 py-3 shadow-floating backdrop-blur-lg sm:rounded-full sm:px-5">
              <span className="text-sm font-medium text-ink">
                {t('profile.unsavedChangesLabel', 'You have unsaved changes')}
              </span>
              <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
                <Button type="button" size="sm" variant="ghost" onClick={onDiscard}>
                  {t('common.discard', 'Discard')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  disabled={nameTooShort}
                  loading={saving}
                  onClick={() => {
                    setNameTouched(true);
                    if (!nameTooShort) onSave();
                  }}
                >
                  {t('common.save', 'Save changes')}
                </Button>
              </div>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </>
  );
};
