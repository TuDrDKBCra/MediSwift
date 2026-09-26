const fs = require('fs');

let text = fs.readFileSync('src/components/clinical/HistoriaClinicaSuite.tsx', 'utf-8');

// Remove state
text = text.replace(/const \[showMoreFormats, setShowMoreFormats\] = useState\(false\);\n?/, '');

// Replace conditionals around optgroups
let t1 = "{showMoreFormats && (\n                          <optgroup label=\"Solicitudes\">\n                            {ALL_CLINICAL_TEMPLATES.filter((t) => t.category === 'solicitudes').map((t) => (\n                              <option key={t.id} value={t.id}>{t.title}</option>\n                            ))}\n                          </optgroup>\n                        )}";
let r1 = "<optgroup label=\"Solicitudes\">\n                          {ALL_CLINICAL_TEMPLATES.filter((t) => t.category === 'solicitudes').map((t) => (\n                            <option key={t.id} value={t.id}>{t.title}</option>\n                          ))}\n                        </optgroup>";
text = text.replace(t1, r1);

let t2 = "{showMoreFormats && (\n                          <optgroup label=\"Otras notas\">\n                            {ALL_CLINICAL_TEMPLATES.filter((t) => t.category === 'notas' && t.id !== 'nota_evolucion' && t.id !== 'nota_egreso').map((t) => (\n                              <option key={t.id} value={t.id}>{t.title}</option>\n                            ))}\n                          </optgroup>\n                        )}";
let r2 = "<optgroup label=\"Otras notas\">\n                          {ALL_CLINICAL_TEMPLATES.filter((t) => t.category === 'notas' && t.id !== 'nota_evolucion' && t.id !== 'nota_egreso').map((t) => (\n                            <option key={t.id} value={t.id}>{t.title}</option>\n                          ))}\n                        </optgroup>";
text = text.replace(t2, r2);

let t3 = "</select>\n                      <button\n                        type=\"button\"\n                        onClick={() => setShowMoreFormats((open) => !open)}\n                        className=\"text-[11px] font-bold text-[#1F4E79] dark:text-blue-300\"\n                      >\n                        {showMoreFormats ? 'Menos documentos' : 'Más documentos'}\n                      </button>";
let r3 = "</select>";
text = text.replace(t3, r3);

fs.writeFileSync('src/components/clinical/HistoriaClinicaSuite.tsx', text, 'utf-8');
