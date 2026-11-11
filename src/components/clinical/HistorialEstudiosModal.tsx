import React, { useState } from 'react';
import {
  X,
  FileText,
  FlaskConical,
  Stethoscope,
  ExternalLink,
  Printer,
  Calendar,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Building,
  ClipboardCopy,
} from 'lucide-react';
import type { Patient, Theme } from '../../types';
import type { AuxiliaryRequest } from '../../types/auxiliary';
import { useAuxiliaryRequests } from '../../hooks/useAuxiliaryRequests';
import { printLaboratorioResult } from '../../utils/printLaboratorioResult';
import { clinicalInstitutionService } from '../../services/clinicalInstitutionService';

interface Props {
  patient: Patient;
  theme: Theme;
  onClose: () => void;
  onOpenDicom?: (url: string) => void;
  onInsertSummary?: (text: string) => void;
}

export function HistorialEstudiosModal({
  patient,
  theme,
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
    if (req.type === 'laboratorio' && req.parametricData && req.parametricData.length > 0) {
      printLaboratorioResult({
        patient,
        request: req,
        items: req.parametricData,
        studyName: req.studies?.[0] || 'Laboratorio Clínico',
        notes: req.notes,
        chemicalSigner: req.completedBy || 'Q.F.B. Responsable',
        physicianName: req.requestedBy || 'Médico Tratante',
        isExternal: req.isExternal,
        externalLabName: req.externalInstitution,
      });
    } else {
      // Impresión de ventana genérica de resultados
      const win = window.open('', '_blank');
      if (win) {
        win.document.write(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>${req.studies?.join(', ') || 'Estudio'}</title>
            <style>
              body { font-family: system-ui, sans-serif; padding: 24px; color: #1e293b; }
              h2 { color: #1F4E79; }
              .box { background: #f8fafc; border: 1px solid #cbd5e1; padding: 16px; border-radius: 8px; white-space: pre-wrap; font-size: 11pt; }
            </style>
          </head>
          <body>
            <h2>${clinicalInstitutionService.getActiveInstitution().name || 'MediSwift Clinical Platform'} · ${req.type === 'laboratorio' ? 'Laboratorio Clínico' : 'Imagenología'}</h2>
            <p><strong>Paciente:</strong> ${patient.nombre} · <strong>Fecha:</strong> ${new Date(req.completedAt || req.requestedAt).toLocaleDateString()}</p>
            <p><strong>Estudio(s):</strong> ${req.studies?.join(', ')}</p>
            <div class="box">${req.resultsText || 'Sin resultados escritos.'}</div>
            <script>window.print();</script>
          </body>
          </html>
        `);
        win.document.close();
      }
    }
  };

  const handleCopySummary = (req: AuxiliaryRequest) => {
    const summary = `[${req.type.toUpperCase()}] ${req.studies?.join(', ')} (${new Date(
      req.completedAt || req.requestedAt
    ).toLocaleDateString()}):\n${req.resultsText || 'Completado'}\n`;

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-sm animate-in fade-in overflow-y-auto font-sans">
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col border border-slate-200 overflow-hidden text-slate-900"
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
        <div className="px-5 py-3 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 shadow-xs">
            <button
              type="button"
              onClick={() => setFilterType('all')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                filterType === 'all'
                  ? 'bg-slate-900 text-white font-bold'
                  : 'text-slate-600 hover:text-slate-900'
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
                  : 'text-slate-600 hover:text-purple-900'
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
                  : 'text-slate-600 hover:text-cyan-900'
              }`}
            >
              <Stethoscope className="w-3.5 h-3.5" />
              <span>Imagenología</span>
            </button>
          </div>

          <span className="text-slate-500 font-medium">
            Mostrando {filteredRequests.length} estudio(s) documentados
          </span>
        </div>

        {/* Lista de Estudios */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/70">
          {loading ? (
            <div className="py-12 text-center text-slate-400">
              <p className="animate-pulse">Consultando historial en base de datos...</p>
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="py-16 text-center text-slate-400 bg-white rounded-xl border border-dashed border-slate-300">
              <FileText className="w-12 h-12 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">No hay estudios previos registrados</p>
              <p className="text-xs text-slate-400 mt-1">
                Los estudios de laboratorio e imagenología capturados aparecerán ordenados en esta lista.
              </p>
            </div>
          ) : (
            filteredRequests.map((req) => {
              const isLab = req.type === 'laboratorio';
              const isComp = req.status === 'completado';
              const dateDisplay = new Date(req.completedAt || req.requestedAt).toLocaleString('es-MX', {
                dateStyle: 'medium',
                timeStyle: 'short',
              });

              return (
                <div
                  key={req.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3 hover:border-slate-300 transition"
                >
                  {/* Encabezado del estudio */}
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-2.5 rounded-xl ${
                          isLab ? 'bg-purple-100 text-purple-700' : 'bg-cyan-100 text-cyan-700'
                        }`}
                      >
                        {isLab ? (
                          <FlaskConical className="w-5 h-5" />
                        ) : (
                          <Stethoscope className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-sm text-slate-900">
                            {req.studies?.join(', ') || 'Estudio Clínico'}
                          </h4>
                          {req.isExternal && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1">
                              <Building className="w-3 h-3" />
                              {req.externalInstitution || 'Externo'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {isLab ? 'Laboratorio Clínico' : 'Gabinete / Imagenología'} · Solicitado por:{' '}
                          <strong>{req.requestedBy || 'Médico'}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800">
                        {isComp ? 'Completado' : req.status}
                      </span>
                      <p className="text-[11px] text-slate-400 mt-1">{dateDisplay}</p>
                    </div>
                  </div>

                  {/* Tabla compacta de parámetros si existen */}
                  {req.parametricData && req.parametricData.length > 0 && (
                    <div className="overflow-x-auto rounded-lg border border-slate-100 bg-slate-50/50">
                      <table className="w-full text-xs text-left">
                        <thead>
                          <tr className="bg-slate-100/70 text-slate-600 font-semibold border-b border-slate-200 text-[10.5px]">
                            <th className="py-1.5 px-3">Parámetro</th>
                            <th className="py-1.5 px-3 text-right">Resultado</th>
                            <th className="py-1.5 px-3">Unidades</th>
                            <th className="py-1.5 px-3">Referencia</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {req.parametricData.map((p, idx) => (
                            <tr key={idx} className={p.esFueraDeRango ? 'bg-red-50/50' : ''}>
                              <td className="py-1.5 px-3 font-medium text-slate-800">{p.parametro}</td>
                              <td
                                className={`py-1.5 px-3 text-right font-bold ${
                                  p.esFueraDeRango ? 'text-red-700' : 'text-slate-900'
                                }`}
                              >
                                {p.resultado || '—'}
                              </td>
                              <td className="py-1.5 px-3 text-slate-500 text-[11px]">{p.unidades}</td>
                              <td className="py-1.5 px-3 text-slate-500 text-[11px]">{p.referencia}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Resumen o interpretación escrita */}
                  {req.resultsText && !req.parametricData && (
                    <div className="text-xs bg-slate-50 p-2.5 rounded-lg text-slate-700 whitespace-pre-wrap font-mono">
                      {req.resultsText}
                    </div>
                  )}

                  {req.notes && (
                    <p className="text-xs text-amber-900 bg-amber-50/70 p-2 rounded-lg border border-amber-200">
                      <strong>Nota clínica:</strong> {req.notes}
                    </p>
                  )}

                  {/* Barra de Acciones del Estudio */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div className="flex items-center gap-2">
                      {/* Adjuntos */}
                      {req.resultAttachments?.map((att, i) => (
                        <a
                          key={i}
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium flex items-center gap-1 transition"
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
                          className="px-2.5 py-1 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold border border-indigo-200 flex items-center gap-1 transition cursor-pointer"
                        >
                          <ImageIcon className="w-3 h-3 text-indigo-600" />
                          <span>Abrir en Visor DICOM</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Copiar o insertar en nota */}
                      <button
                        type="button"
                        onClick={() => handleCopySummary(req)}
                        className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium flex items-center gap-1 transition cursor-pointer"
                        title="Copiar hallazgos para incluir en la nota médica"
                      >
                        <ClipboardCopy className="w-3 h-3" />
                        <span>{copiedId === req.id ? '¡Copiado!' : 'Anexar a Nota'}</span>
                      </button>

                      {/* Imprimir */}
                      <button
                        type="button"
                        onClick={() => handlePrintRequest(req)}
                        className="px-2.5 py-1 rounded bg-sky-50 hover:bg-sky-100 text-sky-800 font-bold border border-sky-200 flex items-center gap-1 transition cursor-pointer"
                      >
                        <Printer className="w-3 h-3 text-sky-600" />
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
        <footer className="px-5 py-3 bg-slate-100 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-white hover:bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
          >
            Cerrar
          </button>
        </footer>
      </div>
    </div>
  );
}
