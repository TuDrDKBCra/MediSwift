import type { Patient } from '../types';
import { resolvePatientInsurerForFileName } from './clinicalFileName';
import {
  openAsDocWin,
  escapeHtml,
  asHeader,
  asFooter,
  asPatientId,
  asPhysicianSignature,
} from './printOfficialClinical';

export interface PrintableClinicalDoc {
  title: string;
  kindLabel?: string;
  body: string;
  createdAt?: string;
  author?: string;
  authorCedula?: string;
  authorSpecialty?: string;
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

/** Popup de impresión: formato unificado en hoja membretada Ache-Swift. */
export function openPrintableClinicalPopup(patient: Patient, doc: PrintableClinicalDoc): Window | null {
  const title = doc.title || doc.kindLabel || 'Documento Oficial del Expediente';
  const _when = fmtWhen(doc.createdAt);

  const addendaHtml = (doc.addenda || []).length > 0
    ? `<div class="as-sec">Notas Aclaratorias</div>
       <div class="as-block-body">
         ${(doc.addenda || [])
           .map(
             (a) => `
           <div style="border-bottom:1px dashed #cbd5e1;padding:4px 0;margin-bottom:4px;">
             <div style="font-size:8.5px;color:#64748b;font-weight:700;">Fecha: ${escapeHtml(fmtWhen(a.at))} · Elaboró: ${escapeHtml(a.autorNombre)}</div>
             <div style="font-size:10px;color:#0f172a;margin-top:2px;">${escapeHtml(a.texto)}</div>
           </div>`,
           )
           .join('')}
       </div>`
    : '';

  const revisionsHtml = (doc.revisions || []).length > 0
    ? `<div class="as-sec">Registro de Emisión</div>
       <div class="as-block-body" style="font-size:8.5px;color:#475569;">
         <ul style="margin:2px 0 0;padding-left:16px;">
           ${(doc.revisions || [])
             .map((r) => `<li><strong>${escapeHtml(fmtWhen(r.at))}</strong> — ${escapeHtml(r.actorNombre)}: ${escapeHtml(r.detalle)}</li>`)
             .join('')}
         </ul>
       </div>`
    : '';

  const lockNoteHtml = doc.lockedLabel
    ? `<div style="background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;padding:6px 10px;font-size:9px;font-weight:700;margin-top:8px;border-radius:4px;text-align:center;">
         ${escapeHtml(doc.lockedLabel)}
       </div>`
    : '';

  const bodyHtml = `
    ${asHeader(title)}
    ${asPatientId(patient)}
    <div class="as-sec">${escapeHtml(title)}</div>
    <div class="as-block-body" style="min-height:90px;font-size:11px;line-height:1.5;">
      ${escapeHtml(doc.body || 'Sin contenido registrado.')}
    </div>
    ${addendaHtml}
    ${revisionsHtml}
    ${lockNoteHtml}
    ${asPhysicianSignature({
      nombre: doc.author,
      cedulaProfesional: doc.authorCedula,
      especialidad: doc.authorSpecialty,
    })}
    ${asFooter()}
  `;

  const createdMs = doc.createdAt ? new Date(doc.createdAt).getTime() : undefined;
  return openAsDocWin(title, bodyHtml, {
    patientId: patient.id,
    patientNombre: patient.nombre,
    patient,
    aseguradora: resolvePatientInsurerForFileName(patient),
    fecha: doc.createdAt || patient.fechaAtencion || patient.fechaIngreso || patient.fecha,
    docType: doc.kindLabel,
    createdAt: !isNaN(createdMs as number) ? createdMs : undefined,
  });
}
