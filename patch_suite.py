import re

with open("src/components/clinical/HistoriaClinicaSuite.tsx", "r", encoding="utf-8") as f:
    code = f.read()

# 1. Quitar macros y dependencias no deseadas
code = re.sub(r"import \{ SoapMacroSelector \} from '\.\./SoapMacroSelector';\n", "", code)
code = re.sub(r"import \{\s*SoapMacro,\s*RxTemplate,\s*\} from '\.\./\.\./constants/clinicalMacros';\n", "", code)

# Remove macros handlers
code = re.sub(r"// SOAP Macros handler[\s\S]*?const handleApplyRxTemplate.*?;\n  \};\n", "", code)

# Remove <SoapMacroSelector> from UI (around line 1398)
code = re.sub(r"<SoapMacroSelector\s*onApplySoapMacro=\{handleApplySoapMacro\}\s*onApplyRxTemplate=\{handleApplyRxTemplate\}\s*/>", "", code)

# 2. Add Top Tabs logic and banner
tabs_state = """
  // Tabs para formatos médicos
  const [activeCategoryTab, setActiveCategoryTab] = useState<'historias'|'notas'|'solicitudes'|'recetas'>('historias');
  const [showHistoryBanner, setShowHistoryBanner] = useState(true);
  
  const FORMAT_CATEGORIES = {
    historias: ['nota_hc', 'nota_hc_ped', 'nota_hc_rn'],
    notas: ['nota_evolucion', 'nota_urgencias', 'nota_triage', 'nota_egreso', 'nota_interconsulta'],
    solicitudes: ['solicitud_laboratorio', 'solicitud_img'],
    recetas: ['nota_receta', 'nota_resumen', 'consentimiento_ingreso']
  };
"""

code = code.replace("const [activeDocumentId, setActiveDocumentId] = useState<string>('nota_evolucion');",
                    "const [activeDocumentId, setActiveDocumentId] = useState<string>('nota_hc');\n" + tabs_state)

# 3. Modify Header Document Selector
# Find the header section that renders the title or selector
# It is around:
# <div className="flex-1 flex flex-col min-w-0">
#   <div className="flex items-center gap-2">
#     ... <LayoutTemplate ...
#     <h1 className="text-xl font-black text-slate-800 ...
# Let's replace the top toolbar entirely with our new Tabs
header_pattern = r"\{/\* Cabecera \*\}[\s\S]*?\{/\* FIN Cabecera \*/\}"
new_header = """{/* Cabecera y Pestañas de Formatos */}
        <header className="bg-white border-b border-slate-200 shrink-0 shadow-sm z-10">
          <div className="px-4 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-indigo-600" />
              <h1 className="text-lg font-black text-slate-800 tracking-tight">Expediente Clínico Oficial</h1>
            </div>
            
            {/* Guardar y Salir */}
            <div className="flex items-center gap-3">
              <button
                onClick={handlePrintAcheSwift}
                className="his-btn-secondary px-3 py-1.5 text-sm"
                title="Previsualizar formato"
              >
                <Printer className="w-4 h-4" />
              </button>
              <button
                onClick={async () => {
                  await handleSaveAcheSwift(true);
                  // Return to hub, already handled by onSave
                }}
                disabled={isSaving}
                className="his-btn-primary bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-xl text-sm font-bold flex items-center gap-2"
              >
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Guardar Documento
              </button>
            </div>
          </div>

          {/* 4 Pestañas Superiores */}
          <div className="px-4 flex items-center gap-2 overflow-x-auto no-scrollbar border-t border-slate-100 bg-slate-50/50 pt-2 pb-2">
            {[
              { id: 'historias', label: 'Historias', icon: FileSignature },
              { id: 'notas', label: 'Notas Médicas', icon: Stethoscope },
              { id: 'solicitudes', label: 'Solicitudes', icon: FlaskConical },
              { id: 'recetas', label: 'Recetas / Docs', icon: Pill }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveCategoryTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                  activeCategoryTab === tab.id 
                    ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200' 
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </div>

          {/* Selector de sub-formato (Lista simple desplegable) */}
          <div className="px-4 py-2 bg-white border-t border-slate-100 flex items-center gap-3">
            <span className="text-sm font-medium text-slate-500 shrink-0">Formato:</span>
            <div className="flex gap-2 flex-wrap">
              {ALL_CLINICAL_TEMPLATES.filter(t => FORMAT_CATEGORIES[activeCategoryTab]?.includes(t.id)).map(t => (
                <button
                  key={t.id}
                  onClick={() => setActiveDocumentId(t.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    activeDocumentId === t.id
                      ? 'bg-indigo-100 text-indigo-700 ring-1 ring-indigo-300'
                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100 ring-1 ring-slate-200'
                  }`}
                >
                  {t.title}
                </button>
              ))}
            </div>
          </div>
        </header>
        {/* FIN Cabecera */}"""
