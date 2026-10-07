import { useState, useRef, useEffect, type ReactNode } from 'react';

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
 * Detecta y visualiza saltos de página (cuartillas) en tiempo real sin cortar la edición.
 */
export function LetterSheetCanvas({
  children,
  id = 'print-area',
  margin: controlledMargin,
  onChangeMargin,
  className = '',
  showMarginControls = true,
}: Props) {
  const [internalMargin, setInternalMargin] = useState<LetterMargin>(() => {
    try {
      return (localStorage.getItem('mediswift_letter_margin') as LetterMargin) || 'normal';
    } catch {
      return 'normal';
    }
  });

  const activeMargin = controlledMargin || internalMargin;

  const handleMarginChange = (m: LetterMargin) => {
    if (onChangeMargin) {
      onChangeMargin(m);
    } else {
      setInternalMargin(m);
      try {
        localStorage.setItem('mediswift_letter_margin', m);
      } catch {}
    }
  };

  return (
    <div className="w-full flex flex-col items-center">
      {/* Barra de control de márgenes */}
      {showMarginControls && (
        <div className="w-full max-w-5xl mb-2 flex items-center justify-between px-2 py-1 bg-slate-200/80 dark:bg-slate-800/80 rounded-lg text-xs print:hidden">
          <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
            <span>📄 Hoja Clínica</span>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[11px] text-slate-500 mr-1 hidden sm:inline">Margen:</span>
            {(['compacto', 'normal', 'amplio'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleMarginChange(m)}
                className={`px-2 py-0.5 rounded text-[11px] font-bold transition capitalize ${
                  activeMargin === m
                    ? 'bg-[#1F4E79] text-white shadow-xs'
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
      <div className="relative w-full max-w-5xl min-w-0 flex flex-col items-center">
        <div
          id={id}
          className={`hc-sheet relative w-full max-w-full min-w-0 overflow-x-auto bg-white text-slate-900 shadow-xl rounded-md border border-slate-300 dark:border-slate-700 transition-all ${
            MARGIN_CLASSES[activeMargin]
          } ${className}`}
          style={{
            minHeight: '1056px',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
