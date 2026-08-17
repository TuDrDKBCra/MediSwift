import PizZip from 'pizzip';
import fs from 'fs';

// Minimal mirror of fill for smoke test
function escapeXml(text) {
  return String(text ?? '')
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
console.log('template bytes', buf.length);
if (buf.length < 500000) throw new Error('template too small');
const zip = new PizZip(buf);
let xml = new TextDecoder('utf-8').decode(zip.file('word/document.xml').asUint8Array());
if (/Alma/i.test(xml)) throw new Error('template has Alma');
if (!xml.includes('Nombre(s), apellido paterno, apellido materno')) throw new Error('not blank form');

xml = replaceWtExact(xml, 'Nombre(s), apellido paterno, apellido materno', 'José Fabián Salcedo Farías');
xml = replaceWtExact(xml, 'Seleccionar aseguradora', 'Quálitas Salud');
xml = replaceWtExact(xml, '¿Por qué vino?', 'Dolor cervical post colisión', 1);
xml = replaceWtExact(xml, '¿Por qué vino?', 'Acudió por latigazo cervical tras impacto', 1);
xml = replaceWtExact(xml, 'años', '25 años');
xml = replaceWtExact(xml, 'Elige un elemento.', 'Masculino');
xml = replaceWtExact(xml, 'NO. DE EXPEDIENTE', 'NO. DE EXPEDIENTE: MC-TEST-001');

zip.file('word/document.xml', xml);
const out = zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
fs.writeFileSync('tmp_hc_jose_test.docx', out);

const z2 = new PizZip(out);
const texts = [];
const re = /<w:t[^>]*>([^<]*)<\/w:t>/g;
let m;
const x2 = z2.file('word/document.xml').asText();
while ((m = re.exec(x2))) if (m[1].trim()) texts.push(m[1]);
console.log(texts.slice(0, 20).join('\n'));
console.log('alma?', /Alma/i.test(x2));
console.log('jose?', /José Fabián/i.test(x2));
console.log('placeholder left?', x2.includes('Nombre(s), apellido'));
console.log('OK bytes', out.length);
