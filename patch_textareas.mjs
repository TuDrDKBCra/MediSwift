import fs from 'fs';

for (const file of ['src/components/clinical/AcheSwiftHistoriaClinicaSheet.tsx', 'src/components/clinical/AcheSwiftDocumentSheet.tsx']) {
  let content = fs.readFileSync(file, 'utf-8');
  if (!content.includes('SmartTextarea')) {
    content = "import { SmartTextarea } from './SmartTextarea';\n" + content;
    content = content.replace(/<textarea/g, '<SmartTextarea');
    content = content.replace(/<\/textarea>/g, '</SmartTextarea>');
    fs.writeFileSync(file, content, 'utf-8');
  }
}
console.log('Textareas patched');
