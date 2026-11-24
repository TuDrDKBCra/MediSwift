/**
 * Criterios AcheSwift → informe médico de aseguradora, portados a MediSwift.
 * Misma estructura de datos agregados: no repetir "NEGADO", compactar
 * antecedentes, omitir hábitos rutinarios (Adecuada/Diario/Urbana) y prosa SOAP
 * en el mismo orden que `generateSoapSummaryFromForm` / `buildExportData`.
 */
import type { Patient } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import type { UserProfile } from '../types/auth';
import { HOSPITAL_NAME, HOSPITAL_LOCATION } from '../constants/hospitalBranding';
import { resolveActivePrintBranding } from '../types/printConfig';
import { formatPatientFullName, physicianFields } from './pdfFormHelpers';
import { formatFechaLargaEs, ensurePeriod } from './resumenEngine';
import { stringifyHcValue } from './resolveMappedHcValue';
import { openFilePreview } from './filePreview';

const APP_LABELS: Record<string, string> = {
  app_cirugias: 'Cirugías',
  app_hosp: 'Hospitalizaciones',
  app_dm: 'DM',
  app_hta: 'HTA',
  app_tiroides: 'Tiroides',
  app_ca: 'Cáncer',
  app_alergias: 'Alergias',
  app_trauma: 'Traumatismos',
  app_transf: 'Transfusiones',
  app_infec: 'Infecciones',
  app_meds: 'Medicamentos',
  app_otros: 'Otros',
};

const APNP_LABELS: Record<string, string> = {
  apnp_tabaco: 'Tabaco',
  apnp_alcohol: 'Alcohol',
  apnp_drogas: 'Drogas',
  apnp_vivienda: 'Vivienda',
  apnp_alim: 'Alimentación',
};

const RUTINA = new Set(['adecuada', 'adecuados', 'buenos', 'buena', 'urbana', 'diario', 'diaria']);

const NEGACION_CAMPOS: Array<{ k: string; label: string }> = [
  { k: 'alergias_lista', label: 'alergias' },
  { k: 'app_alergias', label: 'alergias' },
  { k: 'app_trauma', label: 'traumatismos previos' },
  { k: 'app_cirugias', label: 'cirugías previas' },
  { k: 'app_hosp', label: 'hospitalizaciones previas' },
  { k: 'app_transf', label: 'transfusiones' },
  { k: 'app_infec', label: 'infecciones crónicas relevantes' },
  { k: 'app_dm', label: 'diabetes mellitus' },
  { k: 'app_hta', label: 'hipertensión arterial' },
  { k: 'app_tiroides', label: 'enfermedad tiroidea' },
  { k: 'app_ca', label: 'antecedente oncológico' },
  { k: 'app_meds', label: 'uso crónico de medicamentos' },
  { k: 'apnp_tabaco', label: 'tabaquismo' },
  { k: 'apnp_alcohol', label: 'alcoholismo' },
  { k: 'apnp_drogas', label: 'uso de sustancias' },
  { k: 'ahf_dm', label: 'diabetes heredofamiliar' },
  { k: 'ahf_hta', label: 'hipertensión heredofamiliar' },
  { k: 'ahf_cardio', label: 'cardiopatías heredofamiliares' },
  { k: 'ahf_ca', label: 'cáncer heredofamiliar' },
  { k: 'ahf_asma', label: 'asma/alergias heredofamiliares' },
  { k: 'dig_det', label: 'síntomas digestivos' },
  { k: 'resp_det', label: 'síntomas respiratorios' },
  { k: 'cv_det', label: 'síntomas cardiovasculares' },
  { k: 'gu_det', label: 'síntomas genitourinarios' },
  { k: 'sn_det', label: 'síntomas neurológicos' },
  { k: 'me_det', label: 'síntomas musculoesqueléticos' },
  { k: 'en_det', label: 'síntomas endocrinos' },
  { k: 'piel_det', label: 'síntomas dermatológicos' },
  { k: 'hem_det', label: 'síntomas hematológicos' },
];

function asRec(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' ? (val as Record<string, unknown>) : {};
}

export function hcNativeBag(patient: Patient, nota?: NotaMedicaNom004 | null): Record<string, unknown> {
  return {
    ...asRec(patient.acheSwift?.data),
    ...asRec(nota?.acheSwiftData),
    ...asRec(patient.historiaClinicaNom004 && (patient.historiaClinicaNom004 as NotaMedicaNom004).acheSwiftData),
  };
}

