/**
 * Registra el service worker en producción y aplica actualizaciones OTA
 * automáticas desde Firebase Hosting (incluyendo dentro del APK Android)
 * sin interrumpir nunca la captura clínica activa.
 */
export function registerServiceWorker() {
  if (typeof window === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;
  if (!import.meta.env.PROD) return;

  let hadController = Boolean(navigator.serviceWorker.controller);
  let refreshing = false;
  let pendingReload = false;
  let activeReg: ServiceWorkerRegistration | null = null;

  const isUserEditingField = (): boolean => {
    const el = document.activeElement as HTMLElement | null;
    if (!el) return false;
    const tag = (el.tagName || '').toUpperCase();
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (tag === 'INPUT') {
      const inputType = ((el as HTMLInputElement).type || 'text').toLowerCase();
      return (
        inputType !== 'button' &&
        inputType !== 'submit' &&
        inputType !== 'checkbox' &&
        inputType !== 'radio'
      );
    }
    return Boolean(el.isContentEditable);
  };

  const applySafeOtaReload = () => {
    if (refreshing) return;
    if (isUserEditingField()) {
      pendingReload = true;
      return;
    }
    refreshing = true;
    pendingReload = false;
    window.location.reload();
  };

  document.addEventListener('focusout', () => {
    if (!pendingReload) return;
    window.setTimeout(() => {
      if (pendingReload && !isUserEditingField()) {
        applySafeOtaReload();
      }
    }, 1500);
  });

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) {
      hadController = true;
      window.dispatchEvent(new Event('mediswift_sw_ready'));
      return;
    }
    applySafeOtaReload();
  });

  const checkOtaUpdate = () => {
    if (activeReg) {
      activeReg.update().catch(() => {});
    }
  };

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => {
        activeReg = reg;
        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
        reg.addEventListener('updatefound', () => {
          const nextWorker = reg.installing;
          if (!nextWorker) return;
          nextWorker.addEventListener('statechange', () => {
            if (nextWorker.state === 'installed' && navigator.serviceWorker.controller) {
              nextWorker.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
      })
      .catch((err) => {
        console.warn('[MediSwift] Service worker no se registró:', err);
      });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkOtaUpdate();
      if (pendingReload && !isUserEditingField()) {
        applySafeOtaReload();
      }
    }
  });

  window.addEventListener('online', checkOtaUpdate);
  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      checkOtaUpdate();
    }
  }, 5 * 60 * 1000);
}