code = re.sub(header_pattern, new_header, code)


# 4. Banner No Intrusivo & Corrector Clínico
# Insert banner above the paper canvas
banner_html = """
            {showHistoryBanner && patient?.historiaClinicaNom004 && activeCategoryTab === 'historias' && (
              <div className="mx-auto w-[850px] mb-4 bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-center justify-between shadow-sm">
                <div className="flex items-center gap-3">
                  <History className="w-5 h-5 text-blue-600" />
                  <span className="text-sm text-blue-800 font-medium">Antecedentes de visita previa encontrados. ¿Cargar antecedentes a esta nueva nota?</span>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setShowHistoryBanner(false)} className="px-3 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-200 rounded-md transition">Ignorar</button>
                  <button onClick={() => {
                    // Cargar antecedentes
                    setHc(prev => ({
                      ...prev,
                      antecedentesHeredofamiliares: patient.historiaClinicaNom004?.antecedentesHeredofamiliares || prev.antecedentesHeredofamiliares,
                      antecedentesPersonalesNoPatologicos: patient.historiaClinicaNom004?.antecedentesPersonalesNoPatologicos || prev.antecedentesPersonalesNoPatologicos,
                      antecedentesPersonalesPatologicos: patient.historiaClinicaNom004?.antecedentesPersonalesPatologicos || prev.antecedentesPersonalesPatologicos
                    }));
                    if (activeTemplateDef) {
                      setCustomFormatValues(prev => ({
                        ...prev,
                        [activeDocumentId]: {
                          ...(prev[activeDocumentId] || {}),
                          antecedentesHeredofamiliares: patient.historiaClinicaNom004?.antecedentesHeredofamiliares || '',
                          antecedentesPersonalesNoPatologicos: patient.historiaClinicaNom004?.antecedentesPersonalesNoPatologicos || '',
                          antecedentesPersonalesPatologicos: patient.historiaClinicaNom004?.antecedentesPersonalesPatologicos || ''
                        }
                      }));
                    }
                    setShowHistoryBanner(false);
                  }} className="px-3 py-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-md transition shadow-sm">Cargar</button>
                </div>
              </div>
            )}
"""

# Find where the canvas starts (usually <div className="mx-auto ...) inside #printable-area
code = code.replace("""<div
              id="printable-area"
              className="relative flex-1 overflow-y-auto bg-[#e5e7eb] p-4 lg:p-8 flex flex-col no-scrollbar"
            >""", """<div
              id="printable-area"
              className="relative flex-1 overflow-y-auto bg-[#e5e7eb] p-4 lg:p-8 flex flex-col no-scrollbar"
            >""" + banner_html)


# 5. Smart Suggestions (Corrector Médico)
# We can implement a discreet global effect or text replacement logic, but since it's a floating pill,
# we would need a custom Textarea component.
# Instead of building a complex overlay right now, we can add a simple onBlur or onChange regex that shows a toast or applies it discreetly.
# Actually, the user asked for "Sugerencia Flotante (Tipo Autocompletar) ... que puede aceptar con la tecla Tab".
# Implementing a full CodeMirror/Draft.js style ghost text is complex for a quick phase.
# Let's write a lightweight React hook/wrapper for textareas, OR use a discreet button.
# Wait, user accepted "Sugerencia Flotante". I can make a simple `SmartTextarea` component that wraps standard textareas!
# I will create `src/components/clinical/SmartTextarea.tsx`.

with open("src/components/clinical/HistoriaClinicaSuite.tsx", "w", encoding="utf-8") as f:
    f.write(code)

print("Suite patched.")
