import { useState, useEffect, type ReactNode } from 'react';
import { FileText, Smartphone, Tablet } from 'lucide-react';
import { useDeviceProfile } from '../../hooks/useDeviceProfile';
import { tenantService } from '../../services/tenantService';
import { idbGetSetting, idbSetSetting } from '../../services/persistentSettingsService';

export type LetterMargin = 'compacto' | 'normal' | 'amplio';

interface Props {
  children: ReactNode;
  id?: string;
  margin?: LetterMargin;
  onChangeMargin?: (m: LetterMargin) => void;
  className?: string;
  showMarginControls?: boolean;
}

const MARGIN_CLASSES: Record<LetterMargin, string> = {
  compacto: 'p-2 sm:p-4 md:p-5',   // ~8mm - 12mm
  normal: 'p-3 sm:p-5 md:p-8',     // ~12mm - 20mm
  amplio: 'p-4 sm:p-8 md:p-11',    // ~15mm - 25mm
};

/**
 * LetterSheetCanvas — Lienzo de Papel Blanco Tamaño Carta Proporcional
 * Proporción 8.5 x 11 pulgadas (816px x 1056px estándar a 96 DPI).
 * En Móvil y Tablet activa automáticamente el modo táctil adaptable sin alterar la impresión tamaño carta.
 */
export function LetterSheetCanvas({
  children,
  id = 'print-area',
  margin: controlledMargin,
  onChangeMargin,
  className = '',
  showMarginControls = true,
}: Props) {
  const device = useDeviceProfile();
  const [internalMargin, setInternalMargin] = useState<LetterMargin>(() => {
    try {
      const tid = tenantService.getActiveTenant().id;
      const scoped = localStorage.getItem(`mediswift_letter_margin:${tid}`) as LetterMargin;
      if (scoped) return scoped;
      return (localStorage.getItem('mediswift_letter_margin') as LetterMargin) || 'normal';
    } catch {
      return 'normal';
    }
  });

  // Rehidratar desde IndexedDB y reaccionar al cambio de sede
  useEffect(() => {
    let active = true;
    const tid = tenantService.getActiveTenant().id;
    void idbGetSetting<LetterMargin>(`mediswift_letter_margin:${tid}`).then((val) => {
      if (active && val && (val === 'compacto' || val === 'normal' || val === 'amplio')) {
        setInternalMargin(val);
      }
    });

    const handleTenantSwitch = () => {
      const newTid = tenantService.getActiveTenant().id;
      const scoped = (localStorage.getItem(`mediswift_letter_margin:${newTid}`) as LetterMargin) || 'normal';
      setInternalMargin(scoped);
      void idbGetSetting<LetterMargin>(`mediswift_letter_margin:${newTid}`).then((val) => {
        if (val && (val === 'compacto' || val === 'normal' || val === 'amplio')) {
          setInternalMargin(val);
        }
      });
    };

    window.addEventListener('mediswift_tenant_changed', handleTenantSwitch);
    return () => {
      active = false;
      window.removeEventListener('mediswift_tenant_changed', handleTenantSwitch);
    };
  }, []);

  // En móvil o tablet vertical, usar vista táctil cómoda por defecto (con opción de previsualizar hoja carta exacta)
  const [forceLetterPreview, setForceLetterPreview] = useState(false);
  const isTouchAdaptive = (device.isMobile || (device.isTablet && device.orientation === 'portrait')) && !forceLetterPreview;

  const activeMargin = controlledMargin || internalMargin;

  const handleMarginChange = (m: LetterMargin) => {
    if (onChangeMargin) {
      onChangeMargin(m);
    } else {
      setInternalMargin(m);
      try {
        const tid = tenantService.getActiveTenant().id;
        localStorage.setItem(`mediswift_letter_margin:${tid}`, m);
        localStorage.setItem('mediswift_letter_margin', m);
        void idbSetSetting(`mediswift_letter_margin:${tid}`, m);
      } catch {}
    }
  };

  return (
    <div className="w-full flex flex-col items-center">
      {/* Barra de control de márgenes y adaptación móvil/tablet */}
      {showMarginControls && (
        <div className="w-full max-w-6xl xl:max-w-7xl mb-2 flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-200/80 dark:bg-slate-800/80 rounded-lg text-xs print:hidden">
          <div className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
            <FileText className="w-3.5 h-3.5 text-[#1F4E79] dark:text-blue-400" />
            <span>Hoja Clínica Blanca</span>
            {(device.isMobile || device.isTablet) && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-mdc-blue/15 text-mdc-blue dark:bg-teal-500/20 dark:text-teal-300">
                {device.isMobile ? (
                  <>
                    <Smartphone className="w-3 h-3" />
                    <span>Adaptada a Móvil</span>
                  </>
                ) : (
                  <>
                    <Tablet className="w-3 h-3" />
                    <span>Adaptada a Tablet</span>
                  </>
                )}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {(device.isMobile || (device.isTablet && device.orientation === 'portrait')) && (
              <button
                type="button"
                onClick={() => setForceLetterPreview((v) => !v)}
                className="px-2.5 py-1 rounded-md text-[11px] font-bold transition bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 shadow-2xs"
              >
                {forceLetterPreview ? 'Volver a Captura Táctil' : 'Ver Hoja Carta'}
              </button>
            )}
            <span className="text-[11px] text-slate-500 mr-1 hidden sm:inline">Margen:</span>
            {(['compacto', 'normal', 'amplio'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleMarginChange(m)}
                className={`px-2 py-0.5 rounded text-[11px] font-bold transition capitalize ${
                  activeMargin === m
                    ? 'bg-mdc-blue text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Hoja de papel blanco virtual con sombra */}
      <div className="relative w-full max-w-6xl xl:max-w-7xl min-w-0 flex flex-col items-center">
        <div
          id={id}
          className={`hc-sheet relative w-full max-w-full min-w-0 overflow-x-auto bg-white text-slate-900 shadow-xl rounded-md border border-slate-300 dark:border-slate-700 transition-all ${
            isTouchAdaptive ? 'hc-touch-adaptive p-3 sm:p-5' : MARGIN_CLASSES[activeMargin]
          } ${className}`}
          style={{
            minHeight: 'auto',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

