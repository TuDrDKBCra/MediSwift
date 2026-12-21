import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import { resolvePatientInsurerForFileName } from './clinicalFileName';
import {
  escapeHtml,
  asHeader,
  asFooter,
  asPatientId,
  asField,
  asPhysicianSignature,
  openAsDocWin,
  type PrintPhysicianProfile,
} from './printOfficialClinical';

export interface ClinicalPrintSection {
  title: string;
  content?: string | null;
  items?: Array<{ label: string; value?: string | number | null }>;
  customHtml?: string;
}

export interface ClinicalPrintOptions {
  documentTitle: string;
  documentSubtitle?: string;
  badge?: string;
  patient: Patient;
  profile?: UserProfile | PrintPhysicianProfile | null;
  authorName?: string;
  authorCedula?: string;
  authorSpecialty?: string;
  timestamp?: string | Date;
  sections: ClinicalPrintSection[];
  notes?: string;
  addenda?: Array<{ at: string; autorNombre: string; texto: string }>;
  showQr?: boolean;
  hospitalName?: string;
  hospitalTagline?: string;
  hospitalLogoBase64?: string;
  hospitalAddress?: string;
  hospitalPhone?: string;

  /* Opciones específicas para Consentimiento Informado */
  isConsent?: boolean;
  consentDeclaration?: string;
  patientSignatureName?: string;
  patientSignatureRole?: string;
  patientSignatureParentesco?: string;
  patientSigned?: boolean;
  physicianSigned?: boolean;
  testigo1?: string;
  testigo2?: string;
  autorizaComplicaciones?: boolean;
}