export function hcGet(patient: Patient, nota: NotaMedicaNom004 | null | undefined, key: string): string {
  const bag = hcNativeBag(patient, nota);
  const fromNative = stringifyHcValue(bag[key]);
  if (fromNative) return fromNative;
  const hc = nota || patient.historiaClinicaNom004;
  switch (key) {
    case 'motivo':
      return (hc?.motivoConsulta || '').trim();
    case 'padecimiento':
    case 'padecimiento_informe':
      return (hc?.padecimientoActual || '').trim();
    case 'dx':
      return (hc?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : '') || '').trim();
    case 'cie10':
      return (hc?.codigoCie10 || '').trim();
    case 'plan':
      return (hc?.tratamientoPlan || '').trim();
    case 'estudios':
      return (hc?.estudiosAuxiliares || '').trim();
    case 'pronostico':
      return (hc?.pronostico || '').trim();
    case 'habitus':
      return (hc?.exploracionFisica || '').trim();
    case 'n_poliza':
      return String(patient.poliza || hc?.siniestro?.nPoliza || '').trim();
    case 'n_siniestro':
      return String(patient.siniestro || hc?.siniestro?.nSiniestro || '').trim();
    case 'n_reporte':
      return String(hc?.siniestro?.nReporte || '').trim();
    case 'edad':
      return String(patient.edad ?? '').trim();
    case 'nombre':
    case 'nombres':
      return formatPatientFullName(patient) || patient.nombre || '';
    default:
      return '';
  }
}

export function esNegacionClinica(v: unknown): boolean {
  if (v == null) return true;
  const s = String(v)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!s) return true;
  if (
    /^(neg|negado|negados|negadas|niega|niegan|ninguno|ninguna|n\/?a|na|no|sin|sin datos|sin antecedentes|s\/d)$/i.test(
      s,
    )
  ) {
    return true;
  }
  if (/^(neg|niega)\.?$/i.test(s)) return true;
  if (/^negad[oa]s?\.?$/i.test(s)) return true;
  return false;
}

function esRelevanteApp(v: string): boolean {
  return !esNegacionClinica(v);
}

function formatListaEs(items: string[]): string {
  const a = items.filter(Boolean);
  if (!a.length) return '';
  if (a.length === 1) return a[0];
  if (a.length === 2) return `${a[0]} y ${a[1]}`;
  return `${a.slice(0, -1).join(', ')} y ${a[a.length - 1]}`;
}

/** Resumen APP: solo hallazgos positivos, si no → "Negado". */
export function buildAppResumen(patient: Patient, nota?: NotaMedicaNom004 | null): string {
  const bits: string[] = [];
  for (const [k, label] of Object.entries(APP_LABELS)) {
    const v = hcGet(patient, nota, k);
    if (esRelevanteApp(v)) bits.push(`${label}: ${v}`);
  }
  return bits.length ? bits.join('. ') : 'Negado';
}

/** Resumen APNP: omite "Adecuada / Diario / Urbana". */
export function buildApnpResumen(patient: Patient, nota?: NotaMedicaNom004 | null): string {
  const bits: string[] = [];
  for (const [k, label] of Object.entries(APNP_LABELS)) {
    const v = hcGet(patient, nota, k);
    if (esNegacionClinica(v)) continue;
    if (RUTINA.has(v.toLowerCase())) continue;
    bits.push(`${label}: ${v}`);
  }
  return bits.length ? bits.join('. ') : 'Negado';
}

