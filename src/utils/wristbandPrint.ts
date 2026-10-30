import type { Patient } from '../types';
import { displayFolio } from './patientFolio';
import { ageLabel } from './patientAge';
import { formatBirthDate, formatReceptionDateTime } from './datetime';
import { BRAND_NAME, BRAND_LOCATION, BRAND_PHONE } from '../constants/brandMeta';
import { insurerDisplayName } from './insurerDisplay';
import { resolveActivePrintBranding } from '../types/printConfig';

function escapeHtml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function openPatientWristbandPrint(patient: Patient): Window | null {
  const b = resolveActivePrintBranding();
  const hospName = b.name || BRAND_NAME;
  const hospLocation = b.address || BRAND_LOCATION;
  const hospPhone = b.phone || BRAND_PHONE;
  const folio = displayFolio(patient);
  const edad = ageLabel(patient);
  const nacimiento = formatBirthDate(patient.fechaNacimiento);
  const sexo = patient.sexo === 'M' ? 'MASCULINO' : patient.sexo === 'F' ? 'FEMENINO' : 'NO ESPECIFICADO';
  const { fecha, hora } = formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion);
  const cama = patient.camaLabel || patient.camaId || 'Ambulatorio';
  const aseguradora = insurerDisplayName(patient.aseguradora);

  const alergias =
    (typeof patient.historiaClinicaNom004?.alergias === 'string' && patient.historiaClinicaNom004.alergias.trim()) ||
    (typeof patient.alergias === 'string' && patient.alergias.trim()) ||
    (typeof patient.acheSwift?.data?.alergias_lista === 'string' && (patient.acheSwift.data.alergias_lista as string).trim()) ||
    'SIN ALERGIAS CONOCIDAS / NEGADAS';

  const tieneAlergias =
    alergias !== 'SIN ALERGIAS CONOCIDAS / NEGADAS' &&
    !alergias.toLowerCase().includes('negad') &&
    !alergias.toLowerCase().includes('ningun') &&
    !alergias.toLowerCase().includes('sin alergias');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Brazalete y Carátula — ${escapeHtml(patient.nombre)} (${escapeHtml(folio)})</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f1f5f9; color: #0f172a; padding: 20px; }
    @media print {
      body { background: white; padding: 0; }
      .no-print { display: none !important; }
      .page-break { page-break-after: always; }
    }
    .toolbar { position: sticky; top: 0; z-index: 9999; background: #0f172a; color: #f8fafc; padding: 10px 16px; border-radius: 8px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 12px rgba(0,0,0,0.25); font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
    .btn { background: #0ea5e9; color: white; border: none; padding: 7px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 12px; }
    .btn:hover { background: #0284c7; }
    .wristband-strip {
      background: white;
      border: 2px dashed #0284c7;
      border-radius: 12px;
      padding: 16px 24px;
      width: 100%;
      max-width: 780px;
      margin: 0 auto 30px auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
    }
    .wb-hospital { font-size: 11px; font-weight: 800; text-transform: uppercase; color: #0284c7; }
    .wb-name { font-size: 20px; font-weight: 900; color: #0f172a; margin: 4px 0; }
    .wb-meta { font-size: 12px; color: #334155; display: flex; gap: 16px; font-weight: 600; }
    .wb-allergy {
      padding: 6px 12px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 900;
      text-transform: uppercase;
    }
    .wb-allergy.danger { background: #fee2e2; color: #b91c1c; border: 2px solid #ef4444; }
    .wb-allergy.neutral { background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; }
    .cover-sheet {
      background: white;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 36px;
      max-width: 780px;
      margin: 0 auto;
    }
    .cover-header { border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-start; }
    .cover-hosp { font-size: 20px; font-weight: 900; color: #0f172a; }
    .cover-sub { font-size: 12px; color: #64748b; margin-top: 2px; }
    .cover-folio { text-align: right; }
    .cover-folio-num { font-size: 22px; font-family: monospace; font-weight: 900; color: #0284c7; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-bottom: 24px; }
    .field { padding: 10px 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; }
    .field-label { font-size: 10px; font-weight: 800; text-transform: uppercase; color: #64748b; margin-bottom: 2px; }
    .field-value { font-size: 14px; font-weight: 700; color: #0f172a; }
    .allergy-banner {
      padding: 14px;
      border-radius: 8px;
      margin-bottom: 24px;
      font-weight: bold;
      font-size: 14px;
    }
    .allergy-banner.red { background: #fef2f2; border: 2px solid #ef4444; color: #991b1b; }
    .allergy-banner.gray { background: #f8fafc; border: 1px solid #e2e8f0; color: #475569; }
    .footer { text-align: center; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 16px; }
  </style>
</head>
<body>
  <div class="toolbar no-print">
    <div style="display:flex;align-items:center;gap:8px;">
      <span style="background:#0284c7;color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:4px;text-transform:uppercase;">Documento Oficial</span>
      <strong style="font-size:12.5px;">Brazalete y Carátula de Identificación</strong>
    </div>
    <div style="display:flex;gap:8px;">
      <button type="button" class="btn" onclick="window.print()">Imprimir (Ctrl+P)</button>
      <button type="button" class="btn" style="background:#334155;color:#e2e8f0;" onclick="window.close()">Cerrar</button>
    </div>
  </div>
  <div class="wristband-strip">
    <div>
      <div class="wb-hospital">${escapeHtml(hospName)}${hospLocation ? ` · ${escapeHtml(hospLocation)}` : ''}</div>
      <div class="wb-name">${escapeHtml(patient.nombre)}</div>
      <div class="wb-meta">
        <span>FOLIO: <strong>${escapeHtml(folio)}</strong></span>
        <span>EDAD: ${escapeHtml(edad)}</span>
        <span>SEXO: ${escapeHtml(sexo)}</span>
        <span>CAMA: ${escapeHtml(cama)}</span>
        <span>TRIAGE: ${escapeHtml(patient.prioridad)}</span>
      </div>
    </div>
    <div class="wb-allergy ${tieneAlergias ? 'danger' : 'neutral'}">
      ${tieneAlergias ? `⚠️ ALERGIAS: ${escapeHtml(alergias)}` : '✓ SIN ALERGIAS CONOCIDAS'}
    </div>
  </div>
  <div class="page-break"></div>
  <div class="cover-sheet">
    <div class="cover-header">
      <div>
        <div class="cover-hosp">${escapeHtml(hospName)}</div>
        <div class="cover-sub">${escapeHtml(hospLocation)}${hospLocation && hospPhone ? ' · ' : ''}${escapeHtml(hospPhone)}</div>
        <div class="cover-sub">${escapeHtml(b.subtitle || 'Expediente Clínico Electrónico Hospitalario')}</div>
      </div>
      <div class="cover-folio">
        <div style="font-size:10px; font-weight:800; color:#64748b; text-transform:uppercase;">Folio Institucional</div>
        <div class="cover-folio-num">${escapeHtml(folio)}</div>
        <div style="font-size:11px; font-weight:700; color:#0284c7;">PRIORIDAD ${escapeHtml(patient.prioridad).toUpperCase()}</div>
      </div>
    </div>
    <div class="allergy-banner ${tieneAlergias ? 'red' : 'gray'}">
      ${tieneAlergias ? `⚠️ ALERGIAS REPORTADAS: ${escapeHtml(alergias)}` : 'ESTADO DE ALERGIAS: Negadas o sin alergias registradas al ingreso.'}
    </div>
    <div class="grid">
      <div class="field">
        <div class="field-label">Nombre Completo del Paciente</div>
        <div class="field-value">${escapeHtml(patient.nombre)}</div>
      </div>
      <div class="field">
        <div class="field-label">Ubicación / Cama Asignada</div>
        <div class="field-value">${escapeHtml(cama)}</div>
      </div>
      <div class="field">
        <div class="field-label">Edad y Sexo Biológico</div>
        <div class="field-value">${escapeHtml(edad)} · ${escapeHtml(sexo)}</div>
      </div>
      <div class="field">
        <div class="field-label">Fecha de Nacimiento</div>
        <div class="field-value">${escapeHtml(nacimiento)}</div>
      </div>
      <div class="field">
        <div class="field-label">Fecha y Hora de Ingreso</div>
        <div class="field-value">${escapeHtml(fecha)} a las ${escapeHtml(hora)}</div>
      </div>
      <div class="field">
        <div class="field-label">Régimen / Aseguradora</div>
        <div class="field-value">${escapeHtml(aseguradora)}</div>
      </div>
      <div class="field">
        <div class="field-label">Póliza / Siniestro</div>
        <div class="field-value">${escapeHtml(patient.poliza || 'Particular / Directo')}${patient.siniestro ? ` · Sin: ${escapeHtml(patient.siniestro)}` : ''}</div>
      </div>
      <div class="field">
        <div class="field-label">Médico o Profesional que Atiende</div>
        <div class="field-value">${escapeHtml(patient.medicoAtencion || 'Servicio de Urgencias / Medicina General')}</div>
      </div>
    </div>
    <div class="footer">
      Documento oficial de identificación del paciente. Resguardo confidencial bajo la Ley General de Salud.
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank', 'width=840,height=960,menubar=no,toolbar=no');
  if (!win) {
    URL.revokeObjectURL(url);
    alert('El navegador bloqueó la ventana emergente. Permita pop-ups para imprimir el brazalete.');
    return null;
  }
  window.setTimeout(() => {
    try {
      URL.revokeObjectURL(url);
    } catch {}
  }, 120_000);
  return win;
}

