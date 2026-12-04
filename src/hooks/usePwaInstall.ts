import { useCallback, useEffect, useState } from 'react';
import { resolveInitialSessionTenantId } from '../utils/bootBrandingSync';

const DISMISS_KEY_PREFIX = 'mediswift-pwa-install-dismissed';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// Captura temprana a nivel de módulo para no perder `beforeinstallprompt` si se dispara antes de montar React
let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptSubscribers = new Set<(ev: BeforeInstallPromptEvent | null) => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    promptSubscribers.forEach((fn) => fn(globalDeferredPrompt));
  });
  window.addEventListener('appinstalled', () => {
    globalDeferredPrompt = null;
    promptSubscribers.forEach((fn) => fn(null));
  });
}

function isStandaloneDisplay() {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone) return true;
  return window.matchMedia('(display-mode: standalone)').matches;
}

function detectIos() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const iPadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return /iPhone|iPad|iPod/i.test(ua) || iPadOs;
}

function getDismissKey(): string {
  try {
    const tid = resolveInitialSessionTenantId();
    return `${DISMISS_KEY_PREFIX}:${tid}`;
  } catch {
    return DISMISS_KEY_PREFIX;
  }
}

export function usePwaInstall() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(() => globalDeferredPrompt);
  const [installed, setInstalled] = useState(isStandaloneDisplay);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(getDismissKey()) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onPromptChange = (ev: BeforeInstallPromptEvent | null) => {
      setDeferred(ev);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    promptSubscribers.add(onPromptChange);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      promptSubscribers.delete(onPromptChange);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    const promptEvt = deferred || globalDeferredPrompt;
    if (!promptEvt) return false;
    await promptEvt.prompt();
    const { outcome } = await promptEvt.userChoice;
    globalDeferredPrompt = null;
    setDeferred(null);
    promptSubscribers.forEach((fn) => fn(null));
    if (outcome === 'accepted') setInstalled(true);
    return outcome === 'accepted';
  }, [deferred]);

  const dismiss = useCallback(() => {
    setDismissed(true);
    try {
      localStorage.setItem(getDismissKey(), '1');
    } catch {
      /* ignore quota */
    }
  }, []);

  const isIos = detectIos();
  const standalone = installed || isStandaloneDisplay();
  const canInstall = !standalone && !!deferred;
  const showHint = !standalone && !dismissed && (canInstall || isIos);

  return { canInstall, install, dismiss, installed: standalone, isIos, showHint };
}