export function construirFraseNegacionesFromHc(
  patient: Patient,
  nota?: NotaMedicaNom004 | null,
): { fraseNeg: string; positivos: string[] } {
  const g = (k: string) => hcGet(patient, nota, k);
  const ctx = `${g('motivo')} ${g('padecimiento')} ${g('dx')}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  void ctx;

  const negados: string[] = [];
  const positivos: string[] = [];
  const seenNeg: Record<string, boolean> = {};
  const seenPos: Record<string, boolean> = {};

  for (const { k, label } of NEGACION_CAMPOS) {
    const v = g(k);
    if (!v) continue;
    if (esNegacionClinica(v)) {
      if (!seenNeg[label]) {
        seenNeg[label] = true;
        negados.push(label);
      }
    } else if (/^niega\b/i.test(v) && v.length < 120) {
      const bajo = v.toLowerCase();
      if (!seenPos[`frase:${bajo}`]) {
        seenPos[`frase:${bajo}`] = true;
        positivos.push(v.replace(/\.$/, ''));
      }
    } else if (!seenPos[`${label}:${v}`]) {
      seenPos[`${label}:${v}`] = true;
      positivos.push(`${label.charAt(0).toUpperCase()}${label.slice(1)}: ${v.replace(/\.$/, '')}`);
    }
  }

  let listaNeg = negados;
  if (listaNeg.length > 8) {
    const prefer = [
      'alergias',
      'traumatismos previos',
      'cirugías previas',
      'tabaquismo',
      'alcoholismo',
      'diabetes mellitus',
      'hipertensión arterial',
    ];
    const filtered = prefer.filter((p) => listaNeg.includes(p));
    listaNeg = filtered.length ? filtered : listaNeg.slice(0, 5);
  }

  return {
    fraseNeg: listaNeg.length ? `Niega ${formatListaEs(listaNeg)}.` : '',
    positivos: positivos.slice(0, 8),
  };
}

function vitalsToProse(patient: Patient, nota?: NotaMedicaNom004 | null): string {
  const g = (k: string) => hcGet(patient, nota, k);
  const sv = patient.signosVitales;
  const parts: string[] = [];
  const pa = g('pa') || sv?.ta || '';
  const fc = g('fc') || (sv?.fc != null ? String(sv.fc) : '');
  const fr = g('fr') || (sv?.fr != null ? String(sv.fr) : '');
  const temp = g('temp') || (sv?.temp != null ? String(sv.temp) : '');
  const sato2 = g('sato2') || (sv?.satO2 != null ? String(sv.satO2) : '');
  const peso = g('peso');
  const talla = g('talla');
  if (pa) parts.push(`presión arterial de ${pa} mmHg`);
  if (fc) parts.push(`frecuencia cardiaca de ${fc} latidos por minuto`);
  if (fr) parts.push(`frecuencia respiratoria de ${fr} respiraciones por minuto`);
  if (temp) parts.push(`temperatura de ${temp} °C`);
  if (sato2) parts.push(`saturación de oxígeno del ${sato2}%`);
  if (peso) parts.push(`peso de ${peso} kg`);
  if (talla) parts.push(`talla de ${talla} cm`);
  if (!parts.length) return '';
  if (parts.length === 1) return parts[0];
  const last = parts.pop()!;
  return `${parts.join(', ')} y ${last}`;
}

/** Misma prosa SOAP que AcheSwift `generateSoapSummaryFromForm`. */
export function generateSoapSummaryFromHc(
  patient: Patient,
  nota?: NotaMedicaNom004 | null,
): string[] {
  const g = (k: string) => hcGet(patient, nota, k);
  const paragraphs: string[] = [];
  const nombre = formatPatientFullName(patient) || patient.nombre || 'Paciente';
  const edadRaw = (g('edad') || String(patient.edad ?? '')).replace(/\s*años?/i, '').trim() || '—';
  const fecha = formatFechaLargaEs(g('fecha_hc') || patient.fechaIngreso, patient.horaRecepcion);
  const motivo = g('motivo');
  const padecimiento = g('padecimiento') || g('padecimiento_informe');
  const exploracion = g('habitus');
  const dx = g('dx');
  const plan = g('plan');
  const estudios = g('estudios');
  const cie = g('cie10');

  const branding = resolveActivePrintBranding();
  const hospLabelIntro = branding.name || (branding.isFlagship ? HOSPITAL_NAME : 'la unidad médica');
  let intro = `${nombre}, de ${edadRaw} años de edad, acudió al servicio de urgencias de ${hospLabelIntro} el ${fecha}`;
  if (motivo) intro += ` por ${motivo.replace(/\.$/, '')}`;
  intro += '.';
  paragraphs.push(intro);

  if (padecimiento) paragraphs.push(ensurePeriod(padecimiento));

  const ant = construirFraseNegacionesFromHc(patient, nota);
  if (ant.fraseNeg || ant.positivos.length) {
    const bits: string[] = [];
    if (ant.positivos.length) bits.push(ant.positivos.join('; '));
    if (ant.fraseNeg) bits.push(ant.fraseNeg.replace(/\.$/, ''));
    paragraphs.push(ensurePeriod(`Antecedentes de importancia: ${bits.join('. ') || 'sin datos adicionales de relevancia'}`));
  }

  const vitals = vitalsToProse(patient, nota);
  if (vitals && exploracion) {
    paragraphs.push(
      ensurePeriod(
        `En la valoración se documentaron los siguientes signos vitales: ${vitals}. A la exploración: ${exploracion.replace(/\.$/, '')}`,
      ),
    );
  } else if (vitals) {
    paragraphs.push(ensurePeriod(`En la valoración se documentaron los siguientes signos vitales: ${vitals}`));
  } else if (exploracion) {
    paragraphs.push(ensurePeriod(`A la exploración física: ${exploracion.replace(/\.$/, '')}`));
  }

  const dxParts = [dx, cie ? `código CIE-10 ${cie}` : ''].filter(Boolean);
  if (dxParts.length) {
    paragraphs.push(ensurePeriod(`Como impresión diagnóstica se establece ${dxParts.join(', ')}`));
  }

  const planParts: string[] = [];
  if (plan) planParts.push(plan.replace(/\.$/, ''));
  if (estudios) planParts.push(`se solicitan estudios: ${estudios.replace(/\.$/, '')}`);
  if (planParts.length) {
    paragraphs.push(ensurePeriod(`Se indica ${planParts.join('. ')}`));
  } else if (!padecimiento && !dxParts.length) {
    paragraphs.push(
      'Se realizó valoración clínica en urgencias y se definieron indicaciones de manejo y seguimiento según evolución.',
    );
  }

  return paragraphs.filter(Boolean);
}

export interface InformeExportPayload {
  paciente: { nombre: string; edad: string; genero: string };
  medico: { nombre: string; cedula: string; especialidad: string };
  clinica: {
    fecha_hc: string;
    motivo: string;
    padecimiento: string;
    diagnosticos: string;
    plan: string;
    estudios: string;
    pronostico: string;
    app: string;
    apnp: string;
    go: string;
  };
  aseguradora: {
    n_siniestro: string;
    n_poliza: string;
    n_reporte: string;
    n_inciso: string;
    cie10: string;
  };
}

export function buildInformeExportFromHc(
  patient: Patient,
  profile?: UserProfile | null,
  nota?: NotaMedicaNom004 | null,
): InformeExportPayload {
  const g = (k: string) => hcGet(patient, nota, k);
  const medico = physicianFields(profile);
  return {
    paciente: {
      nombre: formatPatientFullName(patient) || patient.nombre || '',
      edad: g('edad') || String(patient.edad ?? ''),
      genero: g('genero') || (patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : ''),
    },
    medico: {
      nombre: g('med_nombre') || medico.nombre,
      cedula: g('med_cedula') || medico.cedula,
      especialidad: g('med_caracter') || medico.especialidad || 'Médico General',
    },
    clinica: {
      fecha_hc: g('fecha_hc') || patient.fechaIngreso || '',
      motivo: g('motivo'),
      padecimiento: g('padecimiento') || g('padecimiento_informe'),
      diagnosticos: g('dx'),
      plan: g('plan'),
      estudios: g('estudios'),
      pronostico: g('pronostico'),
      app: buildAppResumen(patient, nota),
      apnp: buildApnpResumen(patient, nota),
      go: [g('go_g'), g('go_p'), g('go_c'), g('go_a')].filter(Boolean).join(' '),
    },
    aseguradora: {
      n_siniestro: g('n_siniestro'),
      n_poliza: g('n_poliza'),
      n_reporte: g('n_reporte'),
      n_inciso: g('n_inciso'),
      cie10: g('cie10'),
    },
  };
}

function livePatient(patient: Patient, nota?: NotaMedicaNom004 | null): Patient {
  return {
    ...patient,
    historiaClinicaNom004: nota || patient.historiaClinicaNom004,
    acheSwift: {
      data: hcNativeBag(patient, nota),
      rev: patient.acheSwift?.rev || Date.now(),
      savedAt: patient.acheSwift?.savedAt || new Date().toISOString(),
      source: patient.acheSwift?.source || 'medi-swift',
    },
  };
}

/** Informe de aseguradora universal (Quálitas, CHUBB, PEMEX o cualquier compañía/convenio con formato o plantilla asignada); si aún no existe formato asignado, genera el informe hospitalario. */
export async function previewOrDownloadInformeAseguradora(
  patient: Patient,
  nota: NotaMedicaNom004 | null | undefined,
  profile?: UserProfile | null,
): Promise<void> {
  const p = livePatient(patient, nota);
  const { PdfExportService } = await import('../services/PdfExportService');
  try {
    const handled = await PdfExportService.generateInsurerPdf(p, profile);
    if (handled) return;
  } catch (err) {
    console.warn('[informeAcheSwiftParity] Fallback a informe hospitalario:', err);
  }
  await generateInformeHospitalarioPdf(p, nota, profile);
}

export async function generateInformeHospitalarioPdf(
  patient: Patient,
  nota?: NotaMedicaNom004 | null,
  profile?: UserProfile | null,
): Promise<void> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const data = buildInformeExportFromHc(patient, profile, nota);
  const paragraphs = generateSoapSummaryFromHc(patient, nota);
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const fontBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const pageW = 612;
  const pageH = 792;
  const mx = 54;
  let page = pdfDoc.addPage([pageW, pageH]);
  let y = pageH - 48;
  const navy = rgb(0.12, 0.3, 0.47);
  const body = rgb(0.12, 0.16, 0.22);
  const muted = rgb(0.39, 0.45, 0.55);

  const wrap = (text: string, size: number, bold = false, maxW = pageW - mx * 2) => {
    const f = bold ? fontBold : font;
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let line = '';
    for (const w of words) {
      const trial = line ? `${line} ${w}` : w;
      if (f.widthOfTextAtSize(trial, size) <= maxW) line = trial;
      else {
        if (line) lines.push(line);
        line = w;
      }
    }
    if (line) lines.push(line);
    return lines;
  };

  const draw = (text: string, size: number, opts?: { bold?: boolean; center?: boolean; color?: ReturnType<typeof rgb> }) => {
    const lines = wrap(text, size, opts?.bold);
    const f = opts?.bold ? fontBold : font;
    const color = opts?.color || body;
    for (const ln of lines) {
      if (y < 64) {
        page = pdfDoc.addPage([pageW, pageH]);
        y = pageH - 48;
      }
      const w = f.widthOfTextAtSize(ln, size);
      const x = opts?.center ? (pageW - w) / 2 : mx;
      page.drawText(ln, { x, y: y - size, size, font: f, color });
      y -= size + 4;
    }
  };

  draw(data.paciente.nombre ? (patient.aseguradora || 'Informe de aseguradora') : 'Informe de aseguradora', 9, {
    bold: true,
    center: true,
    color: navy,
  });
  y -= 2;
  draw('INFORME MÉDICO OFICIAL DE ATENCIÓN Y RESUMEN CLÍNICO', 13, { bold: true, center: true, color: body });
  const branding = resolveActivePrintBranding();
  const footerPlace = [
    branding.name || (branding.isFlagship ? HOSPITAL_NAME : ''),
    branding.address || (branding.isFlagship ? HOSPITAL_LOCATION : ''),
  ]
    .filter(Boolean)
    .join(' · ');
  if (footerPlace) {
    draw(footerPlace, 9, { center: true, color: muted });
  }
  y -= 8;
  page.drawLine({ start: { x: mx, y }, end: { x: pageW - mx, y }, thickness: 1.5, color: navy });
  y -= 16;

  const idLines = [
    `Paciente: ${data.paciente.nombre || '—'}`,
    `Edad: ${data.paciente.edad || '—'}`,
    `Aseguradora: ${patient.aseguradora || '—'}`,
    `Fecha: ${formatFechaLargaEs(data.clinica.fecha_hc || patient.fechaIngreso)}`,
    data.aseguradora.n_siniestro ? `Siniestro: ${data.aseguradora.n_siniestro}` : '',
    data.aseguradora.n_poliza ? `Póliza: ${data.aseguradora.n_poliza}` : '',
  ].filter(Boolean);
  for (const ln of idLines) draw(ln, 10, { bold: true });
  y -= 10;

  for (const p of paragraphs) {
    draw(p, 11);
    y -= 8;
  }

  y -= 24;
  if (y < 120) {
    page = pdfDoc.addPage([pageW, pageH]);
    y = 160;
  }
  const ruleW = 260;
  const ruleX = (pageW - ruleW) / 2;
  page.drawLine({ start: { x: ruleX, y }, end: { x: ruleX + ruleW, y }, thickness: 0.8, color: body });
  y -= 14;
  draw(data.medico.nombre || '—', 11, { bold: true, center: true });
  if (data.medico.cedula) draw(`Cédula Profesional: ${data.medico.cedula}`, 9, { center: true, color: muted });
  if (data.medico.especialidad && data.medico.especialidad !== 'Médico General') {
    draw(data.medico.especialidad, 9, { center: true, color: muted });
  }

  const bytes = await pdfDoc.save();
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
  const fecha = new Date().toISOString().slice(0, 10);
  const aseg = (patient.aseguradora || 'Aseguradora').replace(/\s+/g, '_').slice(0, 24);
  const nom = (data.paciente.nombre || 'Paciente').replace(/\s+/g, '_').slice(0, 40);
  openFilePreview({
    blob,
    filename: `Informe_${aseg}_${nom}_${fecha}.pdf`,
    title: 'Informe médico de aseguradora',
  });
}
