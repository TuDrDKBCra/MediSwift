import { useEffect, useState } from 'react';
import type { UserProfile, UserRole } from '../../types/auth';
import type { SystemControl } from '../../types/comms';
import { LoginScreen } from '../LoginScreen';
import { SplashScreen } from '../SplashScreen';
import { SuspensionScreen } from '../ServiceNoticeBanner';

const SPLASH_MIN_MS = 3000;

export interface AppSecurityBoundaryProps {
  isAuthenticated: boolean;
  isLoadingSession: boolean;
  loginLoading: boolean;
  profile: UserProfile | null;
  role: UserRole | null;
  effectiveRole: UserRole | null;
  uiProfile: UserProfile | null;
  authError: string | null;
  profileError: string | null;
  loginError: string | null;
  onLogin: (identifier: string, password: string) => Promise<void>;
  onDemoLogin?: () => Promise<void>;
  control: SystemControl;
  isSuspended: boolean;
  children: React.ReactNode;
}


export function AppSecurityBoundary({
  isAuthenticated,
  isLoadingSession,
  loginLoading,
  profile,
  role,
  effectiveRole,
  uiProfile,
  authError,
  profileError,
  loginError,
  onLogin,
  onDemoLogin,
  control,
  isSuspended,
  children,
}: AppSecurityBoundaryProps) {
  const [minSplashElapsed, setMinSplashElapsed] = useState(false);

  useEffect(() => {
    const remaining = Math.max(0, SPLASH_MIN_MS - performance.now());
    const t = window.setTimeout(() => setMinSplashElapsed(true), remaining);
    return () => window.clearTimeout(t);
  }, []);

  const showSplash = !minSplashElapsed || (isLoadingSession && !isAuthenticated);

  useEffect(() => {
    const el = document.getElementById('boot-splash');
    if (!el) return;
    if (showSplash) {
      el.style.display = 'none';
    } else {
      el.remove();
    }
  }, [showSplash]);

  if (showSplash) {
    return <SplashScreen />;
  }

  if (!isAuthenticated || !profile || !role || !effectiveRole || !uiProfile) {
    return (
      <LoginScreen
        onLogin={onLogin}
        onDemoLogin={onDemoLogin}
        error={loginError ?? profileError ?? authError}
        loading={loginLoading || isLoadingSession}
      />
    );
  }

  const blockedBySuspension = isSuspended && role !== 'administradora';

  if (blockedBySuspension) {
    return <SuspensionScreen control={control} />;
  }

  return <>{children}</>;
}
