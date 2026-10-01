const fs = require('fs');

const file = 'src/components/clinical/HistoriaClinicaSuite.tsx';
let content = fs.readFileSync(file, 'utf8');

// 1. Remove the Selector de Formato from ClinicalSectionNavRail (around line 1780)
const selectRegex = /extraControls=\{\s*<div className="space-y-2">[\s\S]*?<\/div>\s*\}/;
content = content.replace(selectRegex, 'extraControls={null}');

// 2. Replace the Fila Principal (around 1470) up to just before <SectionLockActions
const filaPrincipalStartStr = '{/* Fila Principal de Control Clínico: Modales, Acciones, Guardado y Herramientas */}';
const sectionLockActionsStr = '<SectionLockActions';

const startIdx = content.indexOf(filaPrincipalStartStr);
const endIdx = content.indexOf(sectionLockActionsStr);

if (startIdx !== -1 && endIdx !== -1) {
  const newFilaPrincipal = `{/* Fila Principal de Control Clínico: Modales, Acciones, Guardado y Herramientas */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            
            {/* Selector de Formato */}
            <select
              value={activeDocumentId}
              onChange={(e) => {
                handleSelectFormatInCanvas(e.target.value);
                lock.startEdit();
              }}
              className="text-xs font-bold py-1 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-[#1F4E79] min-h-[36px]"
              title="Cambiar formato activo en el lienzo de papel blanco"
            >
              <option value="hc">Historia clínica</option>
              <option value="nota_evolucion">Nota de evolución</option>
              <option value="nota_egreso">Nota de egreso / alta</option>
              <optgroup label="Solicitudes">
                {ALL_CLINICAL_TEMPLATES.filter((t) => t.category === 'solicitudes').map((t) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </optgroup>
              <optgroup label="Certificados">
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
              </optgroup>
            </select>

            {/* 1-Click Maestro «Autorellenar NEG» */}
            {!activeTemplateDef && (
              <button
                type="button"
                onClick={handleAutorellenarNeg}
                disabled={fieldsLocked}
                className="py-1 px-3 rounded-md bg-gradient-to-r from-[#0B2F64] to-[#1F4E79] hover:from-[#1F4E79] hover:to-[#2E75B6] text-white font-bold text-xs flex items-center gap-1.5 shadow-xs disabled:opacity-50 min-h-[36px]"
                title="Rellena antecedentes negativos estándar en 1-click"
              >
                <Sparkles className="w-3 h-3" />
                <span>NEG</span>
              </button>
            )}

            {/* Imprimir */}
            <button
              type="button"
              onClick={() => ClinicalEngine.pdf.exportAndPreviewPdf(patient, nota, profile)}
              className="py-1 px-3 rounded-md text-xs font-bold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 min-h-[36px]"
              title="Generar y previsualizar expediente clínico en PDF"
            >
              <Printer className="w-3.5 h-3.5 text-[#1F4E79] dark:text-blue-400" />
              <span>Imprimir</span>
            </button>

            {/* Menú Herramientas Discreto */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setConsultMenuOpen((open) => !open)}
                className={\`py-1 px-3 rounded-md text-xs font-bold border min-h-[36px] flex items-center gap-1.5 \${theme.border} \${theme.panelAlt} \${theme.text}\`}
                aria-expanded={consultMenuOpen}
                aria-haspopup="menu"
              >
                <Info className="w-3.5 h-3.5 text-slate-500" />
                <span>Herramientas</span>
              </button>
              {consultMenuOpen && (
                <div className={\`absolute left-0 top-full mt-1 z-50 min-w-[14rem] rounded-lg border shadow-lg p-1 \${theme.border} bg-white dark:bg-slate-900\`} role="menu">
                  <button
                    type="button"
                    onClick={() => {
                      setConsultMenuOpen(false);
                      setShowCalculatorsModal(true);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-md text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Calculadoras
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConsultMenuOpen(false);
                      setShowVademecumModal(true);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-md text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Vademécum
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConsultMenuOpen(false);
                      setShowCie10ContextModal(true);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-md text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Buscador CIE-10
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConsultMenuOpen(false);
                      setIsSplitInsuranceOpen(true);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-md text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Informe Aseguradora
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConsultMenuOpen(false);
                      setShowResumenModal(true);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-md text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Resumen SOAP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConsultMenuOpen(false);
                      handlePrintCurrentDocument();
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-md text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Descargar Word
                  </button>
                </div>
              )}
            </div>
            
            {alergiasTexto.trim().length > 0 && (
              <span
                className="text-[11px] font-bold text-red-800 dark:text-red-200 bg-red-100 dark:bg-red-950/60 border border-red-300 dark:border-red-800 px-2 py-1 rounded-md truncate max-w-[220px]"
                role="status"
              >
                Alergias: {alergiasTexto}
              </span>
            )}
          </div>

          {/* Bloque Derecho: Estado de Guardado + Bloqueo/Edición */}
          <div className="flex items-center gap-2">
            {/* Indicador de Autoguardado Continuo */}
            <div
              className="text-xs font-medium"
              role="status"
              aria-live={autosaveStatus === 'error' ? 'assertive' : 'polite'}
              aria-atomic="true"
            >
              {autosaveStatus === 'saving' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 animate-pulse text-[11px]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden />
                  Guardando…
                </span>
              )}
              {autosaveStatus === 'draft' && (
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-slate-500/10 border border-slate-400/30 text-slate-600 dark:text-slate-300 text-[11px]"
                  title="Borrador solo en este dispositivo; use Guardar para persistir en el expediente"
                >
                  Borrador local{lastSavedAt && \` (\${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})\`}
                </span>
              )}
              {autosaveStatus === 'saved' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[11px]">
                  <CheckCircle className="w-3.5 h-3.5" aria-hidden />
                  Guardado{lastSavedAt && \` (\${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})\`}
                </span>
              )}
              {autosaveStatus === 'error' && (
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-[11px]"
                  title="Error al guardar datos en el servidor"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" aria-hidden />
                  Error
                </span>
              )}
              {autosaveStatus === 'idle' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-slate-500 text-[11px]">
                  Listo
                </span>
              )}
            </div>

            `;
  content = content.substring(0, startIdx) + newFilaPrincipal + content.substring(endIdx);
} else {
  console.log("Could not find start or end index.");
}

fs.writeFileSync(file, content);
console.log("Updated HistoriaClinicaSuite.tsx");
