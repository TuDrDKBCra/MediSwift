import PizZip from 'pizzip';
import fs from 'fs';

const paths = [
  'C:/Users/Jose/Desktop/Historia_Clinica_José_Fabián_Salcedo_Farías (4).docx',
  'C:/Users/Jose/Desktop/Historia_Clinica_José_Fabián_Salcedo_Farías (3).docx',
  'public/templates/historia_clinica/historia_clinica_plantilla.docx',
  'public/templates/historia_clinica/historia_clinica_plantilla.dotx',
];

for (const p of paths) {
  if (!fs.existsSync(p)) {
    console.log('MISSING', p);
    continue;
  }
  const zip = new PizZip(fs.readFileSync(p));
  const xml = new TextDecoder('utf-8').decode(zip.file('word/document.xml').asUint8Array());
  const texts = [];
  const re = /<w:t[^>]*>([^<]*)<\/w:t>/g;
  let m;
  while ((m = re.exec(xml))) if (m[1].trim()) texts.push(m[1]);
  console.log('\n====', p.split(/[/\\]/).pop(), 'size', fs.statSync(p).size);
  console.log(texts.slice(0, 45).map((t, i) => i + '|' + t).join('\n'));
  console.log('has Alma?', texts.some((t) => /Alma|Emma|Valdez/i.test(t)));
  console.log('has Jose?', texts.some((t) => /Jos[eé]|Fabi[aá]n|Salcedo/i.test(t)));
  console.log('has markers?', texts.some((t) => t.includes('«') || t.includes('NOMBRE»')));
  // check raw bytes around guillemet
  const idx = xml.indexOf('NOMBRE');
  if (idx >= 0) console.log('around NOMBRE', JSON.stringify(xml.slice(idx - 5, idx + 20)));
}
