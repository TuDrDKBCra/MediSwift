const fs = require('fs');

let text = fs.readFileSync('src/components/clinical/HistoriaClinicaSuite.tsx', 'utf-8');

text = text.replace(
  "import { AcheSwiftDocumentSheet } from './AcheSwiftDocumentSheet';",
  "import { AcheSwiftDocumentSheet } from './AcheSwiftDocumentSheet';\nimport { AcheSwiftHistoriaClinicaSheet } from './AcheSwiftHistoriaClinicaSheet';"
);

// We need to replace the entire <div className="w-full space-y-4"> block which renders the fallback.
// I will use regex or string replace to just put the component inside the activeTemplateDef else branch.

let target = "<div className=\"w-full space-y-4\">\n                <div className=\"flex items-center gap-2 border-b-[2.5px] border-[#1F4E79] pb-1.5\">";

let replace = "<div className=\"w-full space-y-4\">\n                        <AcheSwiftHistoriaClinicaSheet\n                          patient={patient}\n                          nota={nota}\n                          profile={profile}\n                          onChange={updateField}\n                          onSiniestroChange={updateSiniestroField}\n                          readOnly={fieldsLocked}\n                        />\n                        {/*";

text = text.replace(target, replace);

// Now I need to comment out the rest of the huge block. Or just use replace to end the comment at the end of the block.
// Let's find the end of the block.
let endTarget = "                {isSplitInsuranceOpen && (";
let endReplace = "                        */}\n                      </div>\n                    )}\n                  </LetterSheetCanvas>\n                </div>\n\n                {/* COLUMNA DERECHA SPLIT SCREEN";
text = text.replace("                      </div>\n                    )}\n                  </LetterSheetCanvas>\n                </div>\n\n                {/* COLUMNA DERECHA SPLIT SCREEN (50% en pantallas grandes): Visor oficial de aseguradora en tiempo \nreal */}\n                {isSplitInsuranceOpen && (", endReplace);

fs.writeFileSync('src/components/clinical/HistoriaClinicaSuite.tsx', text, 'utf-8');
