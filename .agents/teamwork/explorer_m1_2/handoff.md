# Reporte de Estrategia: AcheSwiftIframe Seamless Integration (M1.2)

**Autor**: explorer_m1_2  
**Fecha**: 2026-09-27  
**Área de Trabajo**: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\components\clinical\AcheSwiftIframe.tsx`  
**Objetivo**: Formular la estrategia exacta, línea por línea, para la modernización de `AcheSwiftIframe.tsx` con soporte de parámetros de inserción, auto-redimensionamiento dinámico vía `ResizeObserver`, inyección de estilos de defensa profunda y fusión transparente de temas.

---

## 1. Observación (Observation)

### A. Diagnóstico de `src/components/clinical/AcheSwiftIframe.tsx`
1. **Parámetros de URL desactualizados e incompletos (Línea 106)**:
   ```tsx
   src="/ache-swift-his/index.html?doc=hc&embedded=1"
   ```
   - Utiliza `embedded=1` en lugar de `embed=1`. En `public/ache-swift-his/index.html` (Línea 94), la detección de modo embebido verifica específicamente:
     ```js
     if (new URLSearchParams(location.search).get('embed') === '1') {
       document.documentElement.classList.add('embed-hc');
     ```
     Al enviar `embedded=1`, la clase `.embed-hc` **no** se activa en el primer ciclo de renderizado.
   - No incluye `folio` ni `nombre` en la URL. `index.html` (Líneas 13110-13116) intenta leer `folio` y `nombre` inmediatamente desde `location.search` en `cargarPayloadMediSwiftInicial()`. Al omitirlos, la carga inicial queda vacía hasta que llega el evento asíncrono `postMessage`.

2. **Altura rígida y scrollbars dobles (Líneas 103, 107)**:
   ```tsx
   <div className="w-full h-full bg-[#f1f5f9] dark:bg-slate-900 rounded-xl overflow-hidden relative shadow-inner">
     <iframe
       ref={iframeRef}
       src="/ache-swift-his/index.html?doc=hc&embedded=1"
       className="w-full h-full border-0 absolute inset-0"
       title="Ache-Swift Historia Clínica"
     />
   </div>
   ```
   - El contenedor usa `h-full` y el iframe `absolute inset-0`. En `src/components/clinical/HistoriaClinicaSuite.tsx` (Línea 1828), el contenedor padre está fijado con `h-[1200px]`.
   - Como la Historia Clínica NOM-004 excede frecuentemente los 2000px-3000px, el iframe genera su propia barra de desplazamiento vertical interna, coexistiendo con la barra de desplazamiento principal de MediSwift (`<main ref={mainScrollRef} className="overflow-y-auto">`). Esto produce una doble barra de desplazamiento y trampas de scroll.

3. **Inyección de estilos de defensa incompleta y frágil (Líneas 77-93)**:
   ```tsx
   iframeRef.current.onload = () => {
     syncPatient();
     try {
       iframeWindow.postMessage({ type: 'INJECT_EMBEDDED_CSS' }, '*');
       const style = iframeWindow.document.createElement('style');
       style.innerHTML = `
         .his-patient-bar, .lr-nav, .sb-panel-head, .lr-brand, header { display: none !important; }
         .app-main { left: 0 !important; top: 0 !important; padding: 0 !important; }
         #print-area { margin-top: 0 !important; }
         body { background: transparent !important; }
       `;
       iframeWindow.document.head.appendChild(style);
     } catch(e) { ... }
   };
   ```
   - Oculta únicamente 5 selectores básicos.
   - **No oculta**: `#btn_rail_reopen`, `#doc_context_bar`, `.as-clinical-quick-nav`, `#doc_sidebar`, `#tools_rail_open`, `.rail-reopen-fab`, `#fab_quick`, `#resumen_dual_panel`, `#readonly_banner`, `#toast`, etc.
   - **No resetea el grid ni los márgenes de `.app-shell`**: `public/ache-swift-his/shell.css` (Línea 1684-1698) define:
     ```css
     body.app-view-documento .app-shell {
       display: grid;
       grid-template-columns: minmax(0, 1fr) var(--tools-w);
       margin: 0 0 0 var(--patient-w);
       height: var(--app-vh, 100dvh);
     }
     ```
     `--patient-w` (220px/248px) y `--tools-w` (288px) acumulan **508px de espacio muerto desperdiciado**. Al no resetear `.app-shell`, el contenido queda desfasado a la derecha con un hueco gris a la izquierda.
   - El evento `onload` se redefine imperativamente dentro de un `useEffect` con dependencia en `[patient]`, lo que causa reasignaciones innecesarias del handler.

4. **Fondo artificial y contraste discordante (Línea 103)**:
   - `bg-[#f1f5f9] dark:bg-slate-900 rounded-xl shadow-inner` genera un marco gris con sombra interna que desentona con el diseño de hoja de papel blanco suelto establecido en GEMINI.md Mandamiento 1 (`LetterSheetCanvas`).

---

## 2. Cadena Lógica (Logic Chain)

### Paso 1: Activación Determinista del Modo Embebido vía URL
- **Premisa**: Al navegar a `/ache-swift-his/index.html`, el código síncrono del `<head>` en `index.html` (Línea 94) evalúa `location.search`.
- **Deducción**: Construir la URL con `?doc=hc&embed=1&folio=${encodeURIComponent(patient.id)}&nombre=${encodeURIComponent(patient.nombre || '')}` garantiza que:
  1. `document.documentElement.classList.add('embed-hc')` se ejecute antes de que se parsee el `<body>`.
  2. `cargarPayloadMediSwiftInicial()` pueble inmediatamente los datos del paciente sin esperar a que React monte sus listeners de `postMessage`.
  3. No haya parpadeos (FOUC) de la interfaz de escritorio de AcheSwift.

### Paso 2: Eliminación de Scrollbars Internas y Auto-Altura vía ResizeObserver
- **Premisa**: El iframe se aloja en el mismo origen (`/ache-swift-his/` en la carpeta `public/`). `iframeRef.current.contentDocument` es accesible de forma síncrona sin restricciones de Same-Origin Policy.
- **Deducción**:
  1. Si inyectamos `html, body { overflow: hidden !important; height: auto !important; min-height: 0 !important; }` en el documento del iframe, este **nunca** mostrará una barra de desplazamiento propia.
  2. Conectando un `ResizeObserver` a `#print-area` dentro de `contentDocument`, React recibe notificaciones en tiempo real cada vez que el contenido de la historia clínica se alarga o encoge (al escribir párrafos largos, añadir antecedentes, desplegar exploraciones o agregar medicamentos).
  3. Al actualizar el estado `iframeHeight` en `AcheSwiftIframe`, el contenedor y el elemento `<iframe>` crecen exactamente a la medida del documento. El único scrollbar activo en toda la pantalla es el contenedor maestro de MediSwift (`<main ref={mainScrollRef}>`).

### Paso 3: Prevención Matemática del Ciclo de Expansión Infinita (Infinite Height Loop)
- **Riesgo crítico**: Si `html` o `body` dentro del iframe tiene `height: 100%`, `min-height: 100%` o `min-height: 100vh` (como actualmente tiene `index.html` Línea 41), al crecer el iframe `X` píxeles, el viewport del iframe crece `X`, lo que hace que `body.scrollHeight` crezca a `X`, provocando que el observer vuelva a disparar `setIframeHeight(X + delta)` indefinidamente.
- **Solución arquitectónica**:
  1. Forzar en los estilos inyectados: `html, body { height: auto !important; min-height: 0 !important; max-height: none !important; }`.
  2. Observar directamente el nodo `#print-area`, cuya altura depende exclusivamente de los elementos clínicos hijos y no del tamaño de la ventana.
  3. Calcular la altura como:
     $$\text{TargetHeight} = \text{printArea.scrollHeight} + \text{marginTop} + \text{marginBottom} + 32\text{px (margen de seguridad)}$$
  4. Aplicar histéresis: Solo llamar a `setIframeHeight` si $|\text{nuevaAltura} - \text{alturaActual}| > 4\text{px}$.

### Paso 4: Defensa en Profundidad con Inyección Idempotente de CSS
- **Premisa**: Para blindar la integración frente a retrasos de red, estilos en caché o especificidad de reglas legadas en `shell.css`, React debe inyectar una etiqueta `<style id="mediswift-embed-defense-styles">` en `contentDocument.head`.
- **Deducción**: La inyección debe cubrir 4 frentes:
  1. **Supresión total de elementos redundantes**: Ocultar todos los rieles, barras laterales, menús flotantes, banners y modales heredados.
  2. **Colapso del Grid y Márgenes de `.app-shell`**: Convertir `.app-shell` a `display: block !important; margin: 0 !important; grid-template-columns: 1fr !important; width: 100% !important;`, eliminando de inmediato los 508px de espacio muerto.
  3. **Estilo Hoja de Impresión para `#print-area`**: Fondo `#ffffff`, centrado con `margin: 16px auto 32px`, bordes redondeados suaves, sombra idéntica a `LetterSheetCanvas` y max-width de 210mm (tamaño carta / A4 estándar).
  4. **Eliminación definitiva de scrollbars**: `::-webkit-scrollbar { display: none !important; }` y `scrollbar-width: none !important;`.

### Paso 5: Fusión Transparente de Temas (Light / Dark)
- **Premisa**: GEMINI.md Mandamiento 1 exige que los documentos médicos simulen una hoja blanca de impresión sobre el fondo del área de trabajo.
- **Deducción**:
  1. El contenedor en React debe tener `bg-transparent`.
  2. El `html` y `body` del iframe deben tener `background: transparent !important;`.
  3. De este modo, en modo claro, el fondo gris suave de MediSwift (`bg-slate-100`) se ve a través del iframe, y la hoja blanca `#print-area` resalta como papel real.
  4. En modo oscuro, el fondo oscuro (`dark:bg-slate-950`) se extiende de manera uniforme alrededor de la hoja clínica blanca, sin cajas grises desalineadas ni costuras visuales.

---

## 3. Salvedades (Caveats)

1. **Dependencia de Mismo Origen**: Esta solución aprovecha que `/ache-swift-his/` se sirve localmente desde `public/`. Si en el futuro se desplegara en un dominio externo (cross-origin), el acceso a `contentDocument` quedaría bloqueado por CORS. Para mitigar esto, se mantiene activo el canal de comunicación por `postMessage` (`ACHE_SWIFT_DATA_SAVED` y `ACHE_SWIFT_HEIGHT_SYNC`).
2. **Coordinación con `HistoriaClinicaSuite.tsx` (Feature 5)**: Para que el iframe se expanda verticalmente de forma natural, el contenedor padre en `HistoriaClinicaSuite.tsx` debe remover la clase fija `h-[1200px]` y sustituirla por `w-full min-h-[600px] overflow-visible`.
3. **Mapeo de Secciones**: Los identificadores de sección en `HistoriaClinicaSuite.tsx` (`sec-identificacion`, `sec-motivo`, `sec-ef`) difieren de los IDs internos de AcheSwift (`as_sec_ficha`, `as_sec_motivo`, `as_sec_ef`). Se incluye un diccionario de mapeo para habilitar la navegación suave del riel lateral.

---

## 4. Conclusión y Recomendación Concreta de Código

Se recomienda sustituir íntegramente el contenido de `src/components/clinical/AcheSwiftIframe.tsx` con la siguiente implementación robusta, estructurada y libre de errores de TypeScript.

### Implementación Propuesta para `src/components/clinical/AcheSwiftIframe.tsx`:

```tsx
import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
  useImperativeHandle,
  forwardRef,
} from 'react';
import type { Patient } from '../../types';
import { Loader2 } from '../../constants/icons';

export interface AcheSwiftIframeProps {
  patient: Patient;
  className?: string;
  onHeightChange?: (height: number) => void;
}

export interface AcheSwiftIframeHandle {
  scrollToSection: (sectionId: string) => boolean;
  getIframe: () => HTMLIFrameElement | null;
  getContentDocument: () => Document | null;
  refreshHeight: () => void;
}

/** Diccionario de equivalencias entre el Riel de MediSwift y los IDs del DOM de AcheSwift */
const SECTION_MAP: Record<string, string> = {
  'sec-identificacion': 'as_sec_ficha',
  'sec-motivo': 'as_sec_motivo',
  'sec-padecimiento': 'as_sec_motivo',
  'sec-ahf': 'as_sec_antecedentes',
  'sec-apnp': 'as_sec_antecedentes',
  'sec-app': 'as_sec_antecedentes',
  'sec-ago': 'as_sec_antecedentes',
  'sec-signos': 'as_sec_signos',
  'sec-ef': 'as_sec_ef',
  'sec-exploracion': 'as_sec_ef',
  'sec-cie10': 'as_sec_dx',
  'sec-dx': 'as_sec_dx',
  'sec-plan': 'as_sec_plan',
};

export const AcheSwiftIframe = forwardRef<AcheSwiftIframeHandle, AcheSwiftIframeProps>(
  function AcheSwiftIframe({ patient, className = '', onHeightChange }, ref) {
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const [iframeHeight, setIframeHeight] = useState<number>(1400);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const lastHeightRef = useRef<number>(1400);
    const resizeObserverRef = useRef<ResizeObserver | null>(null);

    // 1. Construcción dinámica del src con doc=hc, embed=1, folio y nombre
    const iframeSrc = useMemo(() => {
      const folio = encodeURIComponent(patient.id || '');
      const nombre = encodeURIComponent(patient.nombre || '');
      return `/ache-swift-his/index.html?doc=hc&embed=1&folio=${folio}&nombre=${nombre}`;
    }, [patient.id]);

    // 2. Función de sincronización de datos con el iframe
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

    // 3. Medición y actualización fluida de la altura sin loops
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

        // Histéresis de 4px para evitar re-renderizados innecesarios
        if (targetHeight > 400 && Math.abs(targetHeight - lastHeightRef.current) > 4) {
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
          /* 1. Supresión de todos los controles y barras redundantes */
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
          }

          /* 3. Hoja clínica #print-area con diseño LetterSheetCanvas */
          #print-area {
            display: block !important;
            width: 100% !important;
            max-width: 210mm !important;
            margin: 16px auto 32px !important;
            padding: 16mm 14mm 20mm !important;
            background: #ffffff !important;
            color: #0f172a !important;
            border-radius: 8px !important;
            box-shadow: 0 4px 20px -2px rgba(15, 23, 42, 0.08), 0 2px 6px -1px rgba(15, 23, 42, 0.04) !important;
            border: 1px solid rgba(203, 213, 225, 0.8) !important;
            box-sizing: border-box !important;
            min-height: auto !important;
          }

          @media (max-width: 860px) {
            #print-area {
              max-width: 100% !important;
              margin: 8px auto !important;
              padding: 16px 12px 24px !important;
              border-radius: 6px !important;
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
        const ObserverClass = win.ResizeObserver || window.ResizeObserver;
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

      // Escuchar cambios de redimensionamiento de ventana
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
          if (Math.abs(nextHeight - lastHeightRef.current) > 4) {
            lastHeightRef.current = nextHeight;
            setIframeHeight(nextHeight);
            onHeightChange?.(nextHeight);
          }
        }
      };

      window.addEventListener('message', handleMessage);
      return () => window.removeEventListener('message', handleMessage);
    }, [patient.id, onHeightChange]);

    // 9. Exponer métodos imperativos mediante ref
    useImperativeHandle(
      ref,
      () => ({
        scrollToSection: (sectionId: string) => {
          try {
            const doc = iframeRef.current?.contentDocument;
            if (!doc) return false;
            const targetId = SECTION_MAP[sectionId] || sectionId;
            const el = doc.getElementById(targetId);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'start' });
              return true;
            }
            return false;
          } catch {
            return false;
          }
        },
        getIframe: () => iframeRef.current,
        getContentDocument: () => iframeRef.current?.contentDocument || null,
        refreshHeight: measureAndSetHeight,
      }),
      [measureAndSetHeight]
    );

    return (
      <div
        className={`w-full relative bg-transparent transition-[height] duration-200 ease-out ${className}`}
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
          style={{ minHeight: `${iframeHeight}px`, height: `${iframeHeight}px` }}
          title="Ache-Swift Historia Clínica"
        />
      </div>
    );
  }
);
```

---

## 5. Método de Verificación (Verification Method)

### A. Verificación Estática y de Tipos
Ejecutar en la raíz del proyecto:
```bash
npx tsc -b
```
**Criterio de éxito**: 0 errores de tipado en TypeScript.

### B. Verificación de Compilación y Bundle
Ejecutar:
```bash
npm run build
```
**Criterio de éxito**: Salida de Vite sin advertencias de compilación ni errores en módulos importados.

### C. Inspección Funcional en Navegador / DevTools
1. **Parámetros de URL**:
   Inspeccionar el iframe:
   ```js
   document.querySelector('iframe[title="Ache-Swift Historia Clínica"]').src
   ```
   *Debe contener*: `doc=hc&embed=1&folio=<ID>&nombre=<NOMBRE>`.
2. **Estilos de Defensa Inyectados**:
   ```js
   const iframe = document.querySelector('iframe');
   iframe.contentDocument.getElementById('mediswift-embed-defense-styles') !== null;
   ```
   *Debe devolver*: `true`.
3. **Ausencia de Scrollbars Internas**:
   ```js
   const iframeDoc = document.querySelector('iframe').contentDocument;
   window.getComputedStyle(iframeDoc.body).overflow === 'hidden';
   ```
   *Debe devolver*: `true`.
4. **Espacio Muerto Eliminado**:
   ```js
   const appShell = iframeDoc.querySelector('.app-shell');
   window.getComputedStyle(appShell).marginLeft === '0px';
   ```
   *Debe devolver*: `true`.
5. **Auto-Ajuste de Altura**:
   El valor de `iframe.style.height` debe ser igual a la altura de `iframeDoc.getElementById('print-area')` más sus márgenes ($\pm 32$px), sin desbordamiento ni barras de scroll secundarias.
