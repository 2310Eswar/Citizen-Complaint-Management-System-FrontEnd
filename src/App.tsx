import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence, LazyMotion, MotionConfig, domAnimation, m } from 'motion/react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { AppHeader } from '@/components/AppHeader';
import { OfflineBanner } from '@/components/OfflineBanner';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { SwUpdatePrompt } from '@/components/SwUpdatePrompt';
import { Skeleton } from '@/components/ui/Skeleton';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { LogoIntroSplash, hasSeenLogoIntro } from '@/components/auth/LogoIntroSplash';
import { PAGE_TRANSITION } from '@/tokens/motion';

const AppToaster = lazy(() =>
  import('@/components/ui/Toast').then((mod) => ({ default: mod.AppToaster }))
);

const LoginPage = lazy(() =>
  import('@/pages/auth/LoginPage').then((mod) => ({ default: mod.LoginPage }))
);
const RegisterOtpPage = lazy(() =>
  import('@/pages/auth/RegisterOtpPage').then((mod) => ({ default: mod.RegisterOtpPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('@/pages/auth/ForgotPasswordPage').then((mod) => ({ default: mod.ForgotPasswordPage }))
);
const ChangePasswordPage = lazy(() =>
  import('@/pages/auth/ChangePasswordPage').then((mod) => ({ default: mod.ChangePasswordPage }))
);
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));
const ForbiddenPage = lazy(() =>
  import('@/pages/ForbiddenPage').then((mod) => ({ default: mod.ForbiddenPage }))
);
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((mod) => ({ default: mod.NotFoundPage }))
);
const CitizenComplaintsPage = lazy(() =>
  import('@/pages/citizen/CitizenComplaintsPage')
);
const ReportIssuePage = lazy(() =>
  import('@/pages/citizen/ReportIssuePage')
);
const ComplaintDetailPage = lazy(() =>
  import('@/pages/citizen/ComplaintDetailPage')
);
const OfficerQueuePage = lazy(() =>
  import('@/pages/officer/OfficerQueuePage')
);
const OfficerWorkspacePage = lazy(() =>
  import('@/pages/officer/OfficerWorkspacePage')
);
const AdminDashboardPage = lazy(() =>
  import('@/pages/admin/AdminDashboardPage')
);
const AdminAnalyticsStandalonePage = lazy(() =>
  import('@/pages/admin/AdminAnalyticsPage')
);
const LandingPage = lazy(() => import('@/pages/public/LandingPage'));
const PublicTrackPage = lazy(() => import('@/pages/public/PublicTrackPage'));
const PublicSlaReportPage = lazy(() => import('@/pages/public/PublicSlaReportPage'));
const HelpAboutPage = lazy(() => import('@/pages/public/HelpAboutPage'));
const OtpVerifyDemoPage = lazy(() => import('@/pages/dev/OtpVerifyDemoPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

const HomeRedirect: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  if (isLoading || !isAuthenticated || !user) return <LandingPage />;
  if (user.mustChangePassword) return <Navigate to="/change-password" replace />;
  if (user.role === 'ADMIN') return <Navigate to="/admin" replace />;
  if (user.role === 'OFFICER') return <Navigate to="/officer" replace />;
  return <Navigate to="/citizen" replace />;
};

const AnimatedRoutes: React.FC = () => {
  const location = useLocation();
  const { user } = useAuth();
  return (
    <AnimatePresence mode="wait">
      <m.div
        key={`${user?.id ?? 'anon'}-${location.pathname}`}
        initial={PAGE_TRANSITION.initial}
        animate={PAGE_TRANSITION.animate}
        exit={PAGE_TRANSITION.exit}
      >
        <Suspense
          fallback={
            <div className="mx-auto max-w-4xl space-y-4 py-10">
              <Skeleton className="h-8 w-1/3" />
              <Skeleton className="h-40 w-full" />
            </div>
          }
        >
          <Routes location={location}>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterOtpPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/track/:token" element={<PublicTrackPage />} />
            <Route path="/public/sla-report" element={<PublicSlaReportPage />} />
            <Route path="/help" element={<HelpAboutPage />} />
            <Route path="/forbidden" element={<ForbiddenPage />} />

            <Route
              path="/change-password"
              element={
                <ProtectedRoute>
                  <ChangePasswordPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/citizen"
              element={
                <ProtectedRoute allowedRoles={['CITIZEN']}>
                  <CitizenComplaintsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/citizen/report"
              element={
                <ProtectedRoute allowedRoles={['CITIZEN']}>
                  <ReportIssuePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/citizen/complaints/:id"
              element={
                <ProtectedRoute allowedRoles={['CITIZEN']}>
                  <ComplaintDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/officer"
              element={
                <ProtectedRoute allowedRoles={['OFFICER']} minOfficerLevel={0}>
                  <OfficerQueuePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/officer/complaints/:id"
              element={
                <ProtectedRoute allowedRoles={['OFFICER', 'ADMIN']} minOfficerLevel={0}>
                  <OfficerWorkspacePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/officer/commissioner"
              element={
                <ProtectedRoute allowedRoles={['OFFICER', 'ADMIN']} minOfficerLevel={3}>
                  <OfficerQueuePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <div className="mx-auto max-w-6xl py-6">
                    <AdminAnalyticsStandalonePage />
                  </div>
                </ProtectedRoute>
              }
            />
            <Route path="/otp-verify" element={<OtpVerifyDemoPage />} />
            <Route path="/dev/otp-verify" element={<OtpVerifyDemoPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </m.div>
    </AnimatePresence>
  );
};

export const AppRoutes: React.FC = () => {
  const location = useLocation();
  const initialPathnameRef = useRef(location.pathname);

  const [showIntro, setShowIntro] = useState<boolean>(() => !hasSeenLogoIntro());

  // Skip intro on route changes after initial mount
  useEffect(() => {
    if (location.pathname !== initialPathnameRef.current && showIntro) {
      setShowIntro(false);
    }
  }, [location.pathname, showIntro]);

  const handleIntroExitComplete = useCallback(() => {
    setShowIntro(false);
  }, []);

  return (
    <div className="relative min-h-[100dvh] px-0 text-ink sm:px-5 sm:py-5 md:px-7">
      {/* Fixed glassmorphic mesh gradient + 3 slow-drifting blurred orbs */}
      <div className="civic-mesh-canvas" aria-hidden="true">
        <div className="civic-orb civic-orb-blue" />
        <div className="civic-orb civic-orb-violet" />
        <div className="civic-orb civic-orb-teal" />
      </div>

      {showIntro && <LogoIntroSplash onExitComplete={handleIntroExitComplete} />}
      <div className="civic-shell">
        <AppHeader />
        <OfflineBanner />
        <main
          id="main-content"
          className="flex-1 px-3.5 pb-28 pt-2 sm:px-6 sm:pb-24 md:px-8 md:pb-12"
        >
          <ErrorBoundary>
            <AnimatedRoutes />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <LazyMotion features={domAnimation}>
          <MotionConfig reducedMotion="user">
            <BrowserRouter>
              <AuthProvider>
                <AppRoutes />
                <SwUpdatePrompt />
                <Suspense fallback={null}>
                  <AppToaster />
                </Suspense>
              </AuthProvider>
            </BrowserRouter>
          </MotionConfig>
        </LazyMotion>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
