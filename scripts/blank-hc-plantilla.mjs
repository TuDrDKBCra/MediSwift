/**
 * Convierte la HC de ejemplo (1HC) en plantilla con marcadores únicos «…»
 * que la app rellena sin reescribir la estructura del Word.
 */
import PizZip from 'pizzip';
import fs from 'fs';

const SRC = 'C:/Users/Jose/Desktop/1HC - SACAR COPIA A ESTE.docx';
const DEST = 'public/templates/historia_clinica/historia_clinica_plantilla.docx';
const DEST2 = 'public/templates/aseguradoras/historia_clinica/historia_clinica.docx';

function replaceWtExact(xml, search, replacement, occurrence = 1) {
  let count = 0;
  return xml.replace(/<w:t([^>]*)>([^<]*)<\/w:t>/g, (full, attrs, text) => {
    if (text !== search) return full;
    count += 1;
    if (count !== occurrence) return full;
    const space = replacement.includes(' ') ? ' xml:space="preserve"' : '';
    const hasSpace = /xml:space=/.test(attrs);
    const newAttrs = hasSpace ? attrs : attrs + space;
    return `<w:t${newAttrs}>${replacement}</w:t>`;
  });
}

function clearWt(xml, search, occurrence = 1) {
  return replaceWtExact(xml, search, '', occurrence);
}

let zip = new PizZip(fs.readFileSync(SRC));
let xml = new TextDecoder('utf-8').decode(zip.file('word/document.xml').asUint8Array());

// Ficha
xml = replaceWtExact(xml, 'Alma Emma Valdez Rojo', '«NOMBRE»');
xml = replaceWtExact(xml, 'Qu', '«ASEGURADORA»');
xml = replaceWtExact(xml, 'álitas', '');
xml = replaceWtExact(xml, '10/11/1970', '«FECHA_NAC»');
xml = replaceWtExact(xml, '55 ', '«EDAD» ');
xml = replaceWtExact(xml, 'Femenino', '«SEXO»');
// demografía ejemplo
xml = replaceWtExact(xml, 'Mexicali', '«ORIGEN»');
xml = replaceWtExact(xml, 'Empleada de RH en S', '«OCUPACION»');
xml = replaceWtExact(xml, 'SA ', '');
xml = replaceWtExact(xml, 'Gob', '');
xml = replaceWtExact(xml, ' Estatal', '');
xml = replaceWtExact(xml, 'Católica', '«RELIGION»');
xml = replaceWtExact(xml, 'Licenciatura', '«ESCOLARIDAD»');
xml = replaceWtExact(xml, ' en ', '');
xml = replaceWtExact(xml, 'ciencias', '');
xml = replaceWtExact(xml, 'computacionales', '');
xml = replaceWtExact(xml, 'A+', '«HEMOTIPO»');
xml = replaceWtExact(xml, 'DIRECTA', '«FUENTE»');

// Motivo (2 runs)
xml = replaceWtExact(xml, 'Accidente automovilístico de 24 horas de', '«MOTIVO»');
xml = replaceWtExact(xml, 'sde su ocurrencia', '');

// Padecimiento (varios runs) — dejar todo en el primero y vaciar resto
xml = replaceWtExact(
  xml,
  'Femenino de 55 años tuvo accidente automovilístico a las 3 PM con exposición al sol constante hasta las 5 PM. Presentó impacto lateral provocando latigazo cervical y compresión leve en su hemicuerpo izquierdo contra el interior del vehículo por inercia del impacto y provocando dolor en muñeca izquierda ',
  '«PADECIMIENTO»',
);
xml = replaceWtExact(xml, 'leve', '');
xml = replaceWtExact(
  xml,
  ' pero con entumecimiento de zona inervada por nervio mediano y discreta disminución de la fuerza e hiposensibilidad aunada.',
  '',
);
// primer cervicalgia del padecimiento
xml = replaceWtExact(
  xml,
  'Presenta cervicalgia 6-7/10 que empeora a la movilización de la columna dorsal con discreta rigidez cervical y se palpa en dorso y cervicales zonas de contracturas musculares.',
  '',
  1,
);
xml = replaceWtExact(
  xml,
  'Maniobra de rascado de Apley positiva para ambos hombros, predominante derecho por lesión de manguito rotador antigua ya conocida y positivo siendo nuevo hallazgo en hombro izquierdo, directamente derivado del siniestro.',
  '',
);

