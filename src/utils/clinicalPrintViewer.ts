import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import { openHtmlInPrintWindow } from './printWindowHelper';
import {
  escapeHtml,
  asHeader,
  asFooter,
  asPatientId,
  asField,
  asBlock,
  asPhysicianSignature,
  AS_PRINT_CSS,
  type PrintPhysicianProfile,
} from './printOfficialClinical';
import { displayFolio } from './patientFolio';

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
    isConsent = false,
    consentDeclaration,
    patientSignatureName = patient.nombre,
    patientSignatureRole = 'Paciente o Representante Legal',
    patientSignatureParentesco = '',
    testigo1 = '',
    testigo2 = '',
    autorizaComplicaciones = true,
  } = opts;

  // Renderizar secciones en lenguaje visual Ache-Swift
  const sectionsHtml = sections
    .filter((sec) => sec.content || sec.customHtml || (sec.items && sec.items.length > 0))
    .map((sec) => {
      let bodyHtml = '';
      if (sec.items && sec.items.length > 0) {
        const validItems = sec.items.filter(
          (i) => i.value !== undefined && i.value !== null && String(i.value).trim() !== '',
        );
        const colClass = validItems.length >= 4 ? 'g4' : validItems.length === 3 ? 'g3' : 'g2';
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
      ? `<div class="as-sec">Addendas y Notas Aclaratorias</div>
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
  let footerSignatureHtml = '';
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
            ? `<div style="font-size:8.5px;color:#1F4E79;font-weight:800;margin-top:6px;">AUTORIZO EXPRESAMENTE LA ATENCIÓN DE CONTINGENCIAS Y URGENCIAS DERIVADAS DEL ACTO AUTORIZADO.</div>`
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

      ${
        testigo1 || testigo2
          ? `<div class="as-firma-container" style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:16px;">
              <div class="as-firma-box" style="width:100%;">
                <div class="as-firma-name">${escapeHtml(testigo1 || 'Testigo 1')}</div>
                <div class="as-firma-meta">Nombre, parentesco y firma</div>
              </div>
              <div class="as-firma-box" style="width:100%;">
                <div class="as-firma-name">${escapeHtml(testigo2 || 'Testigo 2')}</div>
                <div class="as-firma-meta">Nombre, parentesco y firma</div>
              </div>
            </div>`
          : ''
      }
    `;
  } else {
    footerSignatureHtml = asPhysicianSignature({
      nombre: authorName,
      cedulaProfesional: authorCedula,
      especialidad: authorSpecialty,
    });
  }

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(documentTitle)} — ${escapeHtml(patient.nombre)} (${escapeHtml(displayFolio(patient))})</title>
  <style>${AS_PRINT_CSS}</style>
</head>
<body>
  <div class="no-print" style="position:sticky;top:0;z-index:9999;background:#0f172a;color:#f8fafc;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.25);font-family:-apple-system,BlinkMacSystemFont,sans-serif;">
    <div style="display:flex;align-items:center;gap:8px;min-width:0;">
      <span style="background:#0284c7;color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:4px;text-transform:uppercase;letter-spacing:.5px;">Documento Oficial</span>
      <strong style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(documentTitle)}</strong>
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
      <button type="button" onclick="window.print()" style="background:#0ea5e9;color:#fff;border:none;padding:7px 15px;border-radius:6px;font-size:12px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:6px;box-shadow:0 2px 6px rgba(14,165,233,0.4);">
        Imprimir (Ctrl+P)
      </button>
      <button type="button" onclick="window.close()" style="background:#334155;color:#e2e8f0;border:none;padding:7px 12px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">
        Cerrar
      </button>
    </div>
  </div>
  <div class="doc-container">
    ${asHeader(documentTitle)}
    ${asPatientId(patient)}
    ${sectionsHtml}
    ${addendaHtml}
    ${footerSignatureHtml}
    ${asFooter()}
  </div>
</body>
</html>`;

  return openHtmlInPrintWindow(html, { title: documentTitle, width: 880, height: 1100 });
}
