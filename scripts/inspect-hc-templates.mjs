import PizZip from 'pizzip';
import fs from 'fs';

const paths = [
  'C:/Users/Jose/Desktop/1HC - SACAR COPIA A ESTE.docx',
  'C:/Users/Jose/Desktop/Juana Esthepany FJ - CHUBB HC.docx',
  'C:/Users/Jose/Desktop/MedicaCiudad/public/templates/historia_clinica/historia_clinica_plantilla.docx',
  'C:/Users/Jose/Desktop/Historia_Clinica_José_Fabián_Salcedo_Farías.docx',
];

function textsOf(path) {
  const zip = new PizZip(fs.readFileSync(path));
  const xml = new TextDecoder('utf-8').decode(zip.file('word/document.xml').asUint8Array());
  const texts = [];
  const re = /<w:t[^>]*>([^<]*)<\/w:t>/g;
  let m;
  while ((m = re.exec(xml))) {
    if (m[1].trim()) texts.push(m[1]);
  }
  return texts;
}

for (const p of paths) {
  if (!fs.existsSync(p)) {
    console.log('MISSING', p);
    continue;
  }
  const texts = textsOf(p);
  console.log('\n====', p.split(/[/\\]/).pop(), 'runs', texts.length);
  texts.forEach((t, i) => console.log(String(i).padStart(3) + '|' + t));
}
