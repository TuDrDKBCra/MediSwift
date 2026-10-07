import React, { useState } from 'react';
import type { Patient, Theme } from '../../types';
import type { AuxiliaryRequest } from '../../types/auxiliary';
import { HisPanel } from '../ui/HisPanel';
import { useAuxiliaryRequests } from '../../hooks/useAuxiliaryRequests';
import { QRCodeSVG } from 'qrcode.react';
import {
  ExternalLink,
  FileText,
  FlaskConical,
  Stethoscope,
  Image as ImageIcon,
  Upload,
  Plus,
  Clock,
  Printer,
  Edit2,
  Building,
} from 'lucide-react';
import { DicomViewer } from '../dicom/DicomViewer';
import { uploadFile } from '../../services/uploadService';
import { LaboratorioCaptureModal } from './LaboratorioCaptureModal';
import { HistorialEstudiosModal } from './HistorialEstudiosModal';
import { printLaboratorioResult } from '../../utils/printLaboratorioResult';

interface Props {
  patient: Patient;
  theme: Theme;
}

export function ResultadosTab({ patient, theme }: Props) {
  const { requests: auxRequests } = useAuxiliaryRequests(patient.id);
  const [viewingDicomUrl, setViewingDicomUrl] = useState<string | null>(null);
  const [uploadingDicom, setUploadingDicom] = useState(false);
  const [uploadedDicomUrl, setUploadedDicomUrl] = useState<string | null>(null);

  // Modales de Laboratorio e Historial
  const [isLabModalOpen, setIsLabModalOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState<AuxiliaryRequest | null>(null);
  const [isHistorialModalOpen, setIsHistorialModalOpen] = useState(false);

  const resultadosCompletados = auxRequests.filter((r) => r.status === 'completado');

  const handleDicomUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Crear URL local instantánea para visualización sin espera de red ni problemas de CORS
    const localUrl = URL.createObjectURL(file);
    setUploadedDicomUrl(localUrl);
    setViewingDicomUrl(localUrl);

    setUploadingDicom(true);
    try {
      const safeName = file.name.replace(/[^\w.\-]+/g, '_');
      const path = `dicom_manual/${patient.id}/${Date.now()}_${safeName}`;
      const contentType = /\.zip$/i.test(file.name) ? 'application/zip' : 'application/dicom';
      const url = await uploadFile(file, path, contentType);
      setUploadedDicomUrl(url);
    } catch (err) {
      console.warn('Subida de respaldo a la nube en segundo plano falló, estudio visible localmente:', err);
    } finally {
      setUploadingDicom(false);
    }
  };

  const handlePrintLab = (req: AuxiliaryRequest) => {
    if (req.parametricData && req.parametricData.length > 0) {
      printLaboratorioResult({
        patient,
        request: req,
        items: req.parametricData,
        studyName: req.studies?.[0] || 'Laboratorio Clínico',
        notes: req.notes,
        chemicalSigner: req.completedBy || 'Q.F.B. Responsable de Laboratorio',
        physicianName: req.requestedBy || 'Médico Tratante',
        sampleType: req.sampleType,
        isExternal: req.isExternal,
        externalLabName: req.externalInstitution,
      });
    } else {
      window.print();
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Modal Visor DICOM */}
      {viewingDicomUrl && (
        <DicomViewer url={viewingDicomUrl} onClose={() => setViewingDicomUrl(null)} />
      )}

      {/* Modal de Captura y Edición de Laboratorio */}
      {isLabModalOpen && (
        <LaboratorioCaptureModal
          patient={patient}
          theme={theme}
          actorName="Personal de Laboratorio"
          existingRequest={editingRequest}
          onClose={() => {
            setIsLabModalOpen(false);
            setEditingRequest(null);
          }}
          onSuccess={() => {
            setIsLabModalOpen(false);
            setEditingRequest(null);
          }}
        />
      )}

      {/* Modal de Historial de Estudios Previos */}
      {isHistorialModalOpen && (
        <HistorialEstudiosModal
          patient={patient}
          theme={theme}
          onClose={() => setIsHistorialModalOpen(false)}
          onOpenDicom={(url) => setViewingDicomUrl(url)}
        />
      )}

      <HisPanel title="Resultados de Estudios" subtitle="Laboratorio Clínico e Imagenología">
        {resultadosCompletados.length > 0 && (
          <div className="p-4 bg-teal-50 dark:bg-teal-900/20 border-b border-teal-100 dark:border-teal-800 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex-1">
              <h4 className="text-sm font-bold text-teal-800 dark:text-teal-400">Portal del Paciente</h4>
              <p className="text-xs text-teal-600 dark:text-teal-500 mb-2">
                El paciente puede consultar sus resultados escaneando este código QR desde su celular, o ingresando a este enlace:
              </p>
              <code className="text-xs font-bold inline-block bg-white dark:bg-slate-800 px-2 py-1 rounded select-all break-all border border-teal-200 dark:border-teal-700">
                {window.location.origin}/portal/{patient.id}
              </code>
            </div>

            <div className="flex items-center gap-6 bg-white dark:bg-slate-900 p-3 rounded-xl shadow-sm border border-teal-100 dark:border-teal-800">
              <div className="text-right">
                <span className="block text-[10px] uppercase tracking-wider text-teal-600 dark:text-teal-500 font-bold mb-1">
                  PIN de Acceso
                </span>
                <div className="text-2xl font-mono font-black text-teal-700 dark:text-teal-400 tracking-[0.2em]">
                  {patient.portalPin || (patient.folioNumero || patient.id).slice(-4)}
                </div>
              </div>
              <div className="w-px h-16 bg-slate-200 dark:bg-slate-700 hidden md:block"></div>
              <div className="p-1.5 bg-white rounded-lg shadow-sm shrink-0">
                <QRCodeSVG
                  value={`${window.location.origin}/portal/${patient.id}`}
                  size={80}
                  level="Q"
                  includeMargin={false}
                />
              </div>
            </div>
          </div>
        )}

        {/* --- Barra de Acciones Principales de Estudios --- */}
        <div className="px-4 pt-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Botón Capturar Laboratorio */}
            <button
              type="button"
              onClick={() => {
                setEditingRequest(null);
                setIsLabModalOpen(true);
              }}
              className="bg-[#0B2F64] hover:bg-[#1F4E79] text-white px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <FlaskConical className="w-4 h-4 text-teal-300" />
              <span>+ Capturar Laboratorio</span>
            </button>

            {/* Subir Archivo DICOM */}
            <label className="cursor-pointer bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-3.5 py-2.5 rounded-xl border border-indigo-200 transition flex items-center gap-2 text-xs font-bold shadow-xs">
              <Upload className="w-4 h-4 text-indigo-600" />
              <span>{uploadingDicom ? 'Subiendo…' : 'Subir DICOM'}</span>
              <input
                type="file"
                className="hidden"
                accept=".dcm,.dicom,.zip,.DCM"
                onChange={handleDicomUpload}
                disabled={uploadingDicom}
              />
            </label>

            {/* Placa DICOM de Prueba */}
            <button
              type="button"
              onClick={() => setViewingDicomUrl('/samples/radiografia_ejemplo.dcm')}
              className="text-xs font-bold bg-teal-50 text-teal-800 px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 hover:bg-teal-100 transition border border-teal-200 cursor-pointer shadow-xs"
              title="Abrir estudio radiológico DICOM de prueba (Tórax PA)"
            >
              <ImageIcon className="w-4 h-4 text-teal-600" />
              <span>Placa DICOM de Prueba</span>
            </button>

            {uploadedDicomUrl && (
              <button
                type="button"
                onClick={() => setViewingDicomUrl(uploadedDicomUrl)}
                className="text-xs font-bold bg-indigo-100 text-indigo-800 px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 hover:bg-indigo-200 transition border border-indigo-300 cursor-pointer"
              >
                <ImageIcon className="w-4 h-4" />
                <span>Último DICOM</span>
              </button>
            )}
          </div>

          {/* Botón Historial de Estudios Previos */}
          <button
            type="button"
            onClick={() => setIsHistorialModalOpen(true)}
            className="text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 px-3.5 py-2.5 rounded-xl border border-slate-300 transition flex items-center gap-1.5 cursor-pointer"
            title="Consultar atenciones y estudios previos del paciente"
          >
            <Clock className="w-4 h-4 text-slate-500" />
            <span>Historial de Estudios Previos ({auxRequests.length})</span>
          </button>
        </div>

        {/* Lista de Resultados del Expediente */}
        <div className="p-4 space-y-4">
          {resultadosCompletados.length === 0 ? (
            <div className="text-center p-8 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
              <FileText className="w-12 h-12 mx-auto text-slate-400 mb-3" />
              <p className="text-slate-600 font-semibold">No hay resultados registrados en esta atención.</p>
              <p className="text-xs text-slate-400 mt-1">
                Utiliza el botón "+ Capturar Laboratorio" o "Subir DICOM" para ingresar los resultados de este paciente.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {resultadosCompletados.map((req) => (
                <div
                  key={req.id}
                  className="p-4 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 shadow-sm space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-2.5 rounded-xl ${
                          req.type === 'laboratorio'
                            ? 'bg-purple-100 text-purple-700'
                            : 'bg-cyan-100 text-cyan-700'
                        }`}
                      >
                        {req.type === 'laboratorio' ? (
                          <FlaskConical className="w-5 h-5" />
                        ) : (
                          <Stethoscope className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-sm text-mdc-blue">
                            {req.studies.join(', ')}
                          </h4>
                          {req.isExternal && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1">
                              <Building className="w-3 h-3" />
                              {req.externalInstitution || 'Externo'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {req.type === 'laboratorio' ? 'Laboratorio Clínico' : 'Imagenología'} · Validó:{' '}
                          <strong>{req.completedBy || 'Personal autorizado'}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs bg-teal-100 text-teal-800 px-2.5 py-0.5 rounded-full font-bold">
                        {new Date(req.completedAt!).toLocaleDateString()}
                      </span>

                      {/* Botón Imprimir Reporte de Laboratorio */}
                      {req.type === 'laboratorio' && req.parametricData && (
                        <button
                          type="button"
                          onClick={() => handlePrintLab(req)}
                          className="px-2.5 py-1 text-xs font-bold bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-lg flex items-center gap-1 transition cursor-pointer"
                          title="Imprimir reporte formal de laboratorio"
                        >
                          <Printer className="w-3.5 h-3.5 text-sky-600" />
                          <span>Imprimir</span>
                        </button>
                      )}

                      {/* Botón Editar Laboratorio */}
                      {req.type === 'laboratorio' && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRequest(req);
                            setIsLabModalOpen(true);
                          }}
                          className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-lg flex items-center gap-1 transition cursor-pointer"
                          title="Editar parámetros o agregar renglones"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                          <span>Editar</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Tabla Paramétrica si existe */}
                  {req.parametricData && req.parametricData.length > 0 ? (
                    <div className="overflow-x-auto rounded-lg border border-slate-100 bg-slate-50/60">
                      <table className="w-full text-xs text-left">
                        <thead>
                          <tr className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200 text-[10.5px]">
                            <th className="py-1.5 px-3">Análisis / Parámetro</th>
                            <th className="py-1.5 px-3 text-right">Resultado</th>
                            <th className="py-1.5 px-3">Unidades</th>
                            <th className="py-1.5 px-3">Referencia</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {req.parametricData.map((item, idx) => (
                            <tr key={idx} className={item.esFueraDeRango ? 'bg-red-50/60' : ''}>
                              <td className="py-1.5 px-3 font-medium text-slate-800">{item.parametro}</td>
                              <td
                                className={`py-1.5 px-3 text-right font-bold ${
                                  item.esFueraDeRango ? 'text-red-700' : 'text-slate-900'
                                }`}
                              >
                                {item.resultado || '—'}
                              </td>
                              <td className="py-1.5 px-3 text-slate-500 text-[11px]">{item.unidades}</td>
                              <td className="py-1.5 px-3 text-slate-500 text-[11px]">{item.referencia}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap bg-slate-50 dark:bg-slate-800 p-3 rounded-lg font-mono text-xs">
                      {req.resultsText || 'Sin interpretación escrita.'}
                    </div>
                  )}

                  {req.notes && (
                    <p className="text-xs text-amber-900 bg-amber-50/70 p-2.5 rounded-lg border border-amber-200">
                      <strong>Interpretación clínica:</strong> {req.notes}
                    </p>
                  )}

                  {/* Archivos adjuntos */}
                  {req.resultAttachments && req.resultAttachments.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                      {req.resultAttachments.map((att, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <a
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-3 py-1.5 rounded-lg border dark:border-slate-600 flex items-center gap-1.5 transition text-mdc-blue font-semibold"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Ver {att.name}
                          </a>
                          {req.type === 'imagenologia' && (
                            <button
                              type="button"
                              onClick={() => setViewingDicomUrl(att.url)}
                              className="text-xs font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300 px-3 py-1.5 rounded-lg flex items-center gap-1 hover:bg-indigo-200 dark:hover:bg-indigo-800 transition border border-indigo-200 dark:border-indigo-700 cursor-pointer"
                            >
                              <ImageIcon className="w-3.5 h-3.5" /> Ver en Visor DICOM
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </HisPanel>
    </div>
  );
}
