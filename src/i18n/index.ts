import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';

const LANG_STORAGE_KEY = 'civic_lang';
let tamilFontLoaded = false;

export function readSavedLanguage(): 'en' | 'ta' {
  if (typeof window === 'undefined') return 'en';
  const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
  return saved === 'ta' ? 'ta' : 'en';
}

export async function ensureTamilFontLoaded(lang: string): Promise<void> {
  if (lang.startsWith('ta') && !tamilFontLoaded) {
    tamilFontLoaded = true;
    await Promise.all([
      import('@fontsource/noto-sans-tamil/tamil-400.css'),
      import('@fontsource/noto-sans-tamil/tamil-700.css'),
    ]);
  }
}

export async function ensureLocaleLoaded(lang: string): Promise<void> {
  const normalized = lang?.startsWith('ta') ? 'ta' : 'en';
  if (normalized === 'ta' && !i18n.hasResourceBundle('ta', 'translation')) {
    const mod = await import('./locales/ta.json');
    i18n.addResourceBundle('ta', 'translation', mod.default, true, true);
  }
  await ensureTamilFontLoaded(normalized);
}

const initialLng = readSavedLanguage();

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
  },
  lng: initialLng,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

const originalChangeLanguage = i18n.changeLanguage.bind(i18n);
i18n.changeLanguage = (async (lng?: string, callback?: Parameters<typeof i18n.changeLanguage>[1]) => {
  await ensureLocaleLoaded(lng ?? 'en');
  return originalChangeLanguage(lng, callback);
}) as typeof i18n.changeLanguage;

if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLng;
}
if (initialLng === 'ta') {
  void ensureLocaleLoaded('ta').then(() => {
    void originalChangeLanguage('ta');
  });
}

i18n.on('languageChanged', (lng) => {
  const normalized = lng?.startsWith('ta') ? 'ta' : 'en';
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LANG_STORAGE_KEY, normalized);
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = normalized;
  }
  void ensureLocaleLoaded(normalized);
});

export default i18n;
