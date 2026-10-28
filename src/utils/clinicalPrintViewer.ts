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
import type { UserProfile } from '../types/auth';
import { openHtmlInPrintWindow } from './printWindowHelper';
import {
  resolveActivePrintBranding,
  buildConfigurableWatermarkHtml,
  buildConfigurableTopMarginHtml,
  buildConfigurableFooterHtml,
} from '../types/printConfig';

function escapeHtml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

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
  profile?: UserProfile | null;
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

  /* Opciones específicas para Consentimiento Informado (NOM-004 Numeral 10.1) */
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

/** Genera un hash criptográfico simulado de 16 caracteres para trazabilidad oficial */
function generateLegalStamp(patientId: string, timestamp: string): string {
  let hash = 0;
  const str = `${patientId}_${timestamp}_MEDICACIUDAD_EXPEDIENTE_CLINICO`;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return Math.abs(hash).toString(16).padStart(12, '0').toUpperCase();
}

/**
 * Abre un formato clínico completamente diligenciado en una nueva pestaña / ventana (`_blank`)
 * con logotipo del hospital en la esquina superior izquierda, ficha del paciente, timestamp oficial 24h,
 * firma del autor, pie de página con dirección y datos de contacto, y estilos @media print.
 */
export function openClinicalPrintWindow(opts: ClinicalPrintOptions): Window | null {
  const b = resolveActivePrintBranding();
  const {
    documentTitle,
    documentSubtitle = b.subtitle || 'Expediente Clínico Electrónico Especializado',
    badge = 'DOCUMENTO OFICIAL',
    patient,
    profile,
    authorName = profile?.nombre || 'Médico Tratante',
    authorCedula = profile?.cedulaProfesional || '',
    authorSpecialty = profile?.especialidad || 'Medicina General / Urgencias',
    timestamp = new Date(),
    sections,
    addenda = [],
    showQr = b.showValidationQr,
    hospitalName = b.name || HOSPITAL_NAME,
    hospitalTagline = b.subtitle || HOSPITAL_TAGLINE,
    hospitalLogoBase64 = b.logoUrl || HOSPITAL_LOGO_BASE64,
    hospitalAddress = b.address || HOSPITAL_ADDRESS,
    hospitalPhone = b.phone || HOSPITAL_PHONE,
    isConsent = false,
    consentDeclaration,
    patientSignatureName = patient.nombre,
    patientSignatureRole = 'Paciente',
    patientSignatureParentesco = '',
    patientSigned = false,
    physicianSigned = false,
    testigo1 = '',
    testigo2 = '',
    autorizaComplicaciones = true,
  } = opts;
  void showQr;

  const folio = displayFolio(patient);
  const dateObj = typeof timestamp === 'string' ? new Date(timestamp) : timestamp;
  const formattedTimestamp = !isNaN(dateObj.getTime())
    ? `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')} ${String(dateObj.getHours()).padStart(2, '0')}:${String(dateObj.getMinutes()).padStart(2, '0')}:${String(dateObj.getSeconds()).padStart(2, '0')} hrs`
    : localDateISO();

  const legalStamp = generateLegalStamp(patient.id, formattedTimestamp);
  const alergias =
    (typeof patient.historiaClinicaNom004?.alergias === 'string'
      ? patient.historiaClinicaNom004.alergias
      : '') ||
    (typeof patient.acheSwift?.data?.alergias_lista === 'string'
      ? (patient.acheSwift.data.alergias_lista as string)
      : '') ||
    '';

  const sectionsHtml = sections
    .filter((sec) => sec.content || sec.customHtml || (sec.items && sec.items.length > 0))
    .map((sec) => {
      let innerHtml = '';
      if (sec.items && sec.items.length > 0) {
        innerHtml = `
          <div class="grid-table">
            ${sec.items
              .filter((i) => i.value !== undefined && i.value !== null && String(i.value).trim() !== '')
              .map(
                (i) => `
                <div class="field-box">
                  <span class="label">${escapeHtml(i.label)}</span>
                  <span class="value">${escapeHtml(String(i.value))}</span>
                </div>
              `,
              )
              .join('')}
          </div>
        `;
      } else if (sec.customHtml) {
        innerHtml = sec.customHtml;
      } else {
        innerHtml = `<div class="prose-content">${escapeHtml(sec.content || 'Sin observaciones registradas.')}</div>`;
      }

      return `
        <section class="doc-section">
          <div class="section-header">
            <h3>${escapeHtml(sec.title)}</h3>
          </div>
          <div class="section-body">
            ${innerHtml}
          </div>
        </section>
      `;
    })
    .join('');

  const addendaHtml =
    addenda.length > 0
      ? `
    <section class="doc-section addenda-section">
      <div class="section-header addenda-header">
        <h3>ADDENDAS Y NOTAS ACLARATORIAS</h3>
      </div>
      <div class="section-body">
        ${addenda
          .map(
            (a) => `
          <div class="addendum-item">
            <div class="addendum-meta">
              <span>📅 ${escapeHtml(a.at)}</span>
              <span>✍️ Elaboró: <strong>${escapeHtml(a.autorNombre)}</strong></span>
            </div>
            <div class="addendum-text">${escapeHtml(a.texto)}</div>
          </div>
        `,
          )
          .join('')}
      </div>
    </section>
  `
      : '';

  /* Bloque de Declaración y Firmas para Consentimiento Informado */
  const consentBlockHtml = isConsent
    ? `
    <div class="consent-declaration-box">
      <div class="consent-declaration-title">DECLARACIÓN Y OTORGAMIENTO DEL CONSENTIMIENTO</div>
      <p class="consent-declaration-text">
        ${escapeHtml(
          consentDeclaration ||
            'Declaro que he recibido explicación clara, completa y comprensible sobre la naturaleza del acto o procedimiento propuesto, sus objetivos, beneficios esperados, riesgos inherentes, posibles complicaciones y alternativas de tratamiento. He formulado las preguntas que consideré necesarias y todas mis dudas han sido respondidas a satisfacción por el médico tratante. En pleno uso de mis facultades y en forma libre, voluntaria e informada, otorgo mi consentimiento.',
        )}
      </p>
      ${
        autorizaComplicaciones
          ? `<p style="font-size:7.5pt;color:#1F4E79;font-weight:700;margin:6px 0 0;">✓ AUTORIZO EXPRESAMENTE LA ATENCIÓN DE CONTINGENCIAS Y URGENCIAS DERIVADAS DEL ACTO AUTORIZADO.</p>`
          : ''
      }
    </div>

    <div class="consent-signatures-grid">
      <div class="sign-card">
        <div class="sign-card-title">PACIENTE O REPRESENTANTE LEGAL</div>
        <div class="sign-card-space"></div>
        <div class="sign-card-line"></div>
        <div class="sign-card-name">${escapeHtml(patientSignatureName || patient.nombre)}</div>
        <div class="sign-card-meta">${escapeHtml(patientSignatureRole || 'Paciente')}${patientSignatureParentesco ? ` · Parentesco: ${escapeHtml(patientSignatureParentesco)}` : ''}</div>
        <span class="sign-card-badge ${patientSigned ? 'signed' : 'pending'}">
          ${patientSigned ? '✓ CONSENTIMIENTO OTORGADO Y FIRMADO' : 'ESPACIO PARA FIRMA AUTÓGRAFA'}
        </span>
      </div>

      <div class="sign-card">
        <div class="sign-card-title">MÉDICO QUE INFORMA Y CERTIFICA</div>
        <div class="sign-card-space"></div>
        <div class="sign-card-line"></div>
        <div class="sign-card-name">${escapeHtml(authorName)}</div>
        <div class="sign-card-meta">CÉDULA PROFESIONAL: ${escapeHtml(authorCedula || '—')}</div>
        ${authorSpecialty ? `<div class="sign-card-meta" style="text-transform:uppercase;font-size:7pt;color:#64748b;">${escapeHtml(authorSpecialty)}</div>` : ''}
        <span class="sign-card-badge ${physicianSigned ? 'signed' : 'pending'}">
          ${physicianSigned ? '✓ CERTIFICACIÓN MÉDICA CONCLUIDA' : 'ESPACIO PARA FIRMA Y SELLO'}
        </span>
      </div>
    </div>

    ${
      testigo1 || testigo2
        ? `
      <div class="witness-grid">
        <div class="witness-card">
          <div class="witness-title">TESTIGO 1</div>
          <div class="witness-space"></div>
          <div class="witness-line"></div>
          <div class="witness-name">${escapeHtml(testigo1 || 'Nombre y firma')}</div>
        </div>
        <div class="witness-card">
          <div class="witness-title">TESTIGO 2</div>
          <div class="witness-space"></div>
          <div class="witness-line"></div>
          <div class="witness-name">${escapeHtml(testigo2 || 'Nombre y firma')}</div>
        </div>
      </div>
    `
        : `
      <div class="witness-grid">
        <div class="witness-card">
          <div class="witness-title">TESTIGO 1 (OPCIONAL)</div>
          <div class="witness-space"></div>
          <div class="witness-line"></div>
          <div class="witness-name">Nombre, parentesco y firma</div>
        </div>
        <div class="witness-card">
          <div class="witness-title">TESTIGO 2 (OPCIONAL)</div>
          <div class="witness-space"></div>
          <div class="witness-line"></div>
          <div class="witness-name">Nombre, parentesco y firma</div>
        </div>
      </div>
    `
    }
  `
    : `
    <footer class="signature-container">
      <div class="physician-sign-box">
        <div class="signature-line"></div>
        <div class="physician-name">${escapeHtml(authorName)}</div>
        ${authorCedula ? `<div class="physician-cedula">CÉDULA PROFESIONAL: ${escapeHtml(authorCedula)}</div>` : ''}
        ${authorSpecialty ? `<div class="physician-spec">${escapeHtml(authorSpecialty)}</div>` : ''}
      </div>

      <div class="legal-seal-box">
        <div>EXPEDIENTE CLÍNICO ELECTRÓNICO VALIDADO</div>
        <div>REGISTRO CLÍNICO INSTITUCIONAL</div>
        <div>TIMESTAMP: ${escapeHtml(formattedTimestamp)}</div>
        <div class="stamp-code">SELLO: ${escapeHtml(legalStamp)}</div>
      </div>
    </footer>
  `;

  const fullHtml = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(documentTitle)} — ${escapeHtml(patient.nombre)} — Folio: ${escapeHtml(folio)}</title>
  <style>
    @page {
      size: letter portrait;
      margin: 1.2cm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      margin: 0;
      padding: 0;
      background: #e2e8f0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: #0f172a;
      font-size: 9.5pt;
      line-height: 1.45;
    }

    /* Barra Superior de Acciones */
    .action-bar {
      position: sticky;
      top: 0;
      z-index: 1000;
      background: #0B1F3A;
      color: #ffffff;
      padding: 10px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      box-shadow: 0 4px 16px rgba(0,0,0,0.25);
    }
    .action-bar .brand-title {
      font-weight: 800;
      font-size: 11pt;
      letter-spacing: 0.5px;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .action-bar .badge {
      background: #1F4E79;
      color: #ffffff;
      font-size: 7.5pt;
      padding: 2px 8px;
      border-radius: 4px;
      text-transform: uppercase;
      font-weight: 700;
    }
    .action-bar .btn-group {
      display: flex;
      gap: 10px;
    }
    .btn {
      padding: 7px 16px;
      border-radius: 6px;
      font-weight: 700;
      font-size: 9pt;
      cursor: pointer;
      border: none;
      transition: all 0.15s ease;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .btn-print {
      background: #0284c7;
      color: #ffffff;
    }
    .btn-print:hover {
      background: #0369a1;
    }
    .btn-close {
      background: #334155;
      color: #e2e8f0;
    }
    .btn-close:hover {
      background: #475569;
    }

    /* Hoja Clínica */
    .sheet-wrapper {
      max-width: 8.5in;
      min-height: 11in;
      margin: 20px auto;
      background: #ffffff;
      padding: 36px 44px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.12);
      border-radius: 4px;
      position: relative;
    }

    /* Encabezado Hospitalario Oficial */
    .hosp-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2.5px solid #1F4E79;
      padding-bottom: 12px;
      margin-bottom: 14px;
      gap: 16px;
    }
    .hosp-brand-left {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .hosp-logo {
      height: 58px;
      width: auto;
      max-width: 190px;
      object-fit: contain;
      display: block;
    }
    .hosp-info h1 {
      margin: 0;
      font-size: 13pt;
      font-weight: 900;
      color: #1F4E79;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      line-height: 1.15;
    }
    .hosp-info .hosp-tagline {
      margin: 2px 0 0 0;
      font-size: 8pt;
      color: #475569;
      font-weight: 600;
    }
    .doc-meta {
      text-align: right;
    }
    .doc-badge {
      display: inline-block;
      background: #1F4E79;
      color: #ffffff;
      font-size: 7.5pt;
      font-weight: 800;
      padding: 2px 8px;
      border-radius: 3px;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      margin-bottom: 3px;
    }
    .doc-date {
      font-size: 7.5pt;
      color: #64748b;
      font-weight: 600;
    }
    .doc-folio {
      font-size: 8.5pt;
      color: #0f172a;
      font-weight: 800;
      margin-top: 1px;
    }

    /* Título del Documento */
    .doc-main-title {
      text-align: center;
      margin: 10px 0 14px;
    }
    .doc-main-title h2 {
      margin: 0;
      font-size: 13pt;
      font-weight: 900;
      color: #0B1F3A;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .doc-main-title .subtitle {
      font-size: 8pt;
      color: #64748b;
      margin-top: 2px;
      font-style: italic;
    }

    /* Alerta de Alergias */
    .allergies-banner {
      background: #fee2e2;
      border: 1px solid #ef4444;
      color: #991b1b;
      padding: 5px 10px;
      border-radius: 4px;
      font-size: 8pt;
      margin-bottom: 10px;
      font-weight: 700;
    }

    /* Ficha del Paciente */
    .patient-card {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px 12px;
      margin-bottom: 14px;
    }
    .patient-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 4px 12px;
      font-size: 8pt;
    }
    .patient-field {
      display: flex;
      flex-direction: column;
    }
    .patient-field .label {
      font-size: 6.5pt;
      color: #64748b;
      text-transform: uppercase;
      font-weight: 800;
      letter-spacing: 0.3px;
    }
    .patient-field .val {
      font-weight: 700;
      color: #0f172a;
      margin-top: 1px;
    }

    /* Secciones Clínicas */
    .doc-section {
      margin-bottom: 12px;
      page-break-inside: avoid;
    }
    .section-header {
      background: #f1f5f9;
      border-left: 4px solid #1F4E79;
      padding: 4px 8px;
      margin-bottom: 6px;
    }
    .section-header h3 {
      margin: 0;
      font-size: 8.5pt;
      font-weight: 800;
      color: #1F4E79;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }
    .prose-content {
      font-size: 8.5pt;
      line-height: 1.45;
      color: #1e293b;
      white-space: pre-wrap;
      word-break: break-word;
      padding: 0 4px;
      text-align: justify;
    }
    .grid-table {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 4px 12px;
      padding: 0 4px;
    }
    .field-box {
      font-size: 8pt;
      display: flex;
      justify-content: space-between;
      border-bottom: 1px dashed #e2e8f0;
      padding: 2px 0;
    }
    .field-box .label {
      color: #64748b;
      font-weight: 600;
    }
    .field-box .value {
      font-weight: 700;
      color: #0f172a;
      text-align: right;
    }

    /* Addendas */
    .addenda-section {
      border: 1px dashed #94a3b8;
      border-radius: 6px;
      padding: 8px;
      background: #fafafa;
      margin-top: 14px;
    }
    .addenda-header {
      background: transparent;
      border-left: 3px solid #86198f;
      padding: 2px 6px;
    }
    .addenda-header h3 {
      color: #86198f;
    }
    .addendum-item {
      font-size: 8pt;
      border-bottom: 1px dotted #cbd5e1;
      padding: 4px 0;
    }
    .addendum-item:last-child {
      border-bottom: none;
    }
    .addendum-meta {
      display: flex;
      justify-content: space-between;
      color: #64748b;
      font-size: 7pt;
      font-weight: 700;
      margin-bottom: 2px;
    }
    .addendum-text {
      color: #0f172a;
      white-space: pre-wrap;
    }

    /* Bloque Declarativo de Consentimiento Informado */
    .consent-declaration-box {
      margin: 12px 0 14px;
      padding: 10px 14px;
      background: #f8fafc;
      border: 1.5px solid #cbd5e1;
      border-left: 4px solid #1F4E79;
      border-radius: 6px;
      page-break-inside: avoid;
    }
    .consent-declaration-title {
      font-size: 8pt;
      font-weight: 800;
      color: #1F4E79;
      text-transform: uppercase;
      margin-bottom: 4px;
      letter-spacing: 0.3px;
    }
    .consent-declaration-text {
      font-size: 8.5pt;
      color: #1e293b;
      line-height: 1.45;
      text-align: justify;
      margin: 0;
    }

    /* Grilla de Firmas de Consentimiento */
    .consent-signatures-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-top: 18px;
      page-break-inside: avoid;
    }
    .sign-card {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 12px;
      text-align: center;
      background: #ffffff;
    }
    .sign-card-title {
      font-size: 7.5pt;
      font-weight: 800;
      color: #1F4E79;
      text-transform: uppercase;
      margin-bottom: 24px;
      letter-spacing: 0.3px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4px;
    }
    .sign-card-space {
      height: 18px;
    }
    .sign-card-line {
      border-top: 1.5px solid #0f172a;
      width: 80%;
      margin: 0 auto 6px;
    }
    .sign-card-name {
      font-size: 9pt;
      font-weight: 800;
      color: #0f172a;
    }
    .sign-card-meta {
      font-size: 7.5pt;
      color: #475569;
      margin-top: 2px;
    }
    .sign-card-badge {
      display: inline-block;
      margin-top: 6px;
      font-size: 7pt;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 3px;
      text-transform: uppercase;
    }
    .sign-card-badge.signed {
      background: #dcfce7;
      color: #166534;
      border: 1px solid #86efac;
    }
    .sign-card-badge.pending {
      background: #f1f5f9;
      color: #64748b;
      border: 1px dashed #cbd5e1;
    }

    /* Grilla de Testigos */
    .witness-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-top: 10px;
      page-break-inside: avoid;
    }
    .witness-card {
      border: 1px dashed #cbd5e1;
      border-radius: 6px;
      padding: 8px 12px;
      text-align: center;
      background: #fafafa;
    }
    .witness-title {
      font-size: 7pt;
      font-weight: 700;
      color: #64748b;
      text-transform: uppercase;
      margin-bottom: 18px;
    }
    .witness-space {
      height: 14px;
    }
    .witness-line {
      border-top: 1px solid #94a3b8;
      width: 75%;
      margin: 0 auto 4px;
    }
    .witness-name {
      font-size: 8pt;
      color: #334155;
      font-weight: 600;
    }

    /* Bloque de Firmas Estándar */
    .signature-container {
      margin-top: 28px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      page-break-inside: avoid;
      gap: 20px;
    }
    .physician-sign-box {
      text-align: center;
      width: 260px;
    }
    .physician-sign-box .signature-line {
      border-top: 1.5px solid #0f172a;
      width: 100%;
      margin-bottom: 6px;
    }
    .physician-name {
      font-size: 9.5pt;
      font-weight: 800;
      color: #0f172a;
    }
    .physician-cedula {
      font-size: 8pt;
      color: #475569;
      font-weight: 600;
    }
    .physician-spec {
      font-size: 7.5pt;
      color: #64748b;
      text-transform: uppercase;
      font-weight: 700;
    }

    .legal-seal-box {
      text-align: right;
      font-size: 7pt;
      color: #64748b;
      max-width: 280px;
    }
    .legal-seal-box .stamp-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 7.5pt;
      font-weight: 700;
      color: #0B1F3A;
      background: #f1f5f9;
      padding: 2px 6px;
      border-radius: 4px;
      display: inline-block;
      margin-top: 3px;
    }

    /* Pie de Página Estático y Oficial */
    .doc-footer-static {
      margin-top: 24px;
      padding-top: 8px;
      border-top: 1.5px solid #1F4E79;
      text-align: center;
      font-size: 8pt;
      color: #475569;
      line-height: 1.4;
      page-break-inside: avoid;
    }
    .doc-footer-static strong {
      color: #0f172a;
      font-weight: 700;
    }
    .doc-footer-address {
      font-size: 7.5pt;
      color: #64748b;
      margin-top: 1px;
    }
    .doc-footer-legal {
      font-size: 7pt;
      color: #94a3b8;
      margin-top: 2px;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }

    /* Reglas para Impresión Fiel */
    @media print {
      html, body {
        background: #ffffff !important;
        padding: 0 !important;
      }
      .action-bar {
        display: none !important;
      }
      .sheet-wrapper {
        margin: 0 !important;
        padding: 0 !important;
        box-shadow: none !important;
        max-width: 100% !important;
        border-radius: 0 !important;
      }
      .hosp-header {
        border-bottom: 2pt solid #1F4E79 !important;
      }
      .hosp-logo {
        height: 52px !important;
        display: block !important;
      }
      .doc-footer-static {
        border-top: 1pt solid #1F4E79 !important;
      }
    }
  </style>
