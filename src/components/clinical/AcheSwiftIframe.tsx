import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
  useImperativeHandle,
  forwardRef,
} from 'react';
import type { Patient, Theme } from '../../types';
import { Loader2 } from '../../constants/icons';

export interface AcheSwiftIframeProps {
  patient: Patient;
  className?: string;
  theme?: Theme | 'light' | 'dark' | 'auto';
  readOnly?: boolean;
  onHeightChange?: (height: number) => void;
}

export interface AcheSwiftIframeHandle {
  scrollToSection: (sectionId: string) => boolean;
  getSectionElement: (sectionId: string) => HTMLElement | null;
  getIframeElement: () => HTMLIFrameElement | null;
  getContentDocument: () => Document | null;
  highlightSection: (el: HTMLElement) => void;
  syncHeight: () => void;
  refreshHeight: () => void;
}

/** Diccionario integral de equivalencias entre el Riel de MediSwift y los selectores del DOM de AcheSwift */
export const ACHE_SWIFT_SECTION_MAP: Record<string, { primaryId: string; fallbacks: string[] }> = {
  'sec-identificacion': { primaryId: 'as_sec_ficha', fallbacks: ['#as_sec_ficha', '#ficha_paciente', '#print-area'] },
  'sec-motivo': { primaryId: 'as_sec_motivo', fallbacks: ['#as_sec_motivo', 'textarea[name="motivo"]'] },
  'sec-padecimiento': { primaryId: 'as_sec_padecimiento', fallbacks: ['#as_sec_padecimiento', 'textarea[name="padecimiento"]', '#as_sec_motivo'] },
  'sec-ahf': { primaryId: 'as_sec_antecedentes', fallbacks: ['#as_sec_antecedentes', '#as_sec_ahf', 'input[name="ahf_dm"]'] },
  'sec-apnp': { primaryId: 'as_sec_apnp', fallbacks: ['#as_sec_apnp', 'input[name="apnp_higiene"]', '#as_sec_antecedentes'] },
  'sec-app': { primaryId: 'as_sec_app', fallbacks: ['#as_sec_app', 'input[name="app_cirugias"]', 'input[name="app_alergias"]', '#as_sec_antecedentes'] },
  'sec-alergias': { primaryId: 'as_sec_app', fallbacks: ['input[name="app_alergias"]', '#as_sec_app'] },
  'sec-ago': { primaryId: 'sec_go_block', fallbacks: ['#sec_go_block', '#as_sec_ago', 'input[name="go_menarca"]'] },
  'sec-pediatria': { primaryId: 'as_sec_pediatria', fallbacks: ['#as_sec_pediatria', '#as_sec_ficha'] },
  'sec-ipas': { primaryId: 'as_sec_ipas', fallbacks: ['#as_sec_ipas', 'textarea[name="dig_det"]', '.row-sys'] },
  'sec-exploracion': { primaryId: 'as_sec_ef', fallbacks: ['#as_sec_ef', '#as_sec_signos', 'textarea[name="habitus"]'] },
  'sec-ef': { primaryId: 'as_sec_ef', fallbacks: ['#as_sec_ef', '#as_sec_signos', 'textarea[name="habitus"]'] },
  'sec-somatometria': { primaryId: 'as_sec_signos', fallbacks: ['#as_sec_signos', 'input[name="peso"]', '#as_sec_ef'] },
  'sec-signos': { primaryId: 'as_sec_signos', fallbacks: ['#as_sec_signos', 'input[name="peso"]', '#as_sec_ef'] },
  'sec-gabinete': { primaryId: 'as_sec_estudios', fallbacks: ['#as_sec_estudios', 'textarea[name="estudios"]'] },
  'sec-cie10': { primaryId: 'as_sec_dx', fallbacks: ['#as_sec_dx', '#cie_search', 'textarea[name="dx"]'] },
  'sec-diagnostico': { primaryId: 'as_sec_dx', fallbacks: ['#as_sec_dx', 'textarea[name="dx"]'] },
  'sec-dx': { primaryId: 'as_sec_dx', fallbacks: ['#as_sec_dx', 'textarea[name="dx"]'] },
  'sec-plan': { primaryId: 'as_sec_plan', fallbacks: ['#as_sec_plan', 'textarea[name="plan"]', '.prognostico-box'] },
  'sec-pronostico-plan': { primaryId: 'as_sec_plan', fallbacks: ['#as_sec_plan', 'textarea[name="plan"]', '.prognostico-box'] },
  'sec-firma': { primaryId: 'as_sec_firma', fallbacks: ['#as_sec_firma', '.firma-box', '.med-firmante-wrap'] },
};

