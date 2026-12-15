import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { m, useReducedMotion } from 'motion/react';
import { ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { authApi } from '@/api/authApi';
import { useAuth } from '@/context/AuthContext';
import { parseApiError } from '@/utils/apiError';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { ProfileHeader } from '@/components/profile/ProfileHeader';
import { AccountMappingCard } from '@/components/profile/AccountMappingCard';
import { PreferencesCard } from '@/components/profile/PreferencesCard';
import { ContactUpdateCard, type ContactStep } from '@/components/profile/ContactUpdateCard';
import { ADMIN_SECTION_ENTER } from '@/tokens/motion';

function normalizeContactForApi(channel: 'EMAIL' | 'MOBILE', raw: string): string {
  const trimmed = raw.trim();
  if (channel === 'EMAIL') return trimmed;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return trimmed;
}

export const ProfilePage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const reduce = Boolean(useReducedMotion());
  const { user, refreshProfile } = useAuth();
  const queryClient = useQueryClient();

  const {
    data: profile,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['user-profile', user?.id ?? null],
    enabled: Boolean(user?.id),
    queryFn: () => authApi.getMe(),
  });

  const activeProfile = profile ?? user;

  const initialFullName = activeProfile?.fullName ?? '';
  const initialLanguage: 'en' | 'ta' = activeProfile?.preferredLanguage === 'ta' ? 'ta' : 'en';
  const initialEmailUpdates = activeProfile?.notificationPreferences?.emailUpdates !== false;
  const initialSlaAlerts = activeProfile?.notificationPreferences?.slaAlerts !== false;

  const [fullName, setFullName] = useState(initialFullName);
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'ta'>(initialLanguage);
  const [emailUpdates, setEmailUpdates] = useState<boolean>(initialEmailUpdates);
  const [slaAlerts, setSlaAlerts] = useState<boolean>(initialSlaAlerts);
  const [savedCheck, setSavedCheck] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [contactChannel, setContactChannel] = useState<'EMAIL' | 'MOBILE'>('EMAIL');
  const [newContact, setNewContact] = useState('');
  const [contactStep, setContactStep] = useState<ContactStep>('ENTER');
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpShakeKey, setOtpShakeKey] = useState(0);
  const [recentlyUpdatedField, setRecentlyUpdatedField] = useState<'EMAIL' | 'MOBILE' | null>(null);

  // Sync controlled preferences when server profile loads or updates
  useEffect(() => {
    if (!activeProfile) return;
    setFullName(activeProfile.fullName ?? '');
    setPreferredLanguage(activeProfile.preferredLanguage === 'ta' ? 'ta' : 'en');
    setEmailUpdates(activeProfile.notificationPreferences?.emailUpdates !== false);
    setSlaAlerts(activeProfile.notificationPreferences?.slaAlerts !== false);
  }, [
    activeProfile?.id,
    activeProfile?.fullName,
    activeProfile?.preferredLanguage,
    activeProfile?.notificationPreferences?.emailUpdates,
    activeProfile?.notificationPreferences?.slaAlerts,
  ]);

  // Keep SegmentedControl aligned if the user toggles language from the top navbar
  useEffect(() => {
    const activeLang: 'en' | 'ta' = i18n.language?.startsWith('ta') ? 'ta' : 'en';
    setPreferredLanguage(activeLang);
  }, [i18n.language]);

  const updateProfileMutation = useMutation({
    mutationFn: () =>
      authApi.updateProfile({
        fullName: fullName.trim(),
        preferredLanguage,
        notificationPreferences: {
          emailUpdates,
          slaAlerts,
        },
      }),
    onMutate: () => {
      setSaveError(null);
    },
    onSuccess: async (updated) => {
      if (updated.preferredLanguage === 'ta' || updated.preferredLanguage === 'en') {
        void i18n.changeLanguage(updated.preferredLanguage);
      }
      await refreshProfile();
      void queryClient.invalidateQueries({ queryKey: ['user-profile', user?.id ?? null] });
      setSavedCheck(true);
      window.setTimeout(() => setSavedCheck(false), 2000);
      toast.success(t('profile.saved', 'Preferences saved'));
    },
    onError: (err) => {
      const msg = parseApiError(err, t('errors.generic')).message;
      setSaveError(msg);
      toast.error(msg);
    },
  });

  const requestContactOtpMutation = useMutation({
    mutationFn: () =>
      authApi.requestContactChange({
        channel: contactChannel,
        newContact: normalizeContactForApi(contactChannel, newContact),
      }),
    onMutate: () => {
      setOtpError(null);
    },
    onSuccess: (res) => {
      setOtpCode('');
      setContactStep('VERIFY');
      toast.success(
        res.message ||
          t('profile.otpSent', 'If eligible, a verification OTP has been dispatched.')
      );
    },
    onError: (err) => {
      const msg = parseApiError(err, t('errors.generic')).message;
      setOtpError(msg);
      toast.error(msg);
    },
  });

  const verifyContactOtpMutation = useMutation({
    mutationFn: (codeOverride?: string) =>
      authApi.verifyContactChange({
        channel: contactChannel,
        newContact: normalizeContactForApi(contactChannel, newContact),
        otp: (codeOverride ?? otpCode).trim(),
      }),
    onMutate: () => {
      setOtpError(null);
    },
    onSuccess: async () => {
      const updatedChannel = contactChannel;
      setOtpCode('');
      await refreshProfile();
      void refetch();
      setRecentlyUpdatedField(updatedChannel);
      window.setTimeout(() => setRecentlyUpdatedField(null), 2600);
      window.setTimeout(() => setContactStep('DONE'), 950);
      toast.success(t('profile.contactUpdated', 'Contact details updated'));
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      const msg =
        parsed.status === 400 || parsed.status === 401 || parsed.status === 422
          ? t('profile.invalidOtp', 'That code is incorrect. Try again.')
          : parsed.message;
      setOtpError(msg);
      setOtpCode('');
      setOtpShakeKey((k) => k + 1);
      toast.error(msg);
    },
  });

  if (isLoading && !activeProfile) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 py-6" aria-busy="true">
        <div className="civic-card flex items-center gap-4 p-6">
          <Skeleton className="h-14 w-14 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
        </div>
        <div className="civic-card space-y-4 p-6">
          <Skeleton className="h-5 w-48" />
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Skeleton className="h-20 w-full rounded-[16px]" />
            <Skeleton className="h-20 w-full rounded-[16px]" />
            <Skeleton className="h-20 w-full rounded-[16px]" />
          </div>
        </div>
        <Skeleton className="h-64 w-full rounded-[24px]" />
        <Skeleton className="h-48 w-full rounded-[24px]" />
      </div>
    );
  }

  if (isError && !activeProfile) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <div className="civic-card space-y-4 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-crimson-bg text-crimson">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-crimson">
            {t('errors.generic', 'Unable to load your profile right now.')}
          </p>
          <Button type="button" variant="primary" onClick={() => void refetch()}>
            {t('common.retry', 'Retry')}
          </Button>
        </div>
      </div>
    );
  }

  if (!activeProfile) {
    return null;
  }

  const roleBadgeLabel =
    activeProfile.role === 'ADMIN'
      ? t('nav.superAdmin', 'Super admin')
      : activeProfile.role === 'CITIZEN'
        ? t('officer.citizenLabel', 'Citizen')
        : `${t(`sla.levels.L${activeProfile.level ?? 0}`, `Level ${activeProfile.level ?? 0}`)} · L${activeProfile.level ?? 0}`;

  const wardDisplay = activeProfile.wardName
    ? activeProfile.wardNumber != null
      ? `Ward ${activeProfile.wardNumber} — ${activeProfile.wardName}`
      : activeProfile.wardName
    : t('profile.deptWideScope', 'Department-wide / City-wide');

  const handleLanguageSwitch = (nextLang: 'en' | 'ta') => {
    setPreferredLanguage(nextLang);
    void i18n.changeLanguage(nextLang);
  };

  const handleDiscardPreferences = () => {
    setFullName(initialFullName);
    setPreferredLanguage(initialLanguage);
    setEmailUpdates(initialEmailUpdates);
    setSlaAlerts(initialSlaAlerts);
    setSaveError(null);
    void i18n.changeLanguage(initialLanguage);
  };

  const handleScrollToContactUpdate = (channel: 'EMAIL' | 'MOBILE') => {
    setContactChannel(channel);
    setContactStep('ENTER');
    const el = document.getElementById('contact-update-section');
    if (el) {
      el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-20 pt-6" data-testid="profile-page">
      <m.div {...ADMIN_SECTION_ENTER(0, reduce)}>
        <ProfileHeader profile={activeProfile} roleBadgeLabel={roleBadgeLabel} />
      </m.div>

      <m.div {...ADMIN_SECTION_ENTER(1, reduce)}>
        <AccountMappingCard
          profile={activeProfile}
          roleBadgeLabel={roleBadgeLabel}
          wardDisplay={wardDisplay}
          recentlyUpdatedField={recentlyUpdatedField}
          onScrollToContactUpdate={handleScrollToContactUpdate}
        />
      </m.div>

      <m.div {...ADMIN_SECTION_ENTER(2, reduce)}>
        <PreferencesCard
          initialFullName={initialFullName}
          initialLanguage={initialLanguage}
          initialEmailUpdates={initialEmailUpdates}
          initialSlaAlerts={initialSlaAlerts}
          fullName={fullName}
          preferredLanguage={preferredLanguage}
          emailUpdates={emailUpdates}
          slaAlerts={slaAlerts}
          onFullNameChange={setFullName}
          onLanguageChange={handleLanguageSwitch}
          onEmailUpdatesChange={setEmailUpdates}
          onSlaAlertsChange={setSlaAlerts}
          onDiscard={handleDiscardPreferences}
          onSave={() => updateProfileMutation.mutate()}
          saving={updateProfileMutation.isPending}
          savedCheck={savedCheck}
          saveError={saveError}
        />
      </m.div>

      <m.div {...ADMIN_SECTION_ENTER(3, reduce)}>
        <ContactUpdateCard
          id="contact-update-section"
          currentEmail={activeProfile.email}
          currentMobile={activeProfile.mobile}
          channel={contactChannel}
          newContact={newContact}
          otpCode={otpCode}
          step={contactStep}
          onChannelChange={(next) => {
            setContactChannel(next);
            setNewContact('');
            setOtpError(null);
          }}
          onNewContactChange={(val) => {
            setNewContact(val);
            setOtpError(null);
          }}
          onOtpChange={(otp) => {
            setOtpCode(otp);
            if (otpError) setOtpError(null);
          }}
          onRequestOtp={() => requestContactOtpMutation.mutate()}
          onVerifyOtp={(code) => verifyContactOtpMutation.mutate(code)}
          onVerifyOtpAsync={async (code) => {
            try {
              await verifyContactOtpMutation.mutateAsync(code);
              return true;
            } catch {
              return false;
            }
          }}
          onVerifySuccessContinue={() => setContactStep('DONE')}
          onChangeDestination={() => {
            setContactStep('ENTER');
            setOtpCode('');
            setOtpError(null);
          }}
          onResetDone={() => {
            setContactStep('ENTER');
            setNewContact('');
            setOtpCode('');
            setOtpError(null);
          }}
          sendingOtp={requestContactOtpMutation.isPending}
          verifyingOtp={verifyContactOtpMutation.isPending}
          otpError={otpError}
          otpShakeKey={otpShakeKey}
        />
      </m.div>
    </div>
  );
};

export default ProfilePage;