// Interrogatorio músculo
xml = replaceWtExact(xml, 'DOLOR EN CUELLO, HOMBROS, ESPALDA Y CONTRACTURA MUSCULAR', '«INTERROGATORIO»');

// Exploración: habitus genérico se mantiene; cervicalgia en cuello → exploración app
xml = replaceWtExact(
  xml,
  'Presenta cervicalgia 6-7/10 que empeora a la movilización de la columna dorsal con discreta rigidez cervical y se palpa en dorso y cervicales zonas de contracturas musculares.',
  '«EXPLORACION»',
  1,
);
xml = replaceWtExact(xml, 'SIN RESTRICCION A LA MOVILIDA', '«EXPLORACION_EXT»');
xml = replaceWtExact(xml, 'D. MANIOBRA DE RASCADO DE APLEY POSITIVA.', '');

// Estudios / plan / dx
xml = replaceWtExact(xml, 'NA', '«ESTUDIOS»');
xml = replaceWtExact(
  xml,
  'ANALGESIA/ANTIINFLAMATORIOS + RELAJANTE MUSCULAR + ANALGESIA/ANTIINFLAMATORIO TOPICO.',
  '«PLAN»',
);
xml = replaceWtExact(xml, 'S134 ESGUINCES Y TORCEDURAS ', '«DIAGNOSTICO»');
xml = replaceWtExact(xml, 'DE LA COLUMNA CERVICAL', '');
xml = replaceWtExact(xml, 'M624 CONTRACTURA MUSCULAR', '');
xml = replaceWtExact(xml, 'M549 DORSALGIA, NO ESPECIFICADA', '');
xml = replaceWtExact(xml, 'M545 LUMBAGO NO ESPECIFICADO', '');

// Expediente vacío
xml = replaceWtExact(xml, 'NO. DE EXPEDIENTE', 'NO. DE EXPEDIENTE: «EXPEDIENTE»');

// Signos: etiquetas se completan al llenar
xml = replaceWtExact(xml, 'PA:', 'PA: «PA»');
xml = replaceWtExact(xml, 'FC:', 'FC: «FC»');
xml = replaceWtExact(xml, 'FR:', 'FR: «FR»');
xml = replaceWtExact(xml, 'TEMP:', 'TEMP: «TEMP»');

// Médico
xml = replaceWtExact(xml, 'JOSÉ LUIS BELTRÁN HERNÁNDEZ', '«MEDICO»');
xml = replaceWtExact(xml, '12851652', '«CEDULA»');

// Antecedentes patológicos OTRAS / observaciones
xml = replaceWtExact(xml, 'NEGADO', '«ANT_PAT»', 1); // first after CIRUGIAS - actually first NEGADO is CIRUGIAS
// leave NEGADO defaults for checkboxes; put ant heredo in OBSERVACIONES empty and ant no pat/pat in OTRAS
// OTRAS: is NEGADO occurrence after OTRAS - index carefully
// We'll put antPat in the last NEGADO before MEDICAMENTOS - skip for blank, fill at runtime

zip.file('word/document.xml', xml);
const out = zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
fs.writeFileSync(DEST, out);
fs.writeFileSync(DEST2, out);
console.log('Wrote blank plantilla', DEST, out.length);

// verify markers
const z2 = new PizZip(out);
const x2 = z2.file('word/document.xml').asText();
const markers = [...x2.matchAll(/«[A-Z_]+»/g)].map((m) => m[0]);
console.log('markers', [...new Set(markers)].join(', '));
