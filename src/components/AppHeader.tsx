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
  X,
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
const MobileBottomNav = lazy(() => import('@/components/MobileBottomNav'));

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
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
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
    setMobileDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen && !langMenuOpen && !mobileDrawerOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setLangMenuOpen(false);
        setMobileDrawerOpen(false);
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
  }, [menuOpen, langMenuOpen, mobileDrawerOpen]);

  const isLinkActive = (path: string) =>
    path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);

  const navLinkClass = (path: string) =>
    `relative inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium leading-snug whitespace-nowrap transition-colors duration-150 ${
      isLinkActive(path)
        ? 'font-semibold text-ink'
        : 'text-ink-muted hover:bg-[var(--glass-bg-hover)] hover:text-ink'
    }`;

  const renderUnderline = (path: string) => (
    <span
      aria-hidden="true"
      className={`absolute bottom-1 left-3 right-3 h-[2.5px] origin-left rounded-full bg-gradient-to-r from-[#4f8cff] via-[#22d3c5] to-[#8b5cf6] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
        isLinkActive(path) ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
      }`}
    />
  );

  const setLanguage = (lang: 'en' | 'ta') => {
    void i18n.changeLanguage(lang);
    setLangMenuOpen(false);
  };

  const cycleTheme = () => {
    const idx = THEME_CYCLE.indexOf(preference);
    setPreference(THEME_CYCLE[(idx + 1) % THEME_CYCLE.length]);
  };

  const handleLogout = async () => {
    setMobileDrawerOpen(false);
    await logout();
    navigate('/login');
  };

  const isDark = preference === 'dark';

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
        className={`sticky top-0 z-30 -mx-3.5 transition-[border-color,box-shadow,background-color,backdrop-filter] duration-200 sm:mx-0 sm:top-3 sm:rounded-[22px] ${
          scrolled
            ? 'border-b border-[var(--glass-border-strong)] bg-[var(--glass-bg-modal)] shadow-[var(--glass-shadow-hover)] backdrop-blur-xl sm:border'
            : 'border-b border-[var(--glass-border)] bg-[var(--glass-bg-elevated)] shadow-[var(--glass-shadow)] backdrop-blur-md sm:border'
        }`}
      >
        <div className="mx-auto flex items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <Link
              to="/"
              className="inline-flex min-h-[44px] min-w-0 items-center gap-2 rounded-full px-0.5 font-display text-base font-extrabold tracking-tight text-ink transition-opacity hover:opacity-90 sm:gap-2.5 sm:px-1 sm:text-lg"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border border-[var(--glass-border-strong)] bg-white/85 p-0.5 shadow-sm sm:h-10 sm:w-10 sm:rounded-[14px]">
                <BrandLogo className="h-full w-full" />
              </span>
              <span className="inline-flex min-w-0 items-baseline truncate">
                <span className="truncate">{t('app.title')}</span>
                <span
                  aria-hidden="true"
                  className="ml-1 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-r from-[#4f8cff] to-[#22d3c5]"
                />
              </span>
            </Link>

            {publicSettings?.demoTimingActive && (
              <span
                title={t('app.demoTimingTitle')}
                className="hidden items-center gap-1.5 rounded-full border border-amber-signal/40 bg-amber-bg/85 px-3 py-1 text-xs font-semibold text-amber-text backdrop-blur-sm sm:inline-flex"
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
                  <Link to="/citizen" className={`hidden md:inline-flex ${navLinkClass('/citizen')}`}>
                    <span>{t('nav.citizenPortal')}</span>
                    {renderUnderline('/citizen')}
                  </Link>
                )}
                {user.role === 'OFFICER' && (
                  <Link to="/officer" className={`hidden md:inline-flex ${navLinkClass('/officer')}`}>
                    <span>{t('nav.officerPortal')}</span>
                    {renderUnderline('/officer')}
                  </Link>
                )}
                {user.role === 'ADMIN' && (
                  <Link to="/admin" className={`hidden md:inline-flex ${navLinkClass('/admin')}`}>
                    <span className="rounded-full border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-solid)]">
                      {t('nav.superAdmin', 'Super admin')}
                    </span>
                    <span>{t('nav.adminPortal')}</span>
                    {renderUnderline('/admin')}
                  </Link>
                )}

                <Link
                  to="/profile"
                  data-testid="profile-link"
                  className={`hidden min-[1100px]:inline-flex ${navLinkClass('/profile')}`}
                >
                  <span>{t('nav.profile', 'Profile')}</span>
                  {renderUnderline('/profile')}
                </Link>
                <Link
                  to="/change-password"
                  className={`hidden min-[1100px]:inline-flex ${navLinkClass('/change-password')}`}
                >
                  <span>{t('nav.changePassword')}</span>
                  {renderUnderline('/change-password')}
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={cycleTheme}
              aria-label={`${t('theme.label')}: ${t(`theme.${preference}`)}`}
              title={`${t('theme.label')}: ${t(`theme.${preference}`)}`}
              data-testid="theme-toggle"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--glass-border-strong)] bg-[var(--glass-bg-muted)] text-ink backdrop-blur-md transition-[transform,border-color,background-color] duration-150 hover:scale-[1.03] hover:bg-[var(--glass-bg-hover)] active:scale-[0.97] motion-reduce:transform-none sm:h-10 sm:w-10"
            >
              <span className="relative h-4 w-4 shrink-0" aria-hidden="true">
                <Moon
                  className={`absolute inset-0 h-4 w-4 text-ink transition-[transform,opacity] duration-200 motion-reduce:transition-none ${
                    isDark ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-75 opacity-0'
                  }`}
                />
                <Sun
                  className={`absolute inset-0 h-4 w-4 text-ink transition-[transform,opacity] duration-200 motion-reduce:transition-none ${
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
                className="inline-flex h-11 shrink-0 items-center gap-1 rounded-full border border-[var(--glass-border-strong)] bg-[var(--glass-bg-muted)] px-2.5 text-xs font-semibold text-ink backdrop-blur-md transition-[transform,border-color,background-color] duration-150 hover:scale-[1.03] hover:bg-[var(--glass-bg-hover)] active:scale-[0.97] motion-reduce:transform-none sm:h-10 sm:gap-1.5 sm:px-3.5"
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
                  className="absolute right-0 z-40 mt-2 w-36 rounded-[18px] border border-[var(--glass-border-strong)] bg-[var(--glass-bg-modal)] p-1.5 shadow-[var(--glass-shadow-hover)] backdrop-blur-xl"
                >
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={!i18n.language?.startsWith('ta')}
                    onClick={() => setLanguage('en')}
                    className="flex min-h-[40px] w-full items-center justify-between rounded-[12px] px-3 text-left text-xs font-semibold text-ink transition-colors hover:bg-[var(--glass-bg-hover)]"
                  >
                    <span>English</span>
                    {!i18n.language?.startsWith('ta') && (
                      <Check className="h-3.5 w-3.5 text-[var(--accent-solid)]" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={Boolean(i18n.language?.startsWith('ta'))}
                    onClick={() => setLanguage('ta')}
                    className="flex min-h-[40px] w-full items-center justify-between rounded-[12px] px-3 text-left text-xs font-semibold text-ink transition-colors hover:bg-[var(--glass-bg-hover)]"
                  >
                    <span>தமிழ்</span>
                    {i18n.language?.startsWith('ta') && (
                      <Check className="h-3.5 w-3.5 text-[var(--accent-solid)]" aria-hidden="true" />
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

                {/* Tablet & mobile popover menu */}
                <div ref={menuRef} className="relative min-[1100px]:hidden">
                  <button
                    type="button"
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                    aria-label={t('nav.accountMenu', 'Account menu')}
                    onClick={() => setMenuOpen((o) => !o)}
                    className="inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-[14px] border border-[var(--glass-border-strong)] bg-[var(--glass-bg-muted)] px-2.5 text-xs font-medium text-ink backdrop-blur-md transition-[transform,border-color,background-color] duration-150 hover:scale-[1.03] hover:bg-[var(--glass-bg-hover)] active:scale-[0.97] motion-reduce:transform-none sm:h-10 sm:min-w-[42px]"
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
                      className="absolute right-0 z-40 mt-2 w-56 rounded-[20px] border border-[var(--glass-border-strong)] bg-[var(--glass-bg-modal)] p-1.5 shadow-[var(--glass-shadow-hover)] backdrop-blur-xl"
                    >
                      {user.role === 'CITIZEN' && (
                        <Link
                          to="/citizen"
                          role="menuitem"
                          className="flex min-h-[44px] items-center gap-2 rounded-[14px] px-3 text-xs font-semibold text-ink transition-colors hover:bg-[var(--glass-bg-hover)] md:hidden"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-solid)]" aria-hidden="true" />
                          <span>{t('nav.citizenPortal')}</span>
                        </Link>
                      )}
                      {user.role === 'OFFICER' && (
                        <Link
                          to="/officer"
                          role="menuitem"
                          className="flex min-h-[44px] items-center gap-2 rounded-[14px] px-3 text-xs font-semibold text-ink transition-colors hover:bg-[var(--glass-bg-hover)] md:hidden"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-solid)]" aria-hidden="true" />
                          <span>{t('nav.officerPortal')}</span>
                        </Link>
                      )}
                      {user.role === 'ADMIN' && (
                        <Link
                          to="/admin"
                          role="menuitem"
                          className="flex min-h-[44px] items-center gap-2 rounded-[14px] px-3 text-xs font-semibold text-ink transition-colors hover:bg-[var(--glass-bg-hover)] md:hidden"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-solid)]" aria-hidden="true" />
                          <span>{t('nav.adminPortal')}</span>
                        </Link>
                      )}
                      <Link
                        to="/profile"
                        role="menuitem"
                        className="flex min-h-[44px] items-center gap-2 rounded-[14px] px-3 text-xs font-medium text-ink transition-colors hover:bg-[var(--glass-bg-hover)]"
                      >
                        <UserIcon className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                        <span>{t('nav.profile', 'Profile')}</span>
                      </Link>
                      <Link
                        to="/change-password"
                        role="menuitem"
                        className="flex min-h-[44px] items-center gap-2 rounded-[14px] px-3 text-xs font-medium text-ink transition-colors hover:bg-[var(--glass-bg-hover)]"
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
                        className="mt-1 flex min-h-[44px] w-full items-center gap-2 rounded-[14px] border-t border-[var(--glass-border)] px-3 pt-1 text-left text-xs font-semibold text-crimson transition-colors hover:bg-crimson-bg/80 md:hidden"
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
                  className="hidden shrink-0 whitespace-nowrap hover:!bg-crimson-bg/80 hover:!text-crimson md:inline-flex"
                >
                  <span>{t('app.logout')}</span>
                </Button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden h-10 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-xs font-semibold text-ink-muted transition-colors duration-150 hover:bg-[var(--glass-bg-hover)] hover:text-ink sm:inline-flex"
                >
                  <span>{t('nav.login')}</span>
                </Link>
                <Link
                  to="/register"
                  className="civic-btn-shine hidden h-10 shrink-0 items-center whitespace-nowrap rounded-full bg-gradient-to-r from-[#4f8cff] via-[#6366f1] to-[#8b5cf6] px-5 text-xs font-semibold text-white shadow-sm transition-[transform,box-shadow] duration-150 ease-out hover:scale-[1.03] hover:shadow-[var(--shadow-accent)] active:scale-[0.97] motion-reduce:transform-none sm:inline-flex"
                >
                  {t('nav.register')}
                </Link>
                <button
                  type="button"
                  aria-label={t('nav.menu', 'Open menu')}
                  aria-expanded={mobileDrawerOpen}
                  onClick={() => setMobileDrawerOpen((v) => !v)}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--glass-border-strong)] bg-[var(--glass-bg-muted)] text-ink backdrop-blur-md sm:hidden"
                >
                  {mobileDrawerOpen ? (
                    <X className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </>
            )}
          </nav>
        </div>

        {/* Mobile glass slide-down drawer for anonymous quick links */}
        {mobileDrawerOpen && !isAuthenticated && (
          <div className="border-t border-[var(--glass-border)] px-3 pb-3 pt-2 sm:hidden">
            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/login"
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[var(--glass-border-strong)] bg-[var(--glass-bg-muted)] px-4 text-xs font-semibold text-ink"
              >
                <span>{t('nav.login')}</span>
              </Link>
              <Link
                to="/register"
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#4f8cff] to-[#8b5cf6] px-4 text-xs font-semibold text-white"
              >
                <span>{t('nav.register')}</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      <Suspense fallback={null}>
        <MobileBottomNav user={user ?? null} isAuthenticated={isAuthenticated} />
      </Suspense>
    </>
  );
};
