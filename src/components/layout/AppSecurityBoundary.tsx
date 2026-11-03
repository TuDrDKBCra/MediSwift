import { useEffect, useState, useRef } from 'react';
import type { UserProfile, UserRole } from '../../types/auth';
import type { SystemControl } from '../../types/comms';
import { LoginScreen } from '../LoginScreen';
import { SplashScreen } from '../SplashScreen';
import { SuspensionScreen } from '../ServiceNoticeBanner';
import { tenantService } from '../../services/tenantService';
import { resolveBootBrandingSnapshot } from '../../utils/bootBrandingSync';

const SPLASH_MIN_MS = 1700; // Aumentado 1 segundo (era 650ms) para una carga fluida y elegante
const BRANDING_HYDRATION_CEILING_MS = 2500;

export interface AppSecurityBoundaryProps {
  isAuthenticated: boolean;
  isLoadingSession: boolean;
  appConfigLoading?: boolean;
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
  appConfigLoading = false,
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
  const [tenantHydrated, setTenantHydrated] = useState<boolean>(() => tenantService.isHydrated());
  const [brandingCeilingReached, setBrandingCeilingReached] = useState(false);
  const [loginSuccessSplash, setLoginSuccessSplash] = useState(false);
  const prevAuthRef = useRef(isAuthenticated);

  useEffect(() => {
    if (!prevAuthRef.current && isAuthenticated) {
      setLoginSuccessSplash(true);
      const timer = window.setTimeout(() => {
        setLoginSuccessSplash(false);
      }, 1000);
      return () => window.clearTimeout(timer);
    }
    prevAuthRef.current = isAuthenticated;
  }, [isAuthenticated]);

  useEffect(() => {
    const remaining = Math.max(0, SPLASH_MIN_MS - performance.now());
    const t = window.setTimeout(() => setMinSplashElapsed(true), remaining);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const unsub = tenantService.subscribeHydration(() => {
      setTenantHydrated(tenantService.isHydrated());
    });
    const ceiling = window.setTimeout(() => setBrandingCeilingReached(true), BRANDING_HYDRATION_CEILING_MS);
    return () => {
      unsub();
      window.clearTimeout(ceiling);
    };
  }, []);

  const activeTenantId = tenantService.getActiveTenant().id;
  const hasBootBrandingSnapshot = Boolean(resolveBootBrandingSnapshot(activeTenantId)?.hydrated);
  const waitingForBrandHydration =
    (!tenantHydrated || (appConfigLoading && !hasBootBrandingSnapshot)) && !brandingCeilingReached;

  // CRÍTICO P0: Jamás desmontar Splash mientras `isLoadingSession` sea true (aun si está autenticado),
  // ni mientras la clínica e interfaz activa no estén hidratadas, o durante la transición tras iniciar sesión.
  const showSplash = !minSplashElapsed || isLoadingSession || waitingForBrandHydration || loginSuccessSplash;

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
