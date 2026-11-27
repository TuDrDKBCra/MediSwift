/**
 * Vista previa en pestaña nueva antes de descargar al equipo.
 * PDF e imágenes se muestran embebidos; Word/Excel ofrecen descarga manual.
 *
 * Importante: la página de vista previa se abre como blob: (mismo origen)
 * y no como about:blank, para que el enlace de descarga del archivo no se
 * corrompa (problema típico de descargar un blob desde about:blank).
 */

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Nombre de archivo seguro para el atributo download (evita comillas / path). */
function safeDownloadName(filename: string): string {
  return filename.replace(/[/\\?%*:|"<>]/g, '_').replace(/\s+/g, ' ').trim() || 'documento';
}

function forceDownload(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = safeDownloadName(filename);
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export type PreviewKind = 'pdf' | 'image' | 'office' | 'other';

function detectKind(filename: string, mime?: string): PreviewKind {
  const name = filename.toLowerCase();
  const type = (mime || '').toLowerCase();
  if (name.endsWith('.pdf') || type.includes('pdf')) return 'pdf';
  if (
    type.startsWith('image/') ||
    /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(name)
  ) {
    return 'image';
  }
  if (
    /\.(docx?|xlsx?|pptx?|odt|ods)$/i.test(name) ||
    type.includes('word') ||
    type.includes('sheet') ||
    type.includes('spreadsheet') ||
    type.includes('officedocument')
  ) {
    return 'office';
  }
  return 'other';
}

export interface OpenFilePreviewOptions {
  blob: Blob;
  filename: string;
  /** Título de la pestaña / encabezado */
  title?: string;
  /** Si true y el popup está bloqueado, fuerza descarga (default true) */
  fallbackDownload?: boolean;
}

/**
 * Abre una pestaña con vista previa del archivo y botón «Descargar al equipo».
 * No descarga automáticamente salvo que el navegador bloquee la pestaña.
 */
export function openFilePreview(opts: OpenFilePreviewOptions): Window | null {
  const { blob, filename, title, fallbackDownload = true } = opts;
  const kind = detectKind(filename, blob.type);
  const displayTitle = title || filename;
  const dlName = safeDownloadName(filename);

  // Asegurar MIME correcto en Word/Excel (algunos generadores no lo ponen)
  const typedBlob =
    blob.type && blob.type !== 'application/octet-stream'
      ? blob
      : new Blob([blob], {
          type:
            kind === 'pdf'
              ? 'application/pdf'
              : kind === 'office' && dlName.toLowerCase().endsWith('.docx')
                ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                : kind === 'office' && dlName.toLowerCase().endsWith('.xlsx')
                  ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                  : blob.type || 'application/octet-stream',
        });

  const fileUrl = URL.createObjectURL(typedBlob);

  const bodyPreview =
    kind === 'pdf'
      ? `<div class="pdf-viewer">
          <div class="pdf-ctrls">
            <span>Página <strong id="curPage">1</strong> de <strong id="numPages">-</strong></span>
            <button type="button" class="ctrl-btn" id="zoomOut" title="Reducir vista">－</button>
            <span id="zoomVal" style="min-width:44px;text-align:center;font-weight:bold;">100%</span>
            <button type="button" class="ctrl-btn" id="zoomIn" title="Aumentar vista">＋</button>
            <button type="button" class="ctrl-btn" id="zoomFit" title="Ajustar al ancho de la pantalla">Ajustar</button>
          </div>
          <div class="pdf-pages-container" id="pdfContainer">
            <div class="loading-box" id="pdfLoader">
              <div class="spinner"></div>
              <p>Generando vista nítida del documento...</p>
            </div>
          </div>
          <iframe id="fallbackFrame" class="frame" src="${fileUrl}" style="display:none;" title="Vista previa PDF"></iframe>
        </div>`
      : kind === 'image'
        ? `<div class="center"><img src="${fileUrl}" alt="${escapeHtml(filename)}" /></div>`
        : kind === 'office'
          ? `<div class="center card">
              <div class="icon" aria-hidden="true">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" style="margin:0 auto;">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                  <line x1="16" y1="13" x2="8" y2="13"/>
                  <line x1="16" y1="17" x2="8" y2="17"/>
                </svg>
              </div>
              <h2>${escapeHtml(filename)}</h2>
              <p>Los archivos de Word/Excel no se previsualizan en el navegador.</p>
              <p class="hint">Pulse <strong>Descargar al equipo</strong> y ábralo con Microsoft Word u otra app compatible.</p>
            </div>`
          : `<div class="center card">
              <h2>${escapeHtml(filename)}</h2>
              <p>Vista previa no disponible para este tipo de archivo.</p>
              <p class="hint">Use <strong>Descargar al equipo</strong> para guardarlo.</p>
            </div>`;

  // Página de vista previa como blob: del mismo origen (no about:blank)
  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=2" />
  <title>${escapeHtml(filename.replace(/\.[a-zA-Z0-9]+$/, '') || displayTitle)}</title>
  <style>
    * { box-sizing: border-box; }
    html, body { margin: 0; height: 100%; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: #0f172a; color: #e2e8f0; }
    .bar {
      display: flex; flex-wrap: wrap; align-items: center; gap: 10px;
      padding: 10px 16px; background: #1e293b; border-bottom: 1px solid #334155;
      position: sticky; top: 0; z-index: 20;
    }
    .bar .title { flex: 1; min-width: 160px; font-size: 14px; font-weight: 600; color: #f8fafc; }
    .bar .meta { font-size: 12px; color: #94a3b8; }
    .btn {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 8px 14px; border-radius: 8px; border: none; cursor: pointer;
      font-size: 13px; font-weight: 600; text-decoration: none;
    }
    .btn-primary { background: #059669; color: #fff; }
    .btn-primary:hover { background: #047857; }
    .btn-ghost { background: #334155; color: #e2e8f0; }
    .btn-ghost:hover { background: #475569; }
    .frame { width: 100%; height: calc(100vh - 52px); border: 0; background: #525659; }
    .center { display: flex; align-items: center; justify-content: center; min-height: calc(100vh - 52px); padding: 24px; }
    .center img { max-width: 100%; max-height: calc(100vh - 100px); border-radius: 8px; box-shadow: 0 8px 32px rgba(0,0,0,.4); }
    .card { max-width: 480px; text-align: center; background: #1e293b; padding: 32px 28px; border-radius: 16px; border: 1px solid #334155; }
    .card h2 { margin: 0 0 12px; font-size: 16px; word-break: break-all; }
    .card p { margin: 8px 0; font-size: 14px; color: #cbd5e1; line-height: 1.5; }
    .card .hint { color: #94a3b8; font-size: 13px; }
    .card .icon { font-size: 40px; margin: 0 0 8px; }

    /* Estilos del visor nativo con PDF.js */
    .pdf-viewer {
      display: flex; flex-direction: column; height: calc(100vh - 52px); background: #334155; overflow: hidden;
    }
    .pdf-ctrls {
      display: flex; align-items: center; justify-content: center; gap: 8px;
      padding: 7px 12px; background: #1e293b; border-bottom: 1px solid #475569;
      font-size: 12px; color: #cbd5e1; flex-shrink: 0; z-index: 10;
    }
    .ctrl-btn {
      background: #334155; border: 1px solid #475569; color: #fff;
      padding: 4px 10px; border-radius: 6px; cursor: pointer; font-size: 12px; font-weight: bold;
      transition: background 0.15s;
    }
    .ctrl-btn:hover { background: #475569; }
    .pdf-pages-container {
      flex: 1; overflow-y: auto; padding: 20px 10px; display: flex; flex-direction: column; align-items: center; gap: 16px; -webkit-overflow-scrolling: touch;
    }
    .pdf-page-card {
      background: #fff; box-shadow: 0 6px 24px rgba(0,0,0,0.45); border-radius: 4px; overflow: hidden; max-width: 100%; display: flex; justify-content: center;
    }
    .pdf-page-card canvas {
      display: block; max-width: 100%; height: auto;
    }
    .spinner {
      width: 36px; height: 36px; border: 4px solid #059669; border-top-color: transparent; border-radius: 50%;
      animation: spin 0.8s linear infinite; margin-bottom: 10px;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .loading-box {
      display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 300px; color: #94a3b8;
    }

    @media print {
      .bar, .pdf-ctrls, .hint, button, #dl { display: none !important; }
      body, html { background: #fff !important; height: auto !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; }
      .pdf-viewer, .pdf-pages-container { background: #fff !important; padding: 0 !important; height: auto !important; overflow: visible !important; display: block !important; }
      .pdf-page-card { box-shadow: none !important; margin: 0 0 10px 0 !important; page-break-after: always !important; display: block !important; border: none !important; }
      .pdf-page-card canvas { width: 100% !important; height: auto !important; max-width: 100% !important; }
    }
  </style>
</head>
<body>
  <div class="bar">
    <div class="title">Vista previa — ${escapeHtml(displayTitle)}</div>
    <span class="meta">${escapeHtml(filename)}</span>
    ${kind === 'pdf' ? '<button type="button" class="btn btn-ghost" id="printBtn">Imprimir</button>' : ''}
    <a class="btn btn-primary" id="dl" href="${fileUrl}" download="${escapeHtml(dlName)}">Descargar al equipo</a>
    <button type="button" class="btn btn-ghost" id="close">Cerrar</button>
  </div>
  ${bodyPreview}
  <script>
    (function () {
      var closeBtn = document.getElementById('close');
      if (closeBtn) {
        closeBtn.onclick = function () {
          try {
            if (window.opener) window.close();
            else if (window.history && window.history.length > 1) window.history.back();
            else window.close();
          } catch (e) {
            window.close();
          }
        };
      }

      var printBtn = document.getElementById('printBtn');
      if (printBtn) {
        printBtn.onclick = function () {
          window.print();
        };
      }

      ${kind === 'pdf' ? `
      // Renderizador de alta definición con PDF.js
      var fileUrl = "${fileUrl}";
      var container = document.getElementById('pdfContainer');
      var loader = document.getElementById('pdfLoader');
      var fallbackFrame = document.getElementById('fallbackFrame');
      var curPageEl = document.getElementById('curPage');
      var numPagesEl = document.getElementById('numPages');
      var zoomValEl = document.getElementById('zoomVal');
      var zoomInBtn = document.getElementById('zoomIn');
      var zoomOutBtn = document.getElementById('zoomOut');
      var zoomFitBtn = document.getElementById('zoomFit');

      var pdfDoc = null;
      var currentScale = 1.25;
      var isRendering = false;

      function showFallback() {
        if (loader) loader.style.display = 'none';
        if (fallbackFrame) fallbackFrame.style.display = 'block';
        if (container) container.style.display = 'none';
      }

      function loadScript(src, onSuccess, onError) {
        var s = document.createElement('script');
        s.src = src;
        s.onload = onSuccess;
        s.onerror = onError;
        document.head.appendChild(s);
      }

      function initPdfJs() {
        var lib = window.pdfjsLib || window['pdfjs-dist/build/pdf'];
        if (!lib) {
          showFallback();
          return;
        }
        lib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.js';

        lib.getDocument(fileUrl).promise.then(function (doc) {
          pdfDoc = doc;
          if (numPagesEl) numPagesEl.textContent = doc.numPages;
          if (loader) loader.style.display = 'none';
          renderPages();
        }).catch(function (err) {
          console.warn("Error cargando PDF con worker local, reintentando con worker CDN:", err);
          lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
          lib.getDocument(fileUrl).promise.then(function (doc) {
            pdfDoc = doc;
            if (numPagesEl) numPagesEl.textContent = doc.numPages;
          }).catch(function (cdnErr) {
            console.warn("Error cargando PDF con worker CDN, intentando en hilo principal:", cdnErr);
            lib.GlobalWorkerOptions.workerSrc = '';
            lib.getDocument(fileUrl).promise.then(function (doc) {
              pdfDoc = doc;
              if (numPagesEl) numPagesEl.textContent = doc.numPages;
              if (loader) loader.style.display = 'none';
              renderPages();
            }).catch(showFallback);
          });
        });
      }

      function renderPages() {
        if (!pdfDoc || isRendering) return;
        isRendering = true;
        container.innerHTML = '';
        var dpr = window.devicePixelRatio || 1;
        var renderPromises = [];

        for (var pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
          (function (n) {
            var p = pdfDoc.getPage(n).then(function (page) {
              var viewport = page.getViewport({ scale: currentScale });
              var card = document.createElement('div');
              card.className = 'pdf-page-card';
              card.setAttribute('data-page', n);

              var canvas = document.createElement('canvas');
              var ctx = canvas.getContext('2d');
              canvas.width = Math.floor(viewport.width * dpr);
              canvas.height = Math.floor(viewport.height * dpr);
              canvas.style.width = Math.floor(viewport.width) + 'px';
              canvas.style.height = Math.floor(viewport.height) + 'px';

              return page.render({
                canvasContext: ctx,
                viewport: page.getViewport({ scale: currentScale * dpr })
              }).promise.then(function () {
                card.appendChild(canvas);
                return { num: n, el: card };
              });
            });
            renderPromises.push(p);
          })(pageNum);
        }

        Promise.all(renderPromises).then(function (results) {
          results.sort(function (a, b) { return a.num - b.num; });
          results.forEach(function (res) { container.appendChild(res.el); });
          isRendering = false;
        }).catch(function (err) {
          console.warn("Error renderizando páginas:", err);
          isRendering = false;
        });
      }

      if (zoomInBtn) {
        zoomInBtn.onclick = function () {
          if (currentScale < 2.5) {
            currentScale += 0.25;
            if (zoomValEl) zoomValEl.textContent = Math.round(currentScale * 100 / 1.25) + '%';
            renderPages();
          }
        };
      }
      if (zoomOutBtn) {
        zoomOutBtn.onclick = function () {
          if (currentScale > 0.6) {
            currentScale -= 0.25;
            if (zoomValEl) zoomValEl.textContent = Math.round(currentScale * 100 / 1.25) + '%';
            renderPages();
          }
        };
      }
      if (zoomFitBtn) {
        zoomFitBtn.onclick = function () {
          if (!pdfDoc) return;
          var availWidth = container.clientWidth - 40;
          if (availWidth > 200) {
            pdfDoc.getPage(1).then(function (page) {
              var vp = page.getViewport({ scale: 1.0 });
              currentScale = Math.min(2.0, Math.max(0.6, availWidth / vp.width));
              if (zoomValEl) zoomValEl.textContent = Math.round(currentScale * 100 / 1.25) + '%';
              renderPages();
            });
          }
        };
      }

      if (container) {
        container.addEventListener('scroll', function () {
          var cards = container.querySelectorAll('.pdf-page-card');
          var scrollTop = container.scrollTop;
          cards.forEach(function (card) {
            if (card.offsetTop - 120 <= scrollTop) {
              var num = card.getAttribute('data-page');
              if (curPageEl && num) curPageEl.textContent = num;
            }
          });
        });
      }

      loadScript('/vendor/pdfjs/pdf.min.js', initPdfJs, function () {
        loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', initPdfJs, showFallback);
      });
      ` : ''}
    })();
  <\/script>
</body>
</html>`;

  const pageUrl = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  const win = window.open(pageUrl, '_blank');

  if (!win) {
    URL.revokeObjectURL(pageUrl);
    if (fallbackDownload) forceDownload(fileUrl, dlName);
    else URL.revokeObjectURL(fileUrl);
    return null;
  }

  const revokeAll = () => {
    try {
      URL.revokeObjectURL(fileUrl);
    } catch {
      /* ignore */
    }
    try {
      URL.revokeObjectURL(pageUrl);
    } catch {
      /* ignore */
    }
  };

  const poll = window.setInterval(() => {
    if (win.closed) {
      window.clearInterval(poll);
      // dar un margen por si la descarga aún termina
      window.setTimeout(revokeAll, 60_000);
    }
  }, 1500);

  window.setTimeout(() => {
    window.clearInterval(poll);
    revokeAll();
  }, 60 * 60 * 1000);

  return win;
}

/**
 * Descarga un recurso estático (plantilla) abriendo primero vista previa.
 */
export async function openUrlPreview(
  href: string,
  filename: string,
  title?: string,
): Promise<Window | null> {
  const res = await fetch(href);
  if (!res.ok) throw new Error(`No se pudo cargar el archivo (${res.status})`);
  const blob = await res.blob();
  return openFilePreview({ blob, filename, title });
}