export const AcheSwiftIframe = forwardRef<AcheSwiftIframeHandle, AcheSwiftIframeProps>(
  function AcheSwiftIframe({ patient, className = '', theme: _theme, readOnly: _readOnly, onHeightChange }, ref) {
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const [iframeHeight, setIframeHeight] = useState<number>(2200);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const lastHeightRef = useRef<number>(2200);
    const resizeObserverRef = useRef<ResizeObserver | null>(null);

    // 1. URL con parámetros estándar para activación inmediata en bootstrap: doc=hc, embed=1, folio y nombre
    const iframeSrc = useMemo(() => {
      const folio = encodeURIComponent(patient.id || '');
      const nombre = encodeURIComponent(patient.nombre || '');
      return `/ache-swift-his/index.html?doc=hc&embed=1&folio=${folio}&nombre=${nombre}`;
    }, [patient.id]);

    // 2. Sincronización continua de paciente con el iframe
    const syncPatient = useCallback(() => {
      if (!iframeRef.current?.contentWindow) return;
      const iframeWindow = iframeRef.current.contentWindow;

      const payload = {
        id: patient.id,
        folio: patient.id,
        nombre: patient.nombre,
        edad: patient.edad,
        sexo: patient.sexo,
        fechaNacimiento: patient.fechaNacimiento,
        data: patient.data || {},
      };

      iframeWindow.postMessage(
        {
          type: 'MEDISWIFT_PATIENT_UPDATED',
          payload,
        },
        '*'
      );

      iframeWindow.postMessage(
        {
          type: 'ACHE_SWIFT_SET_DOC_TIPO',
          value: 'doc_hc',
        },
        '*'
      );
    }, [patient]);

    // 3. Medición y actualización fluida de la altura sin loops ni jitter
    const measureAndSetHeight = useCallback(() => {
      const iframe = iframeRef.current;
      if (!iframe) return;

      try {
        const doc = iframe.contentDocument;
        if (!doc) return;

        const printArea = doc.getElementById('print-area');
        let targetHeight = 0;

        if (printArea) {
          const rect = printArea.getBoundingClientRect();
          const win = doc.defaultView || window;
          const style = win.getComputedStyle(printArea);
          const marginTop = parseFloat(style.marginTop || '0') || 0;
          const marginBottom = parseFloat(style.marginBottom || '0') || 0;
          const baseHeight = Math.max(
            printArea.offsetHeight,
            printArea.scrollHeight,
            Math.ceil(rect.height)
          );
          targetHeight = Math.ceil(baseHeight + marginTop + marginBottom + 32);
        } else if (doc.body) {
          targetHeight = Math.ceil(doc.body.scrollHeight + 32);
        }

        // Histéresis de 4px para evitar re-renderizados innecesarios y bucles de expansión
        if (targetHeight > 400 && Math.abs(targetHeight - lastHeightRef.current) >= 4) {
          lastHeightRef.current = targetHeight;
          setIframeHeight(targetHeight);
          onHeightChange?.(targetHeight);
        }
      } catch (err) {
        console.warn('[AcheSwiftIframe] Error al medir altura del iframe:', err);
      }
    }, [onHeightChange]);

    // 4. Inyección de estilos de defensa en profundidad
    const injectDefenseStyles = useCallback((doc: Document) => {
      try {
        const STYLE_ID = 'mediswift-embed-defense-styles';
        let styleEl = doc.getElementById(STYLE_ID) as HTMLStyleElement | null;
        if (!styleEl) {
          styleEl = doc.createElement('style');
          styleEl.id = STYLE_ID;
          doc.head.appendChild(styleEl);
        }

        styleEl.textContent = `
          /* 1. Supresión total de elementos redundantes legacy */
          #his_patient_bar,
          .app-left-rail,
          .his-patient-bar,
          .lr-rail-toggle,
          .lr-brand,
          .lr-nav,
          #doc_sidebar,
          .doc-sidebar,
          .sb-panel-head,
          #btn_rail_reopen,
          .rail-reopen-fab,
          #doc_context_bar,
          .doc-context-bar,
          #as_clinical_quick_nav,
          .as-clinical-quick-nav,
          #tools_rail_open,
          .tools-rail-open,
          #fab_quick,
          .fab-quick,
          #historial_panel,
          #recepcion_panel,
          #config_panel,
          #papelera_panel,
          #cmd_palette,
          #hospital_security_gate_modal,
          [id*="hospital_security_gate"],
          [id*="hospital_access_pin"],
          #his_work_panel,
          .his-work-panel,
          [data-menu-section="pendientes"],
          #toast,
          .toast,
          .readonly-banner,
          #readonly_banner,
          .prefill-banner,
          #prefill_banner,
          .resumen-dual-panel,
          #resumen_dual_panel,
          header,
          header.toolbar,
          .toolbar,
          .top-nav-return-bar,
          .skip-link {
            display: none !important;
            visibility: hidden !important;
            height: 0 !important;
            min-height: 0 !important;
            max-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            opacity: 0 !important;
            pointer-events: none !important;
            overflow: hidden !important;
          }

          /* 2. Reset estructural: eliminar los 508px de espacio muerto del layout */
          html, body {
            background: transparent !important;
            background-color: transparent !important;
            overflow: hidden !important;
            overflow-x: hidden !important;
            overflow-y: hidden !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          .app-shell,
          #app_shell,
          body.app-view-documento .app-shell,
          body.app-view-documento.tools-collapsed .app-shell,
          body .app-shell {
            display: block !important;
            grid-template-columns: 1fr !important;
            grid-template-rows: auto !important;
            margin: 0 !important;
            margin-left: 0 !important;
            margin-right: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            min-width: 0 !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            box-sizing: border-box !important;
            transition: none !important;
          }

          .app-main,
          #app_main,
          body.app-view-documento .app-main,
          body .app-main {
            display: block !important;
            position: static !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            overflow: visible !important;
            overflow-x: hidden !important;
            overflow-y: visible !important;
            background: transparent !important;
            overscroll-behavior: auto !important;
          }

          .wrap,
          .app-main .wrap,
          body.app-view-documento .wrap,
          body .wrap {
            display: block !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 auto !important;
            padding: 0 !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            overflow: visible !important;
            background: transparent !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
          }

          /* 3. Hoja clínica #print-area con diseño LetterSheetCanvas oficial */
          #print-area {
            display: block !important;
            width: 100% !important;
            max-width: 816px !important;
            min-height: 1056px !important;
            margin: 16px auto 32px !important;
            padding: 24px 32px 36px !important;
            background: #ffffff !important;
            color: #0f172a !important;
            border-radius: 6px !important;
            box-shadow: 0 4px 24px -2px rgba(15, 23, 42, 0.12), 0 2px 6px -1px rgba(15, 23, 42, 0.08) !important;
            border: 1px solid #cbd5e1 !important;
            box-sizing: border-box !important;
          }

          @media (max-width: 860px) {
            #print-area {
              max-width: 100% !important;
              margin: 8px auto 16px !important;
              padding: 16px 12px 24px !important;
              border-radius: 4px !important;
              box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08) !important;
            }
          }

          /* 4. Supresión total de barras de desplazamiento internas */
          html::-webkit-scrollbar,
          body::-webkit-scrollbar,
          *::-webkit-scrollbar {
            display: none !important;
            width: 0 !important;
            height: 0 !important;
          }

          html, body, * {
            -ms-overflow-style: none !important;
            scrollbar-width: none !important;
          }
        `;
      } catch (err) {
        console.warn('[AcheSwiftIframe] Fallback injection warning:', err);
      }
    }, []);

    // 5. Manejador onLoad del iframe
    const handleIframeLoad = useCallback(() => {
      setIsLoading(false);
      const iframe = iframeRef.current;
      if (!iframe) return;

      const doc = iframe.contentDocument;
      const win = iframe.contentWindow;
      if (!doc || !win) return;

      // Inyectar estilos de defensa profunda
      injectDefenseStyles(doc);

      // Sincronizar paciente
      syncPatient();

      // Configurar ResizeObserver en #print-area (o body)
      if (resizeObserverRef.current) {
        resizeObserverRef.current.disconnect();
      }

      const printArea = doc.getElementById('print-area');
      const targetElement = printArea || doc.body;

      if (targetElement) {
        const ObserverClass = (win as unknown as { ResizeObserver?: typeof ResizeObserver })?.ResizeObserver || window.ResizeObserver;
        if (ObserverClass) {
          const ro = new ObserverClass(() => {
            measureAndSetHeight();
          });
          ro.observe(targetElement);
          if (printArea && doc.body && printArea !== doc.body) {
            ro.observe(doc.body);
          }
          resizeObserverRef.current = ro;
        }
      }

      // Medir altura inicial
      measureAndSetHeight();

      // Escuchar cambios de redimensionamiento
      win.addEventListener('resize', measureAndSetHeight);
    }, [injectDefenseStyles, measureAndSetHeight, syncPatient]);

    // 6. Limpieza al desmontar
    useEffect(() => {
      return () => {
        if (resizeObserverRef.current) {
          resizeObserverRef.current.disconnect();
        }
      };
    }, []);

    // 7. Sincronizar datos del paciente cuando cambian props sin recargar iframe
    useEffect(() => {
      syncPatient();
    }, [syncPatient]);

    // 8. Escuchar eventos postMessage (guardado y sincronización de altura)
    useEffect(() => {
      const handleMessage = async (event: MessageEvent) => {
        if (!event.data || typeof event.data !== 'object' || !event.data.type) return;

        if (event.data.type === 'ACHE_SWIFT_DATA_SAVED') {
          try {
            const { doc, setDoc } = await import('firebase/firestore');
            const { db } = await import('../../lib/firebase');
            const patientId = event.data.patientId || patient.id;
            if (!patientId) return;

            await setDoc(
              doc(db, 'hc_pacientes_global', patientId),
              {
                data: event.data.payload,
                updatedAt: new Date().toISOString(),
              },
              { merge: true }
            );
          } catch (error) {
            console.error('[AcheSwiftIframe] Error al guardar datos en Firebase:', error);
          }
        }

        if (event.data.type === 'ACHE_SWIFT_HEIGHT_SYNC' && typeof event.data.height === 'number') {
          const nextHeight = Math.max(event.data.height, 400);
          if (Math.abs(nextHeight - lastHeightRef.current) >= 4) {
            lastHeightRef.current = nextHeight;
            setIframeHeight(nextHeight);
            onHeightChange?.(nextHeight);
          }
        }
      };

      window.addEventListener('message', handleMessage);
      return () => window.removeEventListener('message', handleMessage);
    }, [patient.id, onHeightChange]);

    // 9. Búsqueda de elemento de sección dentro del documento del iframe
    const getSectionElement = useCallback((sectionId: string): HTMLElement | null => {
      try {
        const doc = iframeRef.current?.contentDocument;
        if (!doc) return null;

        const mapping = ACHE_SWIFT_SECTION_MAP[sectionId];
        if (mapping) {
          const byPrimary = doc.getElementById(mapping.primaryId);
          if (byPrimary) return byPrimary;

          for (const fallback of mapping.fallbacks) {
            const el = doc.querySelector(fallback);
            if (el) return el as HTMLElement;
          }
        }

        const direct = doc.getElementById(sectionId);
        if (direct) return direct;

        return null;
      } catch {
        return null;
      }
    }, []);

    // 10. Resaltado temporal suave (pulse) para la sección navegada
    const highlightSection = useCallback((el: HTMLElement) => {
      try {
        const prevTransition = el.style.transition;
        const prevBg = el.style.backgroundColor;
        const prevBoxShadow = el.style.boxShadow;
        el.style.transition = 'background-color 0.3s ease, box-shadow 0.3s ease';
        el.style.backgroundColor = 'rgba(254, 240, 138, 0.45)';
        el.style.boxShadow = '0 0 0 3px rgba(250, 204, 21, 0.5)';
        setTimeout(() => {
          try {
            el.style.backgroundColor = prevBg;
            el.style.boxShadow = prevBoxShadow;
            setTimeout(() => {
              el.style.transition = prevTransition;
            }, 300);
          } catch {}
        }, 1200);
      } catch (e) {
        console.warn('[AcheSwiftIframe] highlightSection error:', e);
      }
    }, []);

    // 11. Exponer métodos imperativos mediante ref
    useImperativeHandle(
      ref,
      () => ({
        scrollToSection: (sectionId: string) => {
          try {
            const el = getSectionElement(sectionId);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'start' });
              highlightSection(el);
              return true;
            }
            return false;
          } catch {
            return false;
          }
        },
        getSectionElement,
        getIframeElement: () => iframeRef.current,
        getContentDocument: () => iframeRef.current?.contentDocument || null,
        highlightSection,
        syncHeight: measureAndSetHeight,
        refreshHeight: measureAndSetHeight,
      }),
      [getSectionElement, highlightSection, measureAndSetHeight]
    );

    return (
      <div
        className={`w-full relative bg-transparent transition-[height] duration-150 ease-out ${className}`}
        style={{ minHeight: `${iframeHeight}px`, height: `${iframeHeight}px` }}
      >
        {isLoading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/70 dark:bg-slate-900/70 backdrop-blur-xs z-10 rounded-xl transition-opacity">
            <Loader2 className="w-8 h-8 text-[#1F4E79] dark:text-cyan-400 animate-spin mb-2" />
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Cargando Historia Clínica AcheSwift...
            </span>
          </div>
        )}
        <iframe
          ref={iframeRef}
          src={iframeSrc}
          onLoad={handleIframeLoad}
          scrolling="no"
          className="w-full block border-0 bg-transparent"
          style={{ minHeight: `${iframeHeight}px`, height: `${iframeHeight}px`, overflow: 'hidden' }}
          title="Ache-Swift Historia Clínica"
        />
      </div>
    );
  }
);
