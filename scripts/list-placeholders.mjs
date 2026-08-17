import PizZip from 'pizzip';
import fs from 'fs';
const z = new PizZip(fs.readFileSync('public/templates/historia_clinica/historia_clinica_plantilla.docx'));
const xml = new TextDecoder('utf-8').decode(z.file('word/document.xml').asUint8Array());
const texts = [];
const re = /<w:t[^>]*>([^<]*)<\/w:t>/g;
let m;
while ((m = re.exec(xml))) if (m[1].trim()) texts.push(m[1]);
const uniq = [...new Set(texts)];
uniq.filter((t) =>
  /clic|Nombre|Seleccionar|Elige|Por qué|NEGADO|NO REALIZADOS|PLAN|DIAGN|PA:|FC:|FR:|TEMP:|DR\.|Cédula|años|NA|Haz|Haga/i.test(
    t,
  ),
).forEach((t) => console.log(JSON.stringify(t)));
console.log('total runs', texts.length, 'alma', texts.some((t) => /Alma/i.test(t)));
