const fs = require('fs');

const file = 'src/components/clinical/HistoriaClinicaSuite.tsx';
let content = fs.readFileSync(file, 'utf8');

const toReplace = `<optgroup label="Certificados">
                {ALL_CLINICAL_TEMPLATES.filter((t) => t.category === 'certificados').map((t) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </optgroup>
              <optgroup label="Consentimientos">
                {ALL_CLINICAL_TEMPLATES.filter((t) => t.category === 'consentimientos').map((t) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </optgroup>
              <optgroup label="Formatos Generales">
                {ALL_CLINICAL_TEMPLATES.filter((t) => t.category === 'otros').map((t) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </optgroup>`;

content = content.replace(toReplace, `<optgroup label="Notas">
                {ALL_CLINICAL_TEMPLATES.filter((t) => t.category === 'notas').map((t) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </optgroup>`);

fs.writeFileSync(file, content);
console.log("Fixed ts errors");
