import PizZip from 'pizzip';
import fs from 'fs';
import { DOMParser } from '@xmldom/xmldom';

const buf = fs.readFileSync('public/templates/historia_clinica/historia_clinica_plantilla.docx');
const zip = new PizZip(buf);
const xml = zip.file('word/document.xml').asText();
console.log('xml length', xml.length);

// Roundtrip without changes
zip.file('word/document.xml', xml);
const out = zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
fs.writeFileSync('tmp_hc_roundtrip.docx', out);
console.log('roundtrip', out.length, 'orig', buf.length);

const re = /<w:t([^>]*)>([^<]*)<\/w:t>/g;
const texts = [];
let m;
while ((m = re.exec(xml))) texts.push(m[2]);
const interesting = texts.filter((t) =>
  /NO REALIZADOS|Nombre|NEGADO|PLAN DE|DIAGN|años|Haz clic|Por qué|Seleccionar|Elige|Haga clic|DR\.|Cédula|URGENCIAS|EXPEDIENTE|PA:|TEMP:/i.test(
    t,
  ),
);
console.log('interesting count', interesting.length);
interesting.slice(0, 50).forEach((t) => console.log(JSON.stringify(t)));

// Simulate multi-line replacement
function escapeXml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
function replaceWtExact(xmlIn, search, replacement, occurrence = 1) {
  const value = escapeXml(replacement ?? '');
  let count = 0;
  return xmlIn.replace(/<w:t([^>]*)>([^<]*)<\/w:t>/g, (full, attrs, text) => {
    if (text !== search) return full;
    count += 1;
    if (count !== occurrence) return full;
    return `<w:t${attrs}>${value}</w:t>`;
  });
}

let filled = xml;
filled = replaceWtExact(filled, 'NO REALIZADOS', 'Lab: a\nImagen: b');
filled = replaceWtExact(filled, 'Nombre(s), apellido paterno, apellido materno', 'Pérez García, Juan — test & <x>');
// inject illegal
const withIllegal = replaceWtExact(xml, 'NO REALIZADOS', 'ok\u0001bad');

function hasIllegal(s) {
  return /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(s);
}
console.log('filled has illegal?', hasIllegal(filled));
console.log('withIllegal has illegal?', hasIllegal(withIllegal));

// parse xml
try {
  const p = new DOMParser({
    errorHandler: {
      warning: (w) => console.log('warn', w),
      error: (e) => console.log('err', e),
      fatalError: (e) => console.log('fatal', e),
    },
  });
  p.parseFromString(filled, 'text/xml');
  console.log('parse filled ok-ish');
} catch (e) {
  console.log('parse fail', e.message);
}

// generate filled
const zip3 = new PizZip(buf);
zip3.file('word/document.xml', filled);
const out3 = zip3.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
fs.writeFileSync('tmp_hc_filled.docx', out3);
console.log('wrote tmp_hc_filled.docx', out3.length);

// Check if newlines alone break word - also test without newlines
const filled2 = replaceWtExact(xml, 'NO REALIZADOS', 'Lab: a | Imagen: b');
const zip4 = new PizZip(buf);
zip4.file('word/document.xml', filled2);
fs.writeFileSync(
  'tmp_hc_safe.docx',
  zip4.generate({ type: 'nodebuffer', compression: 'DEFLATE' }),
);
console.log('wrote tmp_hc_safe.docx');
