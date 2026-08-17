import PizZip from 'pizzip';
import fs from 'fs';

function stripIllegalXmlChars(text) {
  return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}
function sanitizeOoxmlText(text) {
  return stripIllegalXmlChars(text ?? '')
    .replace(/\r\n/g, ' · ')
    .replace(/[\r\n]/g, ' · ')
    .replace(/\t/g, ' ')
    .replace(/[—–]/g, '-')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
function escapeXml(text) {
  return sanitizeOoxmlText(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
function replaceWtExact(xml, search, replacement, occurrence = 1) {
  const value = escapeXml(replacement ?? '');
  let count = 0;
  return xml.replace(/<w:t([^>]*)>([^<]*)<\/w:t>/g, (full, attrs, text) => {
    if (text !== search) return full;
    count += 1;
    if (count !== occurrence) return full;
    return `<w:t${attrs}>${value}</w:t>`;
  });
}

const buf = fs.readFileSync('public/templates/historia_clinica/historia_clinica_plantilla.docx');
const zip = new PizZip(buf);
let xml = new TextDecoder('utf-8').decode(zip.file('word/document.xml').asUint8Array());
xml = replaceWtExact(
  xml,
  'Nombre(s), apellido paterno, apellido materno',
  'Perez & Hijos <test>\nlinea2\u0001',
);
xml = replaceWtExact(xml, 'NO REALIZADOS', 'Lab: x · Imagen: y');
xml = replaceWtExact(xml, 'PLAN DE MANEJO:', 'PLAN DE MANEJO: reposo');
xml = replaceWtExact(xml, 'DIAGNÓSTICO:', 'DIAGNÓSTICO: CEFALEA');
zip.file('word/document.xml', xml);
const bytes = zip.generate({
  type: 'uint8array',
  compression: 'DEFLATE',
  compressionOptions: { level: 6 },
});
const copy = new Uint8Array(bytes.byteLength);
copy.set(bytes);
fs.writeFileSync('tmp_hc_fixed.docx', copy);

const z2 = new PizZip(copy);
const x2 = z2.file('word/document.xml').asText();
console.log('has raw newline in wt?', /<w:t[^>]*>[^<]*\n[^<]*<\/w:t>/.test(x2));
console.log('has control?', /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(x2));
console.log('has amp entity', x2.includes('Perez &amp; Hijos'));
console.log('size', copy.length);
console.log('PK header', copy[0], copy[1]);
console.log('OK');
