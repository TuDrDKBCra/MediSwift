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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pageCount, setPageCount] = useState(1);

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

  // Altura estándar de una página carta en px (8.5 x 11 in @ 96 dpi = 1056px)
  const PAGE_HEIGHT_PX = 1056;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const height = entry.contentRect.height;
        const pages = Math.max(1, Math.ceil(height / PAGE_HEIGHT_PX));
        setPageCount(pages);
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="w-full flex flex-col items-center">
      {/* Barra de control de márgenes y cuartillas */}
      {showMarginControls && (
        <div className="w-full max-w-[816px] mb-2 flex items-center justify-between px-2 py-1 bg-slate-200/80 dark:bg-slate-800/80 rounded-lg text-xs print:hidden">
          <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
            <span>📄 Hoja Tamaño Carta (8.5" × 11")</span>
            <span className="text-[11px] bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 font-bold text-[#1F4E79] dark:text-blue-300">
              {pageCount === 1 ? '1 Cuartilla' : `${pageCount} Cuartillas`}
            </span>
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

      {/* Hoja de papel blanco virtual con sombra y proporción carta */}
      <div className="relative w-full max-w-[816px] min-w-0 flex flex-col items-center">
        <div
          ref={containerRef}
          id={id}
          className={`hc-sheet relative w-full max-w-full min-w-0 overflow-x-auto bg-white text-slate-900 shadow-xl rounded-md border border-slate-300 dark:border-slate-700 transition-all ${
            MARGIN_CLASSES[activeMargin]
          } ${className}`}
          style={{
            minHeight: `${PAGE_HEIGHT_PX}px`,
          }}
        >
          {children}

          {/* Marcadores visuales de salto de página (Soft Page Breaks) */}
          {pageCount > 1 &&
            Array.from({ length: pageCount - 1 }).map((_, idx) => {
              const topPos = (idx + 1) * PAGE_HEIGHT_PX;
              return (
                <div
                  key={idx}
                  className="absolute left-0 right-0 pointer-events-none print:hidden flex items-center justify-center z-10"
                  style={{ top: `${topPos}px` }}
                >
                  <div className="w-full flex items-center gap-2 px-4 py-1 bg-amber-50/90 text-amber-800 border-y border-dashed border-amber-400 text-[10.5px] font-bold shadow-xs">
                    <span>✂️</span>
                    <span className="tracking-wide uppercase">
                      Límite de cuartilla · Fin de Página {idx + 1} / Inicio de Página {idx + 2}
                    </span>
                    <span className="ml-auto text-[9.5px] font-mono text-amber-700">
                      Margen: {activeMargin}
                    </span>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
