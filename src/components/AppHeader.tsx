import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Check,
  ChevronDown,
  Clock,
  KeyRound,
  Languages,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme, type ThemePreference } from '@/context/ThemeContext';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import { BrandLogo } from '@/components/BrandLogo';
import { Button } from '@/components/ui/Button';

const NotificationsDrawer = lazy(() =>
  import('@/components/NotificationsDrawer').then((mod) => ({
    default: mod.NotificationsDrawer,
  }))
);

const THEME_CYCLE: ThemePreference[] = ['light', 'dark'];

export const AppHeader: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user, isAuthenticated, logout } = useAuth();
  const { preference, setPreference } = useTheme();
  const { data: publicSettings } = usePublicSettings();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const langRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Measure header height into --navbar-height so StickyMiniHeader always sits cleanly clear below it
  useEffect(() => {
    const el = headerRef.current;
    if (!el || typeof document === 'undefined') return undefined;
    const syncHeight = () => {
      document.documentElement.style.setProperty('--navbar-height', `${el.offsetHeight}px`);
    };
    syncHeight();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(syncHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setLangMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen && !langMenuOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setLangMenuOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [menuOpen, langMenuOpen]);

  const isLinkActive = (path: string) => pathname.startsWith(path);

  const navLinkClass = (path: string) =>
    `relative inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium leading-snug whitespace-nowrap transition-colors duration-150 ${
      isLinkActive(path)
        ? 'font-semibold text-ink'
        : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
    }`;

  const setLanguage = (lang: 'en' | 'ta') => {
    void i18n.changeLanguage(lang);
    setLangMenuOpen(false);
  };

  const cycleTheme = () => {
    const idx = THEME_CYCLE.indexOf(preference);
    setPreference(THEME_CYCLE[(idx + 1) % THEME_CYCLE.length]);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isDark = preference === 'dark';

  const activeDot = (
    <span
      aria-hidden="true"
      className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
    />
  );

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-fg"
      >
        {t('app.skipToContent')}
      </a>

      <header
        ref={headerRef}
        className={`sticky top-0 z-30 backdrop-blur-md transition-[border-color,box-shadow,background-color] duration-200 sm:rounded-t-[32px] ${
          scrolled
            ? 'border-b border-border bg-[var(--shell)]/94 shadow-sm backdrop-blur-xl max-sm:bg-[var(--shell)]'
            : 'border-b border-transparent bg-[var(--shell)]/78 max-sm:bg-[var(--shell)]/95'
        }`}
      >
        <div className="mx-auto flex items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-8 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <Link
              to="/"
              className="inline-flex min-h-[40px] min-w-0 items-center gap-2 rounded-full px-0.5 font-display text-base font-extrabold tracking-tight text-ink transition-opacity hover:opacity-90 sm:min-h-[44px] sm:gap-2.5 sm:px-1 sm:text-lg"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-white/90 p-0.5 shadow-xs ring-1 ring-black/[0.06] sm:h-10 sm:w-10 sm:rounded-[14px]">
                <BrandLogo className="h-full w-full" />
              </span>
              <span className="inline-flex min-w-0 items-baseline truncate">
                <span className="truncate">{t('app.title')}</span>
                <span
                  aria-hidden="true"
                  className="ml-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]"
                />
              </span>
            </Link>

            {publicSettings?.demoTimingActive && (
              <span
                title={t('app.demoTimingTitle')}
                className="hidden items-center gap-1.5 rounded-full border border-amber-signal/40 bg-amber-bg px-3 py-1 text-xs font-semibold text-amber-text sm:inline-flex"
              >
                <Clock className="h-3.5 w-3.5 text-amber-signal" aria-hidden="true" />
                <span>{t('app.demoTiming')}</span>
              </span>
            )}
          </div>

          <nav
            aria-label="Primary navigation"
            className="flex shrink-0 items-center justify-end gap-1.5 text-sm sm:gap-2"
          >
            {isAuthenticated && user && (
              <>
                {user.role === 'CITIZEN' && (
                  <Link to="/citizen" className={`hidden sm:inline-flex ${navLinkClass('/citizen')}`}>
                    <span>{t('nav.citizenPortal')}</span>
                    {isLinkActive('/citizen') && activeDot}
                  </Link>
                )}
                {user.role === 'OFFICER' && (
                  <Link to="/officer" className={`hidden sm:inline-flex ${navLinkClass('/officer')}`}>
                    <span>{t('nav.officerPortal')}</span>
                    {isLinkActive('/officer') && activeDot}
                  </Link>
                )}
                {user.role === 'ADMIN' && (
                  <Link to="/admin" className={`hidden sm:inline-flex ${navLinkClass('/admin')}`}>
                    <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-solid)]">
                      {t('nav.superAdmin', 'Super admin')}
                    </span>
                    <span>{t('nav.adminPortal')}</span>
                    {isLinkActive('/admin') && activeDot}
                  </Link>
                )}

                <Link
                  to="/profile"
                  data-testid="profile-link"
                  className={`hidden min-[1100px]:inline-flex ${navLinkClass('/profile')}`}
                >
                  <span>{t('nav.profile', 'Profile')}</span>
                  {isLinkActive('/profile') && activeDot}
                </Link>
                <Link
                  to="/change-password"
                  className={`hidden min-[1100px]:inline-flex ${navLinkClass('/change-password')}`}
                >
                  <span>{t('nav.changePassword')}</span>
                  {isLinkActive('/change-password') && activeDot}
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={cycleTheme}
              aria-label={`${t('theme.label')}: ${t(`theme.${preference}`)}`}
              title={`${t('theme.label')}: ${t(`theme.${preference}`)}`}
              data-testid="theme-toggle"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-[var(--shell)]/90 text-ink shadow-xs transition-[transform,border-color,background-color] duration-150 hover:-translate-y-px hover:border-border-strong hover:bg-surface-muted active:scale-[0.96] motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 sm:h-10 sm:w-10"
            >
              <span className="relative h-4 w-4 shrink-0" aria-hidden="true">
                <Moon
                  className={`absolute inset-0 h-4 w-4 text-ink-muted transition-[transform,opacity] duration-200 motion-reduce:transition-none ${
                    isDark ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-75 opacity-0'
                  }`}
                />
                <Sun
                  className={`absolute inset-0 h-4 w-4 text-ink-muted transition-[transform,opacity] duration-200 motion-reduce:transition-none ${
                    !isDark ? 'rotate-0 scale-100 opacity-100' : 'rotate-90 scale-75 opacity-0'
                  }`}
                />
              </span>
              <span className="sr-only">{t(`theme.${preference}`)}</span>
            </button>

            <div ref={langRef} className="relative">
              <button
                type="button"
                aria-expanded={langMenuOpen}
                aria-haspopup="menu"
                onClick={() => setLangMenuOpen((o) => !o)}
                data-testid="lang-toggle"
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-border bg-[var(--shell)]/90 px-2 text-xs font-semibold text-ink shadow-xs transition-[transform,border-color,background-color] duration-150 hover:-translate-y-px hover:border-border-strong hover:bg-surface-muted active:scale-[0.97] motion-reduce:transform-none sm:h-10 sm:gap-1.5 sm:px-3.5"
              >
                <Languages className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                <span className="sm:hidden">{i18n.language?.startsWith('ta') ? 'த' : 'EN'}</span>
                <span className="hidden sm:inline">{i18n.language?.startsWith('ta') ? 'தமிழ்' : 'English'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-ink-muted transition-transform duration-150 ${
                    langMenuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {langMenuOpen && (
                <div
                  role="menu"
                  aria-label={t('app.language', 'Language')}
                  className="absolute right-0 z-40 mt-2 w-36 rounded-[18px] border border-border bg-[var(--shell)] p-1.5 shadow-floating dark:border-white/[0.1]"
                >
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={!i18n.language?.startsWith('ta')}
                    onClick={() => setLanguage('en')}
                    className="flex min-h-[38px] w-full items-center justify-between rounded-[12px] px-3 text-left text-xs font-semibold text-ink transition-colors hover:bg-surface-muted"
                  >
                    <span>English</span>
                    {!i18n.language?.startsWith('ta') && (
                      <Check className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={Boolean(i18n.language?.startsWith('ta'))}
                    onClick={() => setLanguage('ta')}
                    className="flex min-h-[38px] w-full items-center justify-between rounded-[12px] px-3 text-left text-xs font-semibold text-ink transition-colors hover:bg-surface-muted"
                  >
                    <span>தமிழ்</span>
                    {i18n.language?.startsWith('ta') && (
                      <Check className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    )}
                  </button>
                </div>
              )}
            </div>

            {isAuthenticated && user ? (
              <>
                <Suspense fallback={null}>
                  <NotificationsDrawer />
                </Suspense>

                {/* Narrow viewports (< 1100px): collapse secondary links into an accessible popover menu */}
                <div ref={menuRef} className="relative min-[1100px]:hidden">
                  <button
                    type="button"
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                    aria-label={t('nav.accountMenu', 'Account menu')}
                    onClick={() => setMenuOpen((o) => !o)}
                    className="inline-flex h-9 min-w-[38px] shrink-0 items-center justify-center gap-1 rounded-[12px] border border-border bg-[var(--shell)] px-2 text-xs font-medium text-ink shadow-xs transition-[transform,border-color,background-color] duration-150 hover:-translate-y-px hover:border-border-strong hover:bg-surface-muted active:scale-[0.96] motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 sm:h-10 sm:min-w-[40px] sm:gap-1.5 sm:rounded-[14px] sm:px-2.5"
                  >
                    <UserIcon className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-ink-muted transition-transform duration-150 ${
                        menuOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {menuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-56 rounded-[20px] border border-border bg-[var(--shell)] p-1.5 shadow-floating dark:border-white/[0.1]"
                    >
                      {user.role === 'CITIZEN' && (
                        <Link
                          to="/citizen"
                          role="menuitem"
                          className="flex min-h-[42px] items-center gap-2 rounded-[14px] px-3 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted sm:hidden"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-solid)]" aria-hidden="true" />
                          <span>{t('nav.citizenPortal')}</span>
                        </Link>
                      )}
                      {user.role === 'OFFICER' && (
                        <Link
                          to="/officer"
                          role="menuitem"
                          className="flex min-h-[42px] items-center gap-2 rounded-[14px] px-3 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted sm:hidden"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-solid)]" aria-hidden="true" />
                          <span>{t('nav.officerPortal')}</span>
                        </Link>
                      )}
                      {user.role === 'ADMIN' && (
                        <Link
                          to="/admin"
                          role="menuitem"
                          className="flex min-h-[42px] items-center gap-2 rounded-[14px] px-3 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted sm:hidden"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-solid)]" aria-hidden="true" />
                          <span>{t('nav.adminPortal')}</span>
                        </Link>
                      )}
                      <Link
                        to="/profile"
                        role="menuitem"
                        className="flex min-h-[42px] items-center gap-2 rounded-[14px] px-3 text-xs font-medium text-ink transition-colors hover:bg-surface-muted"
                      >
                        <UserIcon className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                        <span>{t('nav.profile', 'Profile')}</span>
                      </Link>
                      <Link
                        to="/change-password"
                        role="menuitem"
                        className="flex min-h-[42px] items-center gap-2 rounded-[14px] px-3 text-xs font-medium text-ink transition-colors hover:bg-surface-muted"
                      >
                        <KeyRound className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                        <span>{t('nav.changePassword')}</span>
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          void handleLogout();
                        }}
                        className="mt-1 flex min-h-[42px] w-full items-center gap-2 rounded-[14px] border-t border-border/70 px-3 pt-1 text-left text-xs font-semibold text-crimson transition-colors hover:bg-crimson-bg sm:hidden"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t('app.logout')}</span>
                      </button>
                    </div>
                  )}
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLogout}
                  data-testid="logout-btn"
                  aria-label={t('app.logout')}
                  title={t('app.logout')}
                  leftIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
                  className="hidden shrink-0 whitespace-nowrap hover:!bg-crimson-bg hover:!text-crimson sm:inline-flex"
                >
                  <span>{t('app.logout')}</span>
                </Button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full px-2.5 text-xs font-semibold text-ink-muted transition-colors duration-150 hover:bg-surface-muted hover:text-ink sm:h-10 sm:px-4"
                >
                  <span>{t('nav.login')}</span>
                </Link>
                <Link
                  to="/register"
                  className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full bg-gradient-to-r from-[#ff5a28] to-[#d93a0b] px-3 text-xs font-semibold text-white shadow-sm transition-[transform,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:shadow-[var(--shadow-accent)] active:scale-[0.97] motion-reduce:transform-none sm:h-10 sm:px-5"
                >
                  {t('nav.register')}
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
    </>
  );
};
