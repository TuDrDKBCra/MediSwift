/**
 * Asistente para cargar PDF.js y renderizar páginas de PDF en elementos canvas.
 * Funciona de manera idéntica en Android, iOS, Windows, Mac y Linux sin requerir
 * soporte nativo de visualización de PDF en iframes del navegador móvil.
 */

declare global {
  interface Window {
    pdfjsLib?: any;
    'pdfjs-dist/build/pdf'?: any;
  }
}

export async function loadPdfJs(): Promise<any> {
  if (typeof window === 'undefined') return null;
  const existingLib = window.pdfjsLib || window['pdfjs-dist/build/pdf'];
  if (existingLib) {
    if (!existingLib.GlobalWorkerOptions?.workerSrc) {
      existingLib.GlobalWorkerOptions = existingLib.GlobalWorkerOptions || {};
      existingLib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.js';
    }
    return existingLib;
  }

  return new Promise((resolve, reject) => {
    const existingScript = document.querySelector('script[data-pdfjs="true"]');
    if (existingScript) {
      existingScript.addEventListener('load', () => {
        const lib = window.pdfjsLib || window['pdfjs-dist/build/pdf'];
        if (lib) {
          lib.GlobalWorkerOptions = lib.GlobalWorkerOptions || {};
          lib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.js';
          resolve(lib);
        } else {
          reject(new Error('pdfjsLib no disponible tras carga'));
        }
      });
      existingScript.addEventListener('error', (e) => reject(e));
      return;
    }

    const script = document.createElement('script');
    script.src = '/vendor/pdfjs/pdf.min.js';
    script.setAttribute('data-pdfjs', 'true');
    script.onload = () => {
      const lib = window.pdfjsLib || window['pdfjs-dist/build/pdf'];
      if (lib) {
        lib.GlobalWorkerOptions = lib.GlobalWorkerOptions || {};
        lib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.js';
        resolve(lib);
      } else {
        fallbackCdn();
      }
    };
    script.onerror = () => fallbackCdn();

    function fallbackCdn() {
      const cdn = document.createElement('script');
      cdn.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      cdn.onload = () => {
        const lib = window.pdfjsLib || window['pdfjs-dist/build/pdf'];
        if (lib) {
          lib.GlobalWorkerOptions = lib.GlobalWorkerOptions || {};
          lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
          resolve(lib);
        } else {
          reject(new Error('No se pudo inicializar pdfjsLib'));
        }
      };
      cdn.onerror = (err) => reject(err);
      document.head.appendChild(cdn);
    }

    document.head.appendChild(script);
  });
}

export interface RenderPdfOptions {
  scale?: number;
  onPageCount?: (total: number) => void;
  onPageRendered?: (pageNum: number, total: number) => void;
}

export async function renderPdfToContainer(
  source: Uint8Array | ArrayBuffer | string,
  container: HTMLElement,
  options?: RenderPdfOptions
): Promise<number> {
  const pdfjs = await loadPdfJs();
  if (!pdfjs) throw new Error('PDF.js no está disponible');

  const loadingTask = pdfjs.getDocument(
    typeof source === 'string' ? source : { data: source }
  );
  const pdf = await loadingTask.promise;
  const total = pdf.numPages;
  options?.onPageCount?.(total);

  container.innerHTML = '';
  const scale = options?.scale ?? 1.25;
  const dpr = window.devicePixelRatio || 1;

  for (let pageNum = 1; pageNum <= total; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale });

    const card = document.createElement('div');
    card.className = 'pdf-page-card';
    card.setAttribute('data-page-num', String(pageNum));
    card.style.cssText =
      'margin:0 auto 16px;box-shadow:0 6px 20px rgba(0,0,0,0.35);border-radius:4px;overflow:hidden;background:#fff;max-width:100%;display:flex;justify-content:center;';

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    canvas.width = Math.floor(viewport.width * dpr);
    canvas.height = Math.floor(viewport.height * dpr);
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;
    canvas.style.maxWidth = '100%';
    canvas.style.height = 'auto';
    canvas.style.display = 'block';

    await page.render({
      canvasContext: ctx,
      viewport: page.getViewport({ scale: scale * dpr }),
    }).promise;

    card.appendChild(canvas);
    container.appendChild(card);
    options?.onPageRendered?.(pageNum, total);
  }

  return total;
}
