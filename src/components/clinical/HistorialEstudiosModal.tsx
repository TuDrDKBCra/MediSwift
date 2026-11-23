import { useState } from 'react';
import {
  X,
  FileText,
  FlaskConical,
  Stethoscope,
  ExternalLink,
  Printer,
  Calendar,
  Image as ImageIcon,
  Building,
  ClipboardCopy,
} from 'lucide-react';
import type { Patient, Theme } from '../../types';
import type { AuxiliaryRequest } from '../../types/auxiliary';
import { useAuxiliaryRequests } from '../../hooks/useAuxiliaryRequests';
import { printLaboratorioResult } from '../../utils/printLaboratorioResult';
import { printInterpretacionImagenologia } from '../../utils/printInterpretacionImagenologia';
import {
  asBlock,
  asField,
  asHeader,
  asPatientId,
  escapeHtml,
  openAsDocWin,
} from '../../utils/printOfficialClinical';

interface Props {
  patient: Patient;
  theme: Theme;
  onClose: () => void;
  onOpenDicom?: (url: string) => void;
  onInsertSummary?: (text: string) => void;
}

function formatSafeDate(iso?: string, withTime = false): string {
  if (!iso) return 'Sin fecha';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Sin fecha';
  return withTime
    ? d.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })
    : d.toLocaleDateString('es-MX');
}

