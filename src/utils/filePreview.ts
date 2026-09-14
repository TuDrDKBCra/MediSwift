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
      ? `<iframe class="frame" src="${fileUrl}" title="Vista previa PDF"></iframe>`
      : kind === 'image'
        ? `<div class="center"><img src="${fileUrl}" alt="${escapeHtml(filename)}" /></div>`
        : kind === 'office'
          ? `<div class="center card">
              <p class="icon">📄</p>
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
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Vista previa — ${escapeHtml(displayTitle)}</title>
  <style>
    * { box-sizing: border-box; }
    html, body { margin: 0; height: 100%; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: #0f172a; color: #e2e8f0; }
    .bar {
      display: flex; flex-wrap: wrap; align-items: center; gap: 12px;
      padding: 10px 16px; background: #1e293b; border-bottom: 1px solid #334155;
      position: sticky; top: 0; z-index: 10;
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
  </style>
</head>
<body>
  <div class="bar">
    <div class="title">Vista previa — ${escapeHtml(displayTitle)}</div>
    <span class="meta">${escapeHtml(filename)}</span>
    <a class="btn btn-primary" id="dl" href="${fileUrl}" download="${escapeHtml(dlName)}">Descargar al equipo</a>
    <button type="button" class="btn btn-ghost" id="close">Cerrar</button>
  </div>
  ${bodyPreview}
  <script>
    document.getElementById('close').onclick = function () {
      try {
        if (window.opener) {
          window.close();
        } else if (window.history && window.history.length > 1) {
          window.history.back();
        } else {
          window.close();
        }
      } catch (e) {
        window.close();
      }
    };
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
