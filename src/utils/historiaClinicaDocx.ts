/**
 * Historia clínica hospitalaria.
 * Plantilla: formato oficial en blanco (membrete + estructura del hospital).
 * Solo se sustituyen los textos-placeholder por datos del paciente actual.
 * NUNCA se usa un expediente de otro paciente como base.
 */
import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { NotaMedicaNom004 } from '../types/nom004';
import {
  buildTratamientoCompleto,
  formatSignosVitales,
  patientSexo,
  physicianFields,
} from './pdfFormHelpers.ts';
import { ageLabel } from './patientAge.ts';
import { formatBirthDate } from './datetime.ts';
import { openFilePreview } from './filePreview.ts';
import { buildClinicalFileName } from './clinicalFileName.ts';

/** Plantilla en blanco del hospital (≈3.4 MB, con logo). Cache-bust en fetch. */
export const HISTORIA_CLINICA_TEMPLATE_URL =
  '/templates/historia_clinica/historia_clinica_plantilla.docx';

const TEMPLATE_VERSION = '2026-07-21-blank-v3';

function stripIllegalXmlChars(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}

function sanitizeOoxmlText(text: string): string {
  return stripIllegalXmlChars(text ?? '')
    .replace(/\r\n/g, ' · ')
    .replace(/[\r\n]/g, ' · ')
    .replace(/\t/g, ' ')
    .replace(/\u00A0/g, ' ')
    .replace(/[—–]/g, '-')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function escapeXml(text: string): string {
  return sanitizeOoxmlText(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function dash(v?: string | null): string {
  const t = sanitizeOoxmlText(v ?? '');
  return t || '-';
}

/**
 * Reemplaza la N-ésima aparición de un <w:t>…</w:t> con texto exacto.
 */
function replaceWtExact(
  xml: string,
  search: string,
  replacement: string,
  occurrence = 1,
): string {
  const value = escapeXml(replacement ?? '');
  let count = 0;
  return xml.replace(/<w:t([^>]*)>([^<]*)<\/w:t>/g, (full, attrs, text) => {
    if (text !== search) return full;
    count += 1;
    if (count !== occurrence) return full;
    const needsSpace =
      value !== value.trim() || value.includes('  ') || value.startsWith(' ') || value.endsWith(' ');
    const hasSpace = /xml:space=/.test(attrs);
    const newAttrs = hasSpace || !needsSpace ? attrs : `${attrs} xml:space="preserve"`;
    return `<w:t${newAttrs}>${value}</w:t>`;
  });
}

/** Cuenta cuántas veces aparece un texto exacto en w:t. */
function countWt(xml: string, search: string): number {
  let n = 0;
  const re = /<w:t[^>]*>([^<]*)<\/w:t>/g;
  let m;
  while ((m = re.exec(xml))) {
    if (m[1] === search) n += 1;
  }
  return n;
}

/**
 * Rellena la plantilla oficial en blanco con datos del paciente de la app.
 */
export function fillHistoriaClinicaTemplateXml(
  documentXml: string,
  patient: Patient,
  profile?: UserProfile | null,
  notaOverride?: NotaMedicaNom004 | null,
): string {
  const hc = notaOverride ?? patient.historiaClinicaNom004;
  const sv = patient.signosVitales;
  const medico = physicianFields(profile);
  const sexo = patientSexo(patient);
  const sexoLabel = sexo === 'M' ? 'Masculino' : sexo === 'F' ? 'Femenino' : '-';
  const edadNum =
    ageLabel(patient).replace(/\s*años?/i, '').trim() || String(patient.edad ?? '-');

  let fechaNac = '-';
  if (patient.fechaNacimiento) {
    const raw = formatBirthDate(patient.fechaNacimiento);
    if (raw && raw !== '—') {
      try {
        fechaNac = new Date(
          patient.fechaNacimiento.includes('T')
            ? patient.fechaNacimiento
            : `${patient.fechaNacimiento}T12:00:00`,
        ).toLocaleDateString('es-MX');
      } catch {
        fechaNac = raw;
      }
    }
  }

  const diagnostico = [hc?.diagnostico?.trim(), hc?.codigoCie10?.trim() ? `CIE-10: ${hc.codigoCie10.trim()}` : '']
    .filter(Boolean)
    .join(' · ');

  const plan = buildTratamientoCompleto(patient, hc || undefined) || hc?.tratamientoPlan || '-';
  const estudios = [
    hc?.estudiosAuxiliares?.trim(),
    patient.solicitudes?.lab?.trim() ? `Lab: ${patient.solicitudes.lab.trim()}` : '',
    patient.solicitudes?.imaging?.trim() ? `Imagen: ${patient.solicitudes.imaging.trim()}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const exploracion =
    hc?.exploracionFisica?.trim() ||
    [formatSignosVitales(patient), sv?.notasTriage ? `Triage: ${sv.notasTriage}` : '']
      .filter(Boolean)
      .join('. ') ||
    '';

  const medicoNombre = medico.nombre
    ? (medico.nombre.match(/^dr\.?\s/i) ? medico.nombre : `DR. ${medico.nombre}`).toUpperCase()
    : 'DR. ________________';
  const medicoCedula = medico.cedula
    ? `Cédula profesional: ${medico.cedula}`
    : 'Cédula profesional: ________________';

  let xml = documentXml;

  // —— Ficha (placeholders exactos de la plantilla en blanco) ——
  xml = replaceWtExact(xml, 'Nombre(s), apellido paterno, apellido materno', dash(patient.nombre));
  xml = replaceWtExact(xml, 'Seleccionar aseguradora', dash(patient.aseguradora));
  xml = replaceWtExact(xml, 'Haga clic aquí o pulse para escribir una fecha.', fechaNac);
  xml = replaceWtExact(xml, 'años', `${edadNum} años`);
  xml = replaceWtExact(xml, 'Elige un elemento.', sexoLabel);

  // "Haz clic…" demografía (8 apariciones en la plantilla)
  const haz = 'Haz clic o pulse aquí para escribir texto.';
  const hazCount = countWt(xml, haz);
  // orden en plantilla: dirección, origen, ocupación, estado civil, religión, escolaridad, hemotipo, fuente
  const hazValues = [
    '-', // dirección
    '-', // origen
    '-', // ocupación
    '-', // estado civil
    '-', // religión
    '-', // escolaridad
    '-', // hemotipo
    dash(profile?.telefono) === '-' ? 'DIRECTA' : dash(profile?.telefono), // fuente / contacto
  ];
  for (let i = 0; i < hazCount; i += 1) {
    // siempre la 1ª restante: tras cada replace la siguiente pasa a ser occurrence 1
    xml = replaceWtExact(xml, haz, hazValues[i] ?? '-', 1);
  }

  xml = replaceWtExact(xml, 'NA', dash(profile?.email) === '-' ? 'NA' : dash(profile?.email));

  // Motivo y padecimiento (2× "¿Por qué vino?")
  xml = replaceWtExact(xml, '¿Por qué vino?', dash(hc?.motivoConsulta || patient.mecanismo), 1);
  xml = replaceWtExact(xml, '¿Por qué vino?', dash(hc?.padecimientoActual), 1);

  // Antecedentes: si hay texto real, poner en el primer / 2º / 10º NEGADO según bloque
  const antHeredo = hc?.antecedentesHeredofamiliares?.trim();
  const antNoPat = hc?.antecedentesPersonalesNoPatologicos?.trim();
  const antPat = hc?.antecedentesPersonalesPatologicos?.trim();
  const interr = hc?.interrogatorioAparatosSistemas?.trim();

  if (antHeredo && antHeredo.toUpperCase() !== 'NEGADO') {
    xml = replaceWtExact(xml, 'NEGADO', antHeredo.slice(0, 280), 1);
  }
  if (antNoPat && antNoPat.toUpperCase() !== 'NEGADO') {
    xml = replaceWtExact(xml, 'NEGADO', antNoPat.slice(0, 280), 2);
  }
  if (antPat && antPat.toUpperCase() !== 'NEGADO') {
    xml = replaceWtExact(xml, 'NEGADO', antPat.slice(0, 280), 10);
  }
  if (interr && interr.toUpperCase() !== 'NEGADO') {
    xml = replaceWtExact(xml, 'NEGADO', interr.slice(0, 280), 16);
  }

  // Signos vitales
  if (sv?.ta) xml = replaceWtExact(xml, 'PA:', `PA: ${dash(sv.ta)}`);
  if (sv?.fc) xml = replaceWtExact(xml, 'FC:', `FC: ${dash(sv.fc)}`);
  if (sv?.fr) xml = replaceWtExact(xml, 'FR:', `FR: ${dash(sv.fr)}`);
  if (sv?.temp) xml = replaceWtExact(xml, 'TEMP:', `TEMP: ${dash(sv.temp)}`);

  // Exploración: si hay texto del paciente, sustituir el párrafo de habitus largo si existe
  if (exploracion) {
    const habitus =
      ' A LA CRONOLOGICA, SIN MOVIMIENTOS ANORMALES, MARCHA NORMAL, ACTITUD LIBREMENTE ELEGIDA, COOPERADOR A LA EXPLORACION, ORIENTADO DENTRO LAS TRES ESFERAS. GLASGOW 15';
    if (xml.includes(habitus)) {
      xml = replaceWtExact(xml, habitus, ` ${exploracion}`);
    } else {
      // plantilla puede tener habitus en un solo run distinto
      const alt =
        'EDAD APARENTE IGUAL A LA CRONOLOGICA, SIN MOVIMIENTOS ANORMALES, MARCHA NORMAL, ACTITUD LIBREMENTE ELEGIDA, COOPERADOR A LA EXPLORACION, ORIENTADO DENTRO LAS TRES ESFERAS. GLASGOW 15';
      if (countWt(xml, alt) > 0) {
        xml = replaceWtExact(xml, alt, exploracion);
      }
    }
  }

  xml = replaceWtExact(xml, 'NO REALIZADOS', estudios || 'NO REALIZADOS');
  xml = replaceWtExact(xml, 'PLAN DE MANEJO:', `PLAN DE MANEJO: ${dash(plan)}`);
  xml = replaceWtExact(xml, 'DIAGNÓSTICO:', `DIAGNÓSTICO: ${dash(diagnostico)}`);
  xml = replaceWtExact(xml, 'DR. JOSÉ LUIS BELTRÁN HERNÁNDEZ', medicoNombre);
  xml = replaceWtExact(xml, 'Cédula profesional: 12851652', medicoCedula);
  xml = replaceWtExact(xml, 'NO. DE EXPEDIENTE', `NO. DE EXPEDIENTE: ${patient.id}`);
  xml = replaceWtExact(xml, 'URGENCIAS', 'URGENCIAS');

  // Seguridad: jamás debe quedar el paciente de ejemplo en el XML
  if (/Alma Emma|Valdez Rojo/i.test(xml)) {
    throw new Error(
      'Error interno: la plantilla de HC contenía datos de otro paciente. Se abortó la descarga.',
    );
  }

  return xml;
}

/**
 * Genera el Word de historia clínica del paciente activo.
 */
export async function downloadHistoriaClinicaDocx(
  patient: Patient,
  profile?: UserProfile | null,
  notaOverride?: NotaMedicaNom004 | null,
): Promise<void> {
  if (!patient?.id || !patient?.nombre?.trim()) {
    throw new Error('Seleccione un paciente válido antes de generar la historia clínica.');
  }

  const url = `${HISTORIA_CLINICA_TEMPLATE_URL}?v=${TEMPLATE_VERSION}`;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(
      'No se encontró la plantilla en blanco de historia clínica. Contacte al administrador.',
    );
  }

  const buf = await res.arrayBuffer();
  // Plantilla en blanco ≈ 3 MB; si es el archivo chico de ejemplo, abortar
  if (buf.byteLength < 500_000) {
    throw new Error(
      'La plantilla de HC en el servidor es incorrecta (archivo de ejemplo). Debe usarse el formato en blanco del hospital.',
    );
  }

  const PizZip = (await import('pizzip')).default;
  const zip = new PizZip(buf);
  const docFile = zip.file('word/document.xml');
  if (!docFile) throw new Error('Plantilla Word inválida (sin document.xml).');

  const originalXml = new TextDecoder('utf-8').decode(docFile.asUint8Array());

  // Debe ser plantilla en blanco, no un expediente ya lleno
  if (/Alma Emma|Valdez Rojo/i.test(originalXml)) {
    throw new Error(
      'La plantilla del servidor aún tiene datos de un paciente de ejemplo. No se generará el archivo.',
    );
  }
  if (!originalXml.includes('Nombre(s), apellido paterno, apellido materno')) {
    throw new Error(
      'La plantilla de HC no es el formato oficial en blanco del hospital.',
    );
  }

  const filled = fillHistoriaClinicaTemplateXml(originalXml, patient, profile, notaOverride);
  zip.file('word/document.xml', filled);

  // Header/footer: solo médico si aparece el nombre fijo
  for (const name of ['word/header1.xml', 'word/header2.xml', 'word/footer1.xml', 'word/footer2.xml']) {
    const f = zip.file(name);
    if (!f) continue;
    let h = new TextDecoder('utf-8').decode(f.asUint8Array());
    const medico = physicianFields(profile);
    if (medico.nombre) {
      const medicoNombre = (medico.nombre.match(/^dr\.?\s/i) ? medico.nombre : `DR. ${medico.nombre}`).toUpperCase();
      h = replaceWtExact(h, 'DR. JOSÉ LUIS BELTRÁN HERNÁNDEZ', medicoNombre);
      if (medico.cedula) {
        h = replaceWtExact(h, 'Cédula profesional: 12851652', `Cédula profesional: ${medico.cedula}`);
        h = replaceWtExact(h, '12851652', medico.cedula);
      }
    }
    zip.file(name, h);
  }

  const bytes = zip.generate({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);

  // Verificación final del XML empaquetado
  const check = new PizZip(copy);
  const checkXml = check.file('word/document.xml')?.asText() ?? '';
  if (/Alma Emma|Valdez Rojo/i.test(checkXml)) {
    throw new Error('Se detectaron datos ajenos en el archivo final. No se descargará.');
  }
  if (!checkXml.includes(escapeXml(patient.nombre).slice(0, 20)) && !checkXml.includes(patient.nombre.slice(0, 15))) {
    // nombre puede tener caracteres escapados; al menos no debe quedar el placeholder
    if (checkXml.includes('Nombre(s), apellido paterno, apellido materno')) {
      throw new Error('No se pudo escribir el nombre del paciente en la historia clínica.');
    }
  }

  const out = new Blob([copy], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });

  const _safe = patient.nombre
    .replace(/[^\w\sÁÉÍÓÚáéíóúñÑ-]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 80);

  const docxFilename = buildClinicalFileName({
    docType: 'historia_clinica',
    aseguradora: patient.aseguradora || patient.expediente,
    patientNombre: patient.nombre,
    patient,
    fecha: patient.fechaAtencion || patient.fechaIngreso || patient.fecha,
    extension: 'docx',
  });

  openFilePreview({
    blob: out,
    filename: docxFilename,
    title: `Historia clínica — ${patient.nombre}`,
  });
}

export const buildHistoriaClinicaDocx = downloadHistoriaClinicaDocx;
