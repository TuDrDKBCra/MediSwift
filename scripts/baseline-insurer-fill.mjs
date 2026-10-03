// A0: congela el llenado v1 (mapa por defecto y rellenadores fijos) con paciente ficticio.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import { GOLDEN_PATIENT, GOLDEN_PROFILE, SPARSE_PATIENT } from './fixtures/insurerGolden.ts';
import { QUALITAS_FIELD_MAP, CHUBB_FIELD_MAP } from '../src/utils/informeHcMap.ts';
import { fillMappedPdf } from '../src/utils/fillMappedPdf.ts';
import { fillQualitasPdf } from '../src/utils/qualitasFill.ts';
import { fillChubbPdf } from '../src/utils/chubbFill.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pdf = (n) => fs.readFileSync(path.join(root, 'public/pdfs', n));

async function dump(bytes) {
  const doc = await PDFDocument.load(bytes);
  const out = {};
  for (const f of doc.getForm().getFields()) {
    const n = f.getName();
    if (f.constructor.name === 'PDFTextField') out[n] = f.getText() ?? '';
    else if (f.constructor.name === 'PDFCheckBox') out[n] = f.isChecked() ? '[x]' : '';
  }
  return out;
}
const res = {};
for (const [label, pat] of [['golden', GOLDEN_PATIENT], ['sparse', SPARSE_PATIENT]]) {
  res[label] = {
    qualitas_map: await dump(await fillMappedPdf(pdf('qualitas_informe.pdf'), pat, GOLDEN_PROFILE, QUALITAS_FIELD_MAP)),
    qualitas_legacy: await dump(await fillQualitasPdf(pdf('qualitas_informe.pdf').buffer.slice(0), pat, GOLDEN_PROFILE)),
    chubb_map: await dump(await fillMappedPdf(pdf('chubb_informe.pdf'), pat, GOLDEN_PROFILE, CHUBB_FIELD_MAP)),
    chubb_legacy: await dump(await fillChubbPdf(pdf('chubb_informe.pdf').buffer.slice(0), pat, GOLDEN_PROFILE)),
  };
}
const outDir = path.join(root, 'scripts/fixtures');
fs.writeFileSync(path.join(outDir, 'insurer-baseline-v1.json'), JSON.stringify(res, null, 2));
console.log('baseline escrito:', Object.keys(res));
