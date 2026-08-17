import { useEffect, useState } from 'react';
import { AlertTriangle, WifiOff } from '../constants/icons';

/**
 * Aviso de modo sin red. No implementa cola completa de escritura offline
 * (eso requiere sincronización offline de Firestore); sí evita confusión
 * cuando cae el Wi‑Fi del hospital.
 */
export function OfflineBanner() {
  const [online, setOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div
      className="px-4 py-2.5 bg-amber-600 text-white text-sm font-semibold flex items-center gap-2 justify-center"
      role="alert"
    >
      <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden />
      <span>
        Sin conexión a internet. Puede consultar lo ya cargado en pantalla; los guardados fallarán hasta
        recuperar red.
      </span>
      <WifiOff className="w-4 h-4 shrink-0 opacity-80" strokeWidth={1.75} aria-hidden />
    </div>
  );
}
