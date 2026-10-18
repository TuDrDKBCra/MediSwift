import { useState, useEffect } from 'react';

export type DeviceType = 'mobile' | 'tablet' | 'desktop';
export type DeviceOrientation = 'portrait' | 'landscape';

export interface DeviceProfile {
  deviceType: DeviceType;
  orientation: DeviceOrientation;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isTouch: boolean;
  /** True en móvil o en tablet vertical (donde las vistas divididas 50/50 deben convertirse en pestañas) */
  isCompactSplit: boolean;
  viewportWidth: number;
  viewportHeight: number;
  label: string;
}

function detectDeviceProfile(): DeviceProfile {
  if (typeof window === 'undefined') {
    return {
      deviceType: 'desktop',
      orientation: 'landscape',
      isMobile: false,
      isTablet: false,
      isDesktop: true,
      isTouch: false,
      isCompactSplit: false,
      viewportWidth: 1280,
      viewportHeight: 800,
      label: 'PC / Escritorio',
    };
  }

  const width = window.innerWidth || document.documentElement.clientWidth || 1280;
  const height = window.innerHeight || document.documentElement.clientHeight || 800;
  const orientation: DeviceOrientation = height >= width ? 'portrait' : 'landscape';

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
  const maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const isTouch = maxTouchPoints > 0 || coarsePointer || 'ontouchstart' in window;

  // Detectar iPadOS (que a veces reporta Macintosh con maxTouchPoints > 1) o tablets Android
  const isIpad = /ipad/.test(ua) || (/macintosh/.test(ua) && maxTouchPoints > 1);
  const isAndroidTablet = /android/.test(ua) && !/mobile/.test(ua);
  const isMobileUa = /iphone|ipod|windows phone|iemobile|blackberry|opera mini/.test(ua) || (/android/.test(ua) && /mobile/.test(ua));

  let deviceType: DeviceType = 'desktop';

  if (width < 768 || (isMobileUa && width < 900)) {
    deviceType = 'mobile';
  } else if (
    (width >= 768 && width <= 1024) ||
    isIpad ||
    isAndroidTablet ||
    (isTouch && width >= 768 && width <= 1180)
  ) {
    deviceType = 'tablet';
  } else {
    deviceType = 'desktop';
  }

  const isMobile = deviceType === 'mobile';
  const isTablet = deviceType === 'tablet';
  const isDesktop = deviceType === 'desktop';
  const isCompactSplit = isMobile || (isTablet && orientation === 'portrait') || width < 960;

  const label =
    deviceType === 'mobile'
      ? 'Móvil'
      : deviceType === 'tablet'
        ? orientation === 'portrait'
          ? 'Tablet · Vertical'
          : 'Tablet · Horizontal'
        : 'PC';

  return {
    deviceType,
    orientation,
    isMobile,
    isTablet,
    isDesktop,
    isTouch,
    isCompactSplit,
    viewportWidth: width,
    viewportHeight: height,
    label,
  };
}

function applyDeviceAttributesToDom(profile: DeviceProfile) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-device', profile.deviceType);
  root.setAttribute('data-orientation', profile.orientation);
  root.setAttribute('data-touch', profile.isTouch ? 'true' : 'false');
}

export function useDeviceProfile(): DeviceProfile {
  const [profile, setProfile] = useState<DeviceProfile>(() => {
    const initial = detectDeviceProfile();
    applyDeviceAttributesToDom(initial);
    return initial;
  });

  useEffect(() => {
    const handleUpdate = () => {
      const next = detectDeviceProfile();
      applyDeviceAttributesToDom(next);
      setProfile((prev) => {
        if (
          prev.deviceType === next.deviceType &&
          prev.orientation === next.orientation &&
          prev.isTouch === next.isTouch &&
          prev.isCompactSplit === next.isCompactSplit &&
          Math.abs(prev.viewportWidth - next.viewportWidth) < 16
        ) {
          return prev;
        }
        return next;
      });
    };

    handleUpdate();
    window.addEventListener('resize', handleUpdate, { passive: true });
    window.addEventListener('orientationchange', handleUpdate, { passive: true });
    return () => {
      window.removeEventListener('resize', handleUpdate);
      window.removeEventListener('orientationchange', handleUpdate);
    };
  }, []);

  return profile;
}
