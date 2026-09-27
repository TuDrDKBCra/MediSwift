import fs from 'fs';
let code = fs.readFileSync('src/components/clinical/HistoriaClinicaSuite.tsx', 'utf-8');
code = code.replace(
  "await handleSaveAcheSwift(true);",
  "handlePrimarySave();\n                  setTimeout(() => onClose(), 500);\n                  handlePrintCurrentDocument();"
);
code = code.replace(
  "handlePrintAcheSwift",
  "handlePrintCurrentDocument"
);
fs.writeFileSync('src/components/clinical/HistoriaClinicaSuite.tsx', code, 'utf-8');
console.log('Fixed save button');
