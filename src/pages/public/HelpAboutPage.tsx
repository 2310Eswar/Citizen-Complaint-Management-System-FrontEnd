import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, EyeOff, Languages, MapPin, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export const HelpAboutPage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-8">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{t('public.backHome', 'Back to home')}</span>
      </Link>

      <h1 className="text-2xl font-bold tracking-tight text-ink">
        {t('public.helpTitle', 'Help, privacy & about CivicCare')}
      </h1>

      <section className="civic-card space-y-2 p-5">
        <div className="flex items-center gap-2 text-base font-semibold text-ink">
          <EyeOff className="h-5 w-5 text-brand" aria-hidden="true" />
          <h2>{t('public.anonymousHeading', 'How anonymous reporting protects your privacy')}</h2>
        </div>
        <p className="text-sm text-ink-muted">
          {t(
            'public.anonymousBody',
            'When you toggle "Report anonymously", your name, email, and mobile number are never exposed to ward officers or included on public tracking views. Your authenticated account can still receive status updates and reply to officer information requests.'
          )}
        </p>
      </section>

      <section className="civic-card space-y-2 p-5">
        <div className="flex items-center gap-2 text-base font-semibold text-ink">
          <ShieldCheck className="h-5 w-5 text-brand" aria-hidden="true" />
          <h2>{t('public.slaHeading', 'SLA clocks, pause & escalation')}</h2>
        </div>
        <p className="text-sm text-ink-muted">
          {t(
            'public.slaBody',
            'Every complaint carries a category and priority SLA deadline. If an officer requests clarification (Awaiting info), the SLA clock pauses until you reply. Unresolved overdue complaints escalate automatically from Field Officer (L0) up to Commissioner (L3).'
          )}
        </p>
      </section>

      <section className="civic-card space-y-2 p-5">
        <div className="flex items-center gap-2 text-base font-semibold text-ink">
          <Languages className="h-5 w-5 text-brand" aria-hidden="true" />
          <h2>{t('public.languageHeading', 'English and Tamil support')}</h2>
        </div>
        <p className="text-sm text-ink-muted">
          {t(
            'public.languageBody',
            'Switch between English and Tamil anytime from the header. Your language preference is saved across sessions.'
          )}
        </p>
      </section>

      <section className="civic-card space-y-2 p-5">
        <div className="flex items-center gap-2 text-base font-semibold text-ink">
          <MapPin className="h-5 w-5 text-brand" aria-hidden="true" />
          <h2>{t('public.mapPrivacyHeading', 'Map display & address lookup privacy')}</h2>
        </div>
        <p className="text-sm text-ink-muted">
          {t(
            'public.mapPrivacyBody',
            'Interactive maps load lazily through Google Maps only when you visit a map screen, sharing standard request metadata (such as your IP address) with Google while never sending your CivicCare profile, email, phone number, or complaint notes. Address search and reverse-geocoding run through OpenStreetMap Nominatim only when you search or place a pin (© OpenStreetMap contributors).'
          )}
        </p>
      </section>
    </div>
  );
};
export default HelpAboutPage;
