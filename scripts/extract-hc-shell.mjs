import PizZip from 'pizzip';
import fs from 'fs';

const src = 'C:/Users/Jose/Desktop/1HC - SACAR COPIA A ESTE.docx';
const zip = new PizZip(fs.readFileSync(src));
const xml = new TextDecoder('utf-8').decode(zip.file('word/document.xml').asUint8Array());
const open = xml.match(/^[\s\S]*?<w:body[^>]*>/)?.[0] ?? '';
const sect = xml.match(/<w:sectPr[\s\S]*?<\/w:sectPr>/)?.[0] ?? '';
fs.writeFileSync('scripts/hc-body-open.txt', open);
fs.writeFileSync('scripts/hc-sectpr.txt', sect);
console.log('open', open.length, 'sect', sect.length);
console.log('sect', sect);
console.log('header footer rels', zip.file('word/_rels/document.xml.rels')?.asText());
// copy as plantilla
const dest = 'public/templates/historia_clinica/historia_clinica_plantilla.docx';
fs.copyFileSync(src, dest);
fs.copyFileSync(src, 'public/templates/aseguradoras/historia_clinica/historia_clinica.docx');
console.log('copied plantilla', fs.statSync(dest).size);
