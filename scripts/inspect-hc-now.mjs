import PizZip from 'pizzip';
import fs from 'fs';

const p = 'public/templates/historia_clinica/historia_clinica_plantilla.docx';
const zip = new PizZip(fs.readFileSync(p));
const xml = new TextDecoder('utf-8').decode(zip.file('word/document.xml').asUint8Array());
const texts = [];
const re = /<w:t[^>]*>([^<]*)<\/w:t>/g;
let m;
while ((m = re.exec(xml))) if (m[1].trim()) texts.push(m[1]);
texts.forEach((t, i) => console.log(String(i).padStart(3) + '|' + t));