export function HistorialEstudiosModal({
  patient,
  theme: _theme,
  onClose,
  onOpenDicom,
  onInsertSummary,
}: Props) {
  const { requests, loading } = useAuxiliaryRequests(patient.id);
  const [filterType, setFilterType] = useState<'all' | 'laboratorio' | 'imagenologia'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredRequests = requests.filter((r) => {
    if (filterType === 'all') return true;
    return r.type === filterType;
  });

  const handlePrintRequest = (req: AuxiliaryRequest) => {
    if (req.type === 'laboratorio') {
      printLaboratorioResult({
        patient,
        request: req,
        items: req.parametricData || [],
        studyName: req.studies?.[0] || 'Laboratorio Clínico',
        notes: req.notes || req.resultsText,
        chemicalSigner: req.validatedBy || req.completedBy || '',
        physicianName: req.requestedBy || '',
        sampleType: req.sampleType,
        isExternal: req.isExternal,
        externalLabName: req.externalInstitution,
      });
      return;
    }

    if (req.type === 'imagenologia' && req.interpretacion) {
      const printed = printInterpretacionImagenologia({
        patient,
        request: req,
        interpretation: req.interpretacion,
        studyName: req.interpretacion.estudio || req.studies?.[0],
        physicianName: req.requestedBy,
        isExternal: req.isExternal,
        externalLabName: req.externalInstitution,
      });
      if (printed) return;
    }

    // Estándar unificado de impresión oficial con sanitización estricta (sin window.open crudo ni XSS)
    const studyTitle = req.studies?.join(', ') || 'Estudio Auxiliar';
    const areaLabel = 'Gabinete / Imagenología';
    const dateLabel = formatSafeDate(req.completedAt || req.requestedAt, true);
    const body = `
      ${asHeader(`Resultado de ${areaLabel}`)}
      ${asPatientId(patient)}
      <div class="as-sec">Datos del estudio</div>
      <div class="as-grid g4">
        ${asField('Área', areaLabel)}
        ${asField('Estudio(s)', studyTitle)}
        ${asField('Fecha', dateLabel)}
        ${asField('Solicitado por', req.requestedBy || '—')}
      </div>
      ${asBlock('Resultados / Observaciones', req.resultsText || req.notes || 'Sin resultados escritos registrados.')}
      ${req.notes && req.resultsText ? asBlock('Nota clínica', req.notes) : ''}
    `;
    openAsDocWin(
      `${escapeHtml(areaLabel)} — ${escapeHtml(studyTitle)} — ${patient.nombre || 'Paciente'}`,
      body,
      { patientId: patient.id, docType: 'resultado_imagenologia' },
    );
  };

  const handleCopySummary = (req: AuxiliaryRequest) => {
    const bodyText = req.interpretacion
      ? [
          req.interpretacion.tecnica ? `Técnica: ${req.interpretacion.tecnica}` : '',
          req.interpretacion.hallazgos ? `Hallazgos: ${req.interpretacion.hallazgos}` : '',
          req.interpretacion.conclusion ? `Conclusión: ${req.interpretacion.conclusion}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : req.resultsText || 'Completado';

    const summary = `[${req.type.toUpperCase()}] ${req.studies?.join(', ')} (${formatSafeDate(
      req.completedAt || req.requestedAt,
    )}):\n${bodyText}\n`;

    if (onInsertSummary) {
      onInsertSummary(summary);
      setCopiedId(req.id);
      setTimeout(() => setCopiedId(null), 2000);
    } else {
      navigator.clipboard.writeText(summary);
      setCopiedId(req.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-sm animate-in fade-in overflow-y-auto font-sans"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col border border-slate-200 dark:border-slate-700 overflow-hidden text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <header className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-sky-500/20 text-sky-300 border border-sky-500/30">
              <Calendar className="w-5 h-5 text-sky-400" />
            </span>
            <div>
              <h3 className="font-bold text-base text-white">
                Historial de Estudios Previos (LIS / PACS)
              </h3>
              <p className="text-xs text-slate-400">
                Paciente: <strong className="text-slate-200">{patient.nombre}</strong> · {patient.folioNumero || patient.id.slice(0, 8)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Barra de Filtros */}
        <div className="px-5 py-3 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
            <button
              type="button"
              onClick={() => setFilterType('all')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                filterType === 'all'
                  ? 'bg-slate-900 dark:bg-sky-600 text-white font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Todos ({requests.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('laboratorio')}
              className={`px-3 py-1.5 rounded-lg font-medium transition flex items-center gap-1.5 cursor-pointer ${
                filterType === 'laboratorio'
                  ? 'bg-purple-700 text-white font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-purple-900 dark:hover:text-purple-300'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Laboratorio</span>
            </button>
            <button
              type="button"
              onClick={() => setFilterType('imagenologia')}
              className={`px-3 py-1.5 rounded-lg font-medium transition flex items-center gap-1.5 cursor-pointer ${
                filterType === 'imagenologia'
                  ? 'bg-cyan-700 text-white font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-cyan-900 dark:hover:text-cyan-300'
              }`}
            >
              <Stethoscope className="w-3.5 h-3.5" />
              <span>Imagenología</span>
            </button>
          </div>

          <span className="text-slate-500 dark:text-slate-400 font-medium">
            Mostrando {filteredRequests.length} estudio(s) documentados
          </span>
        </div>

        {/* Lista de Estudios */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/70 dark:bg-slate-950/60">
          {loading ? (
            <div className="py-12 text-center text-slate-400">
              <p className="animate-pulse">Consultando historial en base de datos...</p>
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="py-16 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
              <FileText className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
              <p className="font-semibold text-slate-600 dark:text-slate-300">No hay estudios previos registrados</p>
              <p className="text-xs text-slate-400 mt-1">
                Los estudios de laboratorio e imagenología capturados aparecerán ordenados en esta lista.
              </p>
            </div>
          ) : (
            filteredRequests.map((req) => {
              const isLab = req.type === 'laboratorio';
              const isComp = req.status === 'completado';
              const dateDisplay = formatSafeDate(req.completedAt || req.requestedAt, true);

              return (
                <div
                  key={req.id}
                  className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs space-y-3 hover:border-slate-300 dark:hover:border-slate-600 transition"
                >
                  {/* Encabezado del estudio */}
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-2.5 rounded-xl ${
                          isLab
                            ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                            : 'bg-cyan-100 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300'
                        }`}
                      >
                        {isLab ? (
                          <FlaskConical className="w-5 h-5" />
                        ) : (
                          <Stethoscope className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                            {req.studies?.join(', ') || 'Estudio Clínico'}
                          </h4>
                          {req.isExternal && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-1">
                              <Building className="w-3 h-3" />
                              {req.externalInstitution || 'Externo'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {isLab ? 'Laboratorio Clínico' : 'Gabinete / Imagenología'} · Solicitado por:{' '}
                          <strong className="text-slate-700 dark:text-slate-200">{req.requestedBy || 'Médico'}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          isComp
                            ? 'bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                            : req.status === 'cancelado'
                              ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {isComp ? 'Completado' : req.status === 'cancelado' ? 'Anulado' : 'Pendiente'}
                      </span>
                      <p className="text-[11px] text-slate-400 mt-1">{dateDisplay}</p>
                    </div>
                  </div>

                  {/* Interpretación Radiológica si existe */}
                  {!isLab && req.interpretacion && (
                    <div className="p-3 rounded-xl border border-blue-100 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/25 space-y-1.5 text-xs">
                      {req.interpretacion.tecnica && (
                        <p className="text-slate-600 dark:text-slate-300">
                          <strong className="text-slate-800 dark:text-white uppercase text-[10px]">Técnica:</strong>{' '}
                          {req.interpretacion.tecnica}
                        </p>
                      )}
                      {req.interpretacion.hallazgos && (
                        <div>
                          <strong className="text-slate-800 dark:text-white uppercase text-[10px] block mb-0.5">
                            Hallazgos Radiológicos:
                          </strong>
                          <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                            {req.interpretacion.hallazgos}
                          </p>
                        </div>
                      )}
                      {req.interpretacion.conclusion && (
                        <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800">
                          <strong className="text-blue-800 dark:text-cyan-400 uppercase text-[10px] block mb-0.5">
                            Conclusión / Impresión Diagnóstica:
                          </strong>
                          <p className="text-blue-950 dark:text-blue-200 font-bold">
                            {req.interpretacion.conclusion}
                          </p>
                        </div>
                      )}
                      {req.interpretacion.radiologoNombre && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Radiólogo: <strong>{req.interpretacion.radiologoNombre}</strong>
                          {req.interpretacion.radiologoCedula ? ` (Céd. ${req.interpretacion.radiologoCedula})` : ''}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Tabla compacta de parámetros si existen */}
                  {req.parametricData && req.parametricData.length > 0 && (
                    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40">
                      <table className="w-full text-xs text-left">
                        <thead>
                          <tr className="bg-slate-100/80 dark:bg-slate-800 text-slate-600 dark:text-slate-200 font-semibold border-b border-slate-200 dark:border-slate-700 text-[10.5px]">
                            <th className="py-1.5 px-3">Parámetro</th>
                            <th className="py-1.5 px-3 text-right">Resultado</th>
                            <th className="py-1.5 px-3">Unidades</th>
                            <th className="py-1.5 px-3">Referencia</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700/80">
                          {req.parametricData.map((p, idx) => (
                            <tr key={idx} className={p.esFueraDeRango ? 'bg-red-50/50 dark:bg-red-950/35' : ''}>
                              <td className="py-1.5 px-3 font-medium text-slate-800 dark:text-slate-100">{p.parametro}</td>
                              <td
                                className={`py-1.5 px-3 text-right font-bold ${
                                  p.esFueraDeRango
                                    ? 'text-red-700 dark:text-red-300'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {p.resultado || '—'}
                              </td>
                              <td className="py-1.5 px-3 text-slate-500 dark:text-slate-400 text-[11px]">{p.unidades}</td>
                              <td className="py-1.5 px-3 text-slate-500 dark:text-slate-400 text-[11px]">{p.referencia}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Resumen o interpretación escrita */}
                  {req.resultsText && !req.parametricData && !req.interpretacion && (
                    <div className="text-xs bg-slate-50 dark:bg-slate-800 p-2.5 rounded-lg text-slate-700 dark:text-slate-200 whitespace-pre-wrap font-mono">
                      {req.resultsText}
                    </div>
                  )}

                  {req.notes && (
                    <p className="text-xs text-amber-900 dark:text-amber-200 bg-amber-50/70 dark:bg-amber-950/35 p-2 rounded-lg border border-amber-200 dark:border-amber-800">
                      <strong>Nota clínica:</strong> {req.notes}
                    </p>
                  )}

                  {/* Barra de Acciones del Estudio */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Adjuntos */}
                      {req.resultAttachments?.map((att, i) => (
                        <a
                          key={i}
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium flex items-center gap-1 transition"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Ver {att.name}</span>
                        </a>
                      ))}

                      {/* Botón Ver DICOM si es imagenología */}
                      {!isLab && req.resultAttachments?.[0]?.url && onOpenDicom && (
                        <button
                          type="button"
                          onClick={() => onOpenDicom(req.resultAttachments![0].url)}
                          className="px-2.5 py-1 rounded bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-200 dark:border-indigo-700 flex items-center gap-1 transition cursor-pointer"
                        >
                          <ImageIcon className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
                          <span>Abrir en Visor DICOM</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Copiar o insertar en nota */}
                      <button
                        type="button"
                        onClick={() => handleCopySummary(req)}
                        className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium flex items-center gap-1 transition cursor-pointer"
                        title={
                          onInsertSummary
                            ? 'Insertar hallazgos directamente en la nota médica'
                            : 'Copiar hallazgos al portapapeles'
                        }
                      >
                        <ClipboardCopy className="w-3 h-3" />
                        <span>
                          {copiedId === req.id
                            ? '¡Copiado!'
                            : onInsertSummary
                              ? 'Anexar a Nota'
                              : 'Copiar resumen'}
                        </span>
                      </button>

                      {/* Imprimir */}
                      <button
                        type="button"
                        onClick={() => handlePrintRequest(req)}
                        className="px-2.5 py-1 rounded bg-sky-50 dark:bg-sky-950/50 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-800 dark:text-sky-200 font-bold border border-sky-200 dark:border-sky-800 flex items-center gap-1 transition cursor-pointer"
                      >
                        <Printer className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                        <span>Imprimir</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <footer className="px-5 py-3 bg-slate-100 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            Cerrar
          </button>
        </footer>
      </div>
    </div>
  );
}
