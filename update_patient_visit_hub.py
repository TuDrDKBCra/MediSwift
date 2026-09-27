import re

with open('src/components/PatientVisitHub.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Add useAuxiliaryRequests import
if 'useAuxiliaryRequests' not in content:
    content = content.replace("import { requestForceNewNote } from '../lib/forceNewNote';", "import { requestForceNewNote } from '../lib/forceNewNote';\nimport { useAuxiliaryRequests } from '../hooks/useAuxiliaryRequests';\nimport { FlaskConical } from '../constants/icons';")

# Add state and hooks
if 'const { requests: labRequests }' not in content:
    hook_str = """
  const { requests: labRequests } = useAuxiliaryRequests(patient.id);
  const completedLabs = useMemo(() => labRequests.filter(r => r.status === 'completado'), [labRequests]);
"""
    content = content.replace('const hasAltaEvent =', hook_str + '  const hasAltaEvent =')

# Add tab
if "'resultados'" not in content:
    content = content.replace("['acciones', 'Solicitudes / notas', FileText],", "['acciones', 'Solicitudes / notas', FileText],\n            ['resultados', 'Laboratorio e Imagen', FlaskConical],")

# Add panel
if "panel === 'resultados'" not in content:
    panel_code = """
        {panel === 'resultados' && (
          <div className="space-y-4" role="tabpanel" id="visit-panel-resultados" aria-labelledby="visit-tab-resultados">
            <div className="flex items-center justify-between">
              <p className={	ext-sm }>
                Resultados de estudios de laboratorio e imagenología.
              </p>
              <button
                type="button"
                onClick={() => {
                  alert('Para capturar un resultado externo directamente sin solicitud previa, ve al módulo de Laboratorio en el menú lateral principal.');
                }}
                className="his-btn-secondary text-xs"
              >
                + Subir Externo
              </button>
            </div>
            {completedLabs.length === 0 ? (
              <p className={	ext-sm }>No hay resultados disponibles para este paciente.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {completedLabs.map(req => (
                  <div key={req.id} className={p-4 rounded-xl border  border-mdc-blue/20}>
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-bold uppercase text-mdc-teal bg-teal-50 dark:bg-teal-900/30 px-2 py-0.5 rounded-full">
                        {req.type === 'laboratorio' ? 'Laboratorio' : 'Imagen'}
                      </span>
                      <span className={	ext-[10px] }>
                        {new Date(req.completedAt!).toLocaleDateString('es-MX')}
                      </span>
                    </div>
                    <h4 className={ont-bold text-sm mb-1 }>{req.studies.join(', ')}</h4>
                    <p className={	ext-xs mb-3 line-clamp-2 }>{req.resultsText}</p>
                    <div className="flex gap-2 mt-auto">
                      <button 
                        type="button"
                        onClick={() => {
                          const w = window.open('', '_blank');
                          w?.document.write(
                            <html><head><title>Resultados: </title><style>body{font-family:sans-serif;padding:2rem;max-width:800px;margin:auto;}</style></head>
                            <body>
                              <h2>Reporte de Resultados - </h2>
                              <p><strong>Paciente:</strong> </p>
                              <p><strong>Estudios:</strong> </p>
                              <p><strong>Fecha de reporte:</strong> </p>
                              <hr/>
                              <pre style="white-space:pre-wrap;font-family:inherit;"></pre>
                            </body></html>
                          );
                        }}
                        className="text-xs text-mdc-blue font-bold hover:underline flex items-center gap-1"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Ver reporte
                      </button>
                      {req.resultAttachments?.map((att, i) => (
                        <a 
                          key={i} 
                          href={att.url} 
                          target="_blank" 
                          rel="noreferrer"
                          className="text-xs text-mdc-teal font-bold hover:underline flex items-center gap-1"
                        >
                          Adjunto {i+1}
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}"""
    content = content.replace("{panel === 'historial' && (", panel_code + "\n        {panel === 'historial' && (")

with open('src/components/PatientVisitHub.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print("Modificado con exito!")