export function openClinicalPrintWindow(opts: ClinicalPrintOptions): Window | null {
  const {
    documentTitle,
    patient,
    profile,
    authorName = profile?.nombre || '',
    authorCedula = profile?.cedulaProfesional || '',
    authorSpecialty = profile?.especialidad || '',
    sections,
    addenda = [],
    timestamp,
    isConsent = false,
    consentDeclaration,
    patientSignatureName = patient.nombre,
    patientSignatureRole = 'Paciente o Representante Legal',
    patientSignatureParentesco = '',
    testigo1 = '',
    testigo2 = '',
    autorizaComplicaciones = true,
  } = opts;

  // Renderizar secciones en arquitectura canónica unificada
  const sectionsHtml = sections
    .filter((sec) => sec.content || sec.customHtml || (sec.items && sec.items.length > 0))
    .map((sec) => {
      let bodyHtml: string;
      if (sec.items && sec.items.length > 0) {
        const validItems = sec.items.filter(
          (i) => i.value !== undefined && i.value !== null && String(i.value).trim() !== '',
        );
        const colClass = validItems.length >= 4 ? 'as-g4' : validItems.length === 3 ? 'as-g3' : 'as-g2';
        bodyHtml = `<div class="as-grid ${colClass}">
          ${validItems.map((i) => asField(i.label, i.value)).join('')}
        </div>`;
      } else if (sec.customHtml) {
        bodyHtml = `<div class="as-block-body">${sec.customHtml}</div>`;
      } else {
        bodyHtml = `<div class="as-block-body">${escapeHtml(sec.content || 'Sin observaciones registradas.')}</div>`;
      }

      return `<div class="as-sec">${escapeHtml(sec.title)}</div>${bodyHtml}`;
    })
    .join('');

  // Addendas aclaratorias si existen
  const addendaHtml =
    addenda.length > 0
      ? `<div class="as-sec">Notas Aclaratorias</div>
         <div class="as-block-body">
           ${addenda
             .map(
               (a) => `
             <div style="border-bottom:1px dashed #cbd5e1;padding:4px 0;margin-bottom:4px;">
               <div style="font-size:8.5px;color:#64748b;font-weight:700;">Fecha: ${escapeHtml(a.at)} · Elaboró: ${escapeHtml(a.autorNombre)}</div>
               <div style="font-size:10px;color:#0f172a;margin-top:2px;">${escapeHtml(a.texto)}</div>
             </div>`,
             )
             .join('')}
         </div>`
      : '';

  // Bloque de Consentimiento Informado vs Firma Médica Regular
  let footerSignatureHtml: string;
  if (isConsent) {
    footerSignatureHtml = `
      <div class="as-sec">Declaración y Otorgamiento del Consentimiento</div>
      <div class="as-block-body" style="font-size:9.5px;line-height:1.45;background:#f8fafc;padding:8px 10px;">
        ${escapeHtml(
          consentDeclaration ||
            'Declaro que he recibido explicación clara, completa y comprensible sobre la naturaleza del acto o procedimiento propuesto, sus objetivos, beneficios esperados, riesgos inherentes, posibles complicaciones y alternativas de tratamiento. He formulado las preguntas necesarias y todas mis dudas han sido respondidas a satisfacción por el médico tratante. En pleno uso de mis facultades y en forma libre, voluntaria e informada, otorgo mi consentimiento.',
        )}
        ${
          autorizaComplicaciones
            ? `<div style="font-size:8.5px;color:var(--as-accent);font-weight:800;margin-top:6px;">AUTORIZO EXPRESAMENTE LA ATENCIÓN DE CONTINGENCIAS Y URGENCIAS DERIVADAS DEL ACTO AUTORIZADO.</div>`
            : ''
        }
      </div>

      <div class="as-firma-container" style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:20px;">
        <div class="as-firma-box" style="width:100%;">
          <div class="as-firma-name">${escapeHtml(patientSignatureName || patient.nombre)}</div>
          <div class="as-firma-meta">${escapeHtml(patientSignatureRole)}${patientSignatureParentesco ? ` · Parentesco: ${escapeHtml(patientSignatureParentesco)}` : ''}</div>
          <div class="as-firma-meta" style="font-size:8px;color:#94a3b8;">Firma de Otorgamiento</div>
        </div>

        <div class="as-firma-box" style="width:100%;">
          ${authorName ? `<div class="as-firma-name">${escapeHtml(authorName)}</div>` : ''}
          ${authorCedula ? `<div class="as-firma-meta">Cédula Profesional: ${escapeHtml(authorCedula)}</div>` : ''}
          ${authorSpecialty && !/^medic(?:ina|o)\s+general(?:\s*\/\s*urgencias)?$/i.test(authorSpecialty) ? `<div class="as-firma-meta">${escapeHtml(authorSpecialty)}</div>` : ''}
          <div class="as-firma-meta" style="font-size:8px;color:#94a3b8;">Firma y Sello del Médico</div>
        </div>
      </div>

      <div class="as-firma-container" style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:16px;">
        <div class="as-firma-box" style="width:100%;">
          <div class="as-firma-name">${escapeHtml(testigo1 || 'Testigo 1')}</div>
          <div class="as-firma-meta">Testigo 1 · Nombre completo y firma (NOM-004 §10.1.1)</div>
        </div>
        <div class="as-firma-box" style="width:100%;">
          <div class="as-firma-name">${escapeHtml(testigo2 || 'Testigo 2')}</div>
          <div class="as-firma-meta">Testigo 2 · Nombre completo y firma (NOM-004 §10.1.1)</div>
        </div>
      </div>
    `;
  } else {
    footerSignatureHtml = asPhysicianSignature({
      nombre: authorName,
      cedulaProfesional: authorCedula,
      especialidad: authorSpecialty,
    });
  }

  const createdMs = timestamp ? new Date(timestamp).getTime() : undefined;
  const body = `
    ${asHeader(documentTitle)}
    ${asPatientId(patient)}
    ${sectionsHtml}
    ${addendaHtml}
    ${footerSignatureHtml}
    ${asFooter()}
  `;

  return openAsDocWin(documentTitle, body, {
    patientId: patient.id,
    patientNombre: patient.nombre,
    patient,
    aseguradora: resolvePatientInsurerForFileName(patient),
    fecha: timestamp || patient.fechaAtencion || patient.fechaIngreso || patient.fecha,
    docType: opts.badge || (isConsent ? 'consentimiento' : 'general'),
    createdAt: createdMs && !Number.isNaN(createdMs) ? createdMs : undefined,
    width: 880,
    height: 1100,
  });
}