</head>
<body>
  <div class="action-bar">
    <div class="brand-title">
      <span>🏥 ${escapeHtml(hospitalName)}</span>
      <span class="badge">${escapeHtml(badge)}</span>
    </div>
    <div class="btn-group">
      <button type="button" class="btn btn-print" onclick="window.print()">
        Imprimir Formato (Ctrl+P)
      </button>
      <button type="button" class="btn btn-close" onclick="window.close()">
        Cerrar
      </button>
    </div>
  </div>

  <main class="sheet-wrapper">
    ${buildConfigurableWatermarkHtml(b)}
    ${buildConfigurableTopMarginHtml(b)}
    <header class="hosp-header" style="border-bottom-color:${escapeHtml(b.accentColor)};${b.headerLayout === 'centered' ? 'flex-direction:column;text-align:center;' : ''}">
      ${!b.isPreprinted ? `<div class="hosp-brand-left" style="${b.headerLayout === 'centered' ? 'flex-direction:column;justify-content:center;' : ''}">
        ${b.showLogo && hospitalLogoBase64 ? `<img src="${hospitalLogoBase64}" alt="${escapeHtml(hospitalName)}" class="hosp-logo" />` : ''}
        <div class="hosp-info">
          <h1 style="color:${escapeHtml(b.accentColor)};">${escapeHtml(hospitalName)}</h1>
          <p class="hosp-tagline">${escapeHtml(hospitalTagline)}</p>
        </div>
      </div>` : '<div></div>'}
      <div class="doc-meta" style="${b.headerLayout === 'centered' ? 'text-align:center;' : ''}">
        <span class="doc-badge" style="background:${escapeHtml(b.accentColor)};">DOCUMENTO OFICIAL</span>
        <div class="doc-date">${escapeHtml(formattedTimestamp)}</div>
        <div class="doc-folio">EXP: <strong>${escapeHtml(folio)}</strong></div>
      </div>
    </header>

    <div class="doc-main-title">
      <h2>${escapeHtml(documentTitle)}</h2>
      <div class="subtitle">${escapeHtml(documentSubtitle)}</div>
    </div>

    ${
      alergias
        ? `<div class="allergies-banner">⚠️ ALERGIAS REPORTADAS: <strong>${escapeHtml(alergias)}</strong></div>`
        : ''
    }

    <section class="patient-card">
      <div class="patient-grid">
        <div class="patient-field">
          <span class="label">Paciente</span>
          <span class="val">${escapeHtml(patient.nombre || '—')}</span>
        </div>
        <div class="patient-field">
          <span class="label">Folio Expediente</span>
          <span class="val">${escapeHtml(folio)}</span>
        </div>
        <div class="patient-field">
          <span class="label">Edad / Sexo</span>
          <span class="val">${escapeHtml(String(patient.edad ?? '—'))} años · ${escapeHtml(patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : '—')}</span>
        </div>
        <div class="patient-field">
          <span class="label">Fecha Nacimiento</span>
          <span class="val">${escapeHtml(patient.fechaNacimiento ? String(patient.fechaNacimiento).slice(0, 10) : '—')}</span>
        </div>
        <div class="patient-field">
          <span class="label">Cama / Servicio</span>
          <span class="val">${escapeHtml(patient.cama ? String(patient.cama) : 'Consulta Externa')} · ${escapeHtml(patient.area ? String(patient.area) : 'Urgencias')}</span>
        </div>
        <div class="patient-field">
          <span class="label">Aseguradora / Convenio</span>
          <span class="val">${escapeHtml(patient.aseguradora ? String(patient.aseguradora) : 'Particular')}</span>
        </div>
        ${
          patient.poliza || patient.siniestro
            ? `
          <div class="patient-field">
            <span class="label">Póliza / Siniestro</span>
            <span class="val">${escapeHtml(patient.poliza ? String(patient.poliza) : '—')} / ${escapeHtml(patient.siniestro ? String(patient.siniestro) : '—')}</span>
          </div>
        `
            : ''
        }
      </div>
    </section>

    ${sectionsHtml}

    ${addendaHtml}

    ${consentBlockHtml}

    ${buildConfigurableFooterHtml({ stampSeed: legalStamp, branding: b })}
  </main>
</body>
</html>`;

  return openHtmlInPrintWindow(fullHtml, {
    title: documentTitle || 'Formato Clínico',
    width: 980,
    height: 1100,
    autoPrint: false,
  });
}

function localDateISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')} hrs`;
}
