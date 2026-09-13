const fs = require('fs');
const file = 'src/components/clinical/HistoriaClinicaSuite.tsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  import { printOfficialByTemplateId } from '../../utils/printOfficialClinical';,
  import { printOfficialByTemplateId } from '../../utils/printOfficialClinical';\nimport { printAcheSwiftHc } from '../../utils/printAcheSwiftHc';
);

content = content.replace(
  /} else \{\s*ClinicalEngine\.pdf\.exportAndPreviewPdf\(patient, nota, profile\);\s*\}/g,
  } else {\n        printAcheSwiftHc(patient, nota.acheSwiftData || {}, profile);\n      }
);

content = content.replace(
  /onClick=\{\(\) => ClinicalEngine\.pdf\.exportAndPreviewPdf\(patient, nota, profile\)\}/g,
  onClick={() => printAcheSwiftHc(patient, nota.acheSwiftData || {}, profile)}
);

fs.writeFileSync(file, content);
