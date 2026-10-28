import {
  HOSPITAL_NAME,
  HOSPITAL_TAGLINE,
  HOSPITAL_ADDRESS,
  HOSPITAL_PHONE,
  HOSPITAL_LOGO_BASE64,
  HOSPITAL_LEGAL_NOTE,
} from '../constants/hospitalBranding.ts';
import { displayFolio } from './patientFolio';
import type { Patient } from '../types';
import { openHtmlInPrintWindow } from './printWindowHelper';
import {
  resolveActivePrintBranding,
  buildConfigurableHeaderHtml,
  buildConfigurableFooterHtml,
} from '../types/printConfig';

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface PrintableClinicalDoc {
  title: string;
  kindLabel?: string;
  body: string;
  createdAt?: string;
  author?: string;
  authorCedula?: string;
  addenda?: Array<{ at: string; autorNombre: string; texto: string }>;
  revisions?: Array<{ at: string; actorNombre: string; detalle: string }>;
  lockedLabel?: string;
}

function fmtWhen(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

/** Popup de impresión: formato final en hoja, listo para imprimir con logotipo superior izquierdo y pie de página completo. */
export function openPrintableClinicalPopup(patient: Patient, doc: PrintableClinicalDoc): Window | null {
  const folio = displayFolio(patient);
  const when = fmtWhen(doc.createdAt);
  const addendaHtml = (doc.addenda || [])
    .map(
      (a) =>
        `<section class="add"><h3>Addendum · ${escapeHtml(fmtWhen(a.at))} · ${escapeHtml(a.autorNombre)}</h3><pre>${escapeHtml(a.texto)}</pre></section>`,
    )
    .join('');
  const revHtml = (doc.revisions || [])
    .map(
      (r) =>
        `<li><span class="mono">${escapeHtml(fmtWhen(r.at))}</span> · ${escapeHtml(r.actorNombre)} · ${escapeHtml(r.detalle)}</li>`,
    )
    .join('');

  const b = resolveActivePrintBranding();
  const headerHtml = buildConfigurableHeaderHtml({
    title: doc.title || 'Documento Clínico',
    subtitle: doc.kindLabel || b.subtitle,
    folio,
    dateStr: when,
    branding: b,
  });
  const footerHtml = buildConfigurableFooterHtml({
    stampSeed: `DOC-${folio}`,
    branding: b,
  });

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(doc.title)} — ${escapeHtml(patient.nombre)}</title>
  <style>
    @page { size: letter; margin: ${b.isCompact ? '10mm 12mm' : '16mm 16mm 18mm'}; }
    * { box-sizing: border-box; }
    html, body { margin: 0; background: #64748b; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; }
    .chrome {
      position: sticky; top: 0; z-index: 5;
      display: flex; flex-wrap: wrap; gap: 8px; align-items: center;
      padding: 8px 16px; background: #0B1F3A; color: #e2e8f0;
      font-family: system-ui, Segoe UI, sans-serif; font-size: 13px;
    }
    .chrome .t { flex: 1; font-weight: 700; }
    .btn { border: 0; border-radius: 8px; padding: 8px 14px; font-weight: 700; cursor: pointer; }
    .btn-print { background: #0284c7; color: #fff; }
    .btn-close { background: #334155; color: #fff; }
    .sheet {
      width: 216mm; min-height: 279mm; margin: 16px auto; background: #fff;
      padding: 16mm 18mm 20mm; box-shadow: 0 8px 32px rgba(0,0,0,.35);
      position: relative;
    }
    h2.doc { margin: 0 0 10px; font-size: 13pt; text-align: center; text-transform: uppercase; letter-spacing: .5px; color: #0f172a; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; font-size: 9pt; margin-bottom: 14px; border: 1px solid #cbd5e1; padding: 8px 12px; border-radius: 6px; background: #f8fafc; }
    .meta b { font-family: system-ui, sans-serif; font-size: 7.5pt; color: #475569; text-transform: uppercase; display: block; }
    pre {
      white-space: pre-wrap; word-wrap: break-word; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      font-size: 9.5pt; line-height: 1.5; margin: 0; color: #1e293b;
    }
    .add { margin-top: 14px; border-top: 1px dashed #94a3b8; padding-top: 8px; }
    .add h3 { margin: 0 0 6px; font-size: 9pt; font-weight: 800; color: #86198f; }
    .huella { margin-top: 16px; font-size: 8pt; color: #475569; font-family: system-ui, sans-serif; }
    .huella ul { margin: 4px 0 0; padding-left: 16px; }
    .mono { font-family: ui-monospace, Consolas, monospace; }
    footer.sign { margin-top: 32px; text-align: center; font-size: 9.5pt; }
    footer.sign .line { border-top: 1.5px solid #0f172a; width: 240px; margin: 26px auto 6px; }
    .lock { font-size: 8.5pt; color: #9f1239; text-align: center; margin-top: 8px; font-family: system-ui, sans-serif; }
    @media print {
      html, body { background: #fff; }
      .chrome { display: none !important; }
      .sheet { margin: 0; box-shadow: none; width: auto; min-height: 0; padding: 0; }
    }
  </style>
</head>
<body>
  <div class="chrome">
    <div class="t">Vista oficial · ${escapeHtml(doc.title)}</div>
    <button type="button" class="btn btn-print" onclick="window.print()">Imprimir (Ctrl+P)</button>
    <button type="button" class="btn btn-close" onclick="window.close()">Cerrar</button>
  </div>
  <article class="sheet">
    ${headerHtml}
    <h2 class="doc">${escapeHtml(doc.title)}</h2>
    <div class="meta">
      <div><b>Paciente</b>${escapeHtml(patient.nombre || '—')}</div>
      <div><b>Folio Expediente</b>${escapeHtml(folio)}</div>
      <div><b>Fecha de Elaboración</b>${escapeHtml(when || '—')}</div>
      <div><b>Médico Responsable</b>${escapeHtml(doc.author || '—')}${doc.authorCedula ? ' · Céd. ' + escapeHtml(doc.authorCedula) : ''}</div>
    </div>
    <pre>${escapeHtml(doc.body || 'Sin contenido capturado.')}</pre>
    ${addendaHtml}
    <footer class="sign">
      <div class="line"></div>
      <div><strong>${escapeHtml(doc.author || 'Médico tratante')}</strong></div>
      ${doc.authorCedula ? `<div>CÉDULA PROFESIONAL: ${escapeHtml(doc.authorCedula)}</div>` : ''}
    </footer>
    ${doc.lockedLabel ? `<p class="lock">${escapeHtml(doc.lockedLabel)}</p>` : ''}
    ${revHtml ? `<div class="huella"><b>Huella de cambios (bitácora de auditoría)</b><ul>${revHtml}</ul></div>` : ''}

    ${footerHtml}
  </article>
</body>
</html>`;

  return openHtmlInPrintWindow(html, {
    title: doc.title || 'Documento Clínico',
    width: 920,
    height: 1100,
    autoPrint: false,
  });
}
