const fs = require('fs');

const file = 'src/components/clinical/HistoriaClinicaSuite.tsx';
let content = fs.readFileSync(file, 'utf8');

// I'll re-inject the Modalidad Clínica buttons next to the Selector de Formato.
const searchStr = `{/* Selector de Formato */}`;
const replaceStr = `{/* Selector de Modalidad Clínica */}
            <div
              className={\`flex items-center gap-1 p-0.5 rounded-lg border \${theme.border} \${theme.panelAlt}\`}
              role="group"
              aria-label="Modalidad de historia clínica"
            >
              <button
                type="button"
                onClick={() => setModalidad('adulto')}
                disabled={fieldsLocked}
                aria-pressed={modalidad === 'adulto'}
                className={\`py-1 px-2.5 rounded-md text-xs font-bold transition flex items-center gap-1 min-h-[36px] \${
                  modalidad === 'adulto'
                    ? 'bg-[#0B2F64] text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }\`}
              >
                <User className="w-3.5 h-3.5" aria-hidden />
                <span className="hidden sm:inline">Adulto</span>
              </button>
              <button
                type="button"
                onClick={() => setModalidad('pediatrico')}
                disabled={fieldsLocked}
                aria-pressed={modalidad === 'pediatrico'}
                className={\`py-1 px-2.5 rounded-md text-xs font-bold transition flex items-center gap-1 min-h-[36px] \${
                  modalidad === 'pediatrico'
                    ? 'bg-[#1F4E79] text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }\`}
              >
                <Heart className="w-3.5 h-3.5" aria-hidden />
                <span className="hidden sm:inline">Ped</span>
              </button>
              <button
                type="button"
                onClick={() => setModalidad('rn')}
                disabled={fieldsLocked}
                aria-pressed={modalidad === 'rn'}
                className={\`py-1 px-2.5 rounded-md text-xs font-bold transition flex items-center gap-1 min-h-[36px] \${
                  modalidad === 'rn'
                    ? 'bg-[#2563eb] text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }\`}
              >
                <Baby className="w-3.5 h-3.5" aria-hidden />
                <span className="hidden sm:inline">RN</span>
              </button>
            </div>

            {/* Selector de Formato */}`;

content = content.replace(searchStr, replaceStr);

fs.writeFileSync(file, content);
console.log("Re-added Modalidad Clinica");
