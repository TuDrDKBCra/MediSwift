/**
 * printWindowHelper.ts
 *
 * Sistema resiliente de apertura e impresión de documentos clínicos.
 * Resuelve el problema donde los navegadores, entornos PWA instalados en Windows
 * o políticas de Content-Security-Policy (CSP) bloquean popups mediante window.open().
 *
 * Cascada progresiva:
 * 1. Intenta abrir ventana emergente con dimensiones estándar de hoja.
 * 2. Si es bloqueada, intenta abrir una nueva pestaña estándar (el navegador no la restringe).
 * 3. Si ambas son bloqueadas por el sandbox de la PWA, ejecuta impresión directa mediante iframe invisible.
 */

export interface OpenPrintOptions {
  title?: string;
  width?: number;
  height?: number;
  autoPrint?: boolean;
}

/**
 * Imprime directamente el documento mediante un iframe invisible en el DOM.
 * Abre el diálogo de impresión nativo del sistema (Imprimir / Guardar como PDF)
 * sin requerir ventanas emergentes ni pestañas externas.
 */
export function printViaHiddenIframe(htmlContent: string, autoPrint = true): void {
  try {
    const existing = document.getElementById('mediswift-print-frame');
    if (existing) {
      existing.remove();
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'mediswift-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = 'none';
    iframe.style.visibility = 'hidden';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document || iframe.contentDocument;
    if (!doc) return;

    doc.open();
    doc.write(htmlContent);
    doc.close();

    const trigger = () => {
      try {
        iframe.contentWindow?.focus();
        if (autoPrint) {
          iframe.contentWindow?.print();
        }
      } catch (err) {
        console.warn('Error al invocar impresión en iframe:', err);
      }
    };

    iframe.onload = trigger;
    setTimeout(trigger, 350);

    setTimeout(() => {
      try {
        iframe.remove();
      } catch {}
    }, 120000);
  } catch (err) {
    console.error('Fallo en impresión por iframe invisible:', err);
  }
}

/**
 * Abre el documento HTML para visualización e impresión garantizada.
 */
export function openHtmlInPrintWindow(
  htmlContent: string,
  options: OpenPrintOptions = {}
): Window | null {
  const { title = 'Documento Clínico', width = 920, height = 1100, autoPrint = false } = options;

  let win: Window | null = null;

  // Intento 1: Ventana secundaria centrada (popup) con geometría de formato
  try {
    const availW = typeof window !== 'undefined' && window.screen?.availWidth ? window.screen.availWidth : 1280;
    const availH = typeof window !== 'undefined' && window.screen?.availHeight ? window.screen.availHeight : 960;
    const popW = width;
    const popH = Math.min(height, Math.max(700, availH - 60));
    const left = Math.max(0, Math.round((availW - popW) / 2));
    const top = Math.max(0, Math.round((availH - popH) / 2));
    win = window.open(
      '',
      '_blank',
      `popup=yes,width=${popW},height=${popH},left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes`
    );
  } catch {
    win = null;
  }

  // Intento 2: Nueva pestaña sin parámetros de tamaño (los navegadores permiten pestañas con mucha más libertad)
  if (!win) {
    try {
      win = window.open('', '_blank');
    } catch {
      win = null;
    }
  }

  // Si la ventana/pestaña se abrió con éxito, escribimos el documento HTML
  if (win && win.document) {
    try {
      win.document.open();
      win.document.write(htmlContent);
      win.document.close();
      try {
        win.document.title = title;
        if (win.document.documentElement) {
          win.document.documentElement.style.position = 'static';
          win.document.documentElement.style.overflow = 'auto';
          win.document.documentElement.style.height = 'auto';
        }
        if (win.document.body) {
          win.document.body.style.position = 'static';
          win.document.body.style.overflow = 'auto';
          win.document.body.style.height = 'auto';
        }
      } catch {}
      win.focus();

      if (autoPrint) {
        setTimeout(() => {
          try {
            win?.print();
          } catch {}
        }, 500);
      }
      return win;
    } catch (e) {
      console.warn('No se pudo escribir en la ventana emergente, recurriendo a iframe:', e);
    }
  }

  // Intento 3: Fallback infalible mediante iframe invisible (despliega diálogo de impresión sin error)
  printViaHiddenIframe(htmlContent, true);
  return null;
}
