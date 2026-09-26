const fs = require('fs');

let text = fs.readFileSync('src/components/clinical/HistoriaClinicaSuite.tsx', 'utf-8');

let startIdx = text.indexOf('<div className="w-full space-y-4">');
let endIdx = text.indexOf('{/* COLUMNA DERECHA SPLIT SCREEN');

if (startIdx !== -1 && endIdx !== -1) {
  let replace = "<div className=\"w-full space-y-4\">\n                        <AcheSwiftHistoriaClinicaSheet\n                          patient={patient}\n                          nota={nota}\n                          profile={profile}\n                          onChange={updateField}\n                          onSiniestroChange={updateSiniestroField}\n                          readOnly={fieldsLocked}\n                        />\n                      </div>\n                    )}\n                  </LetterSheetCanvas>\n                </div>\n\n                ";
  text = text.substring(0, startIdx) + replace + text.substring(endIdx);
} else {
  console.log("Could not find bounds", startIdx, endIdx);
}

fs.writeFileSync('src/components/clinical/HistoriaClinicaSuite.tsx', text, 'utf-8');
