
import React, { useState } from 'react';
import type { Patient, Theme } from '../../types';
import { HisPanel } from '../ui/HisPanel';
import { useAuxiliaryRequests } from '../../hooks/useAuxiliaryRequests';
import { QRCodeSVG } from 'qrcode.react';
import { ExternalLink, FileText, FlaskConical, Stethoscope, Image as ImageIcon, Upload } from '../../constants/icons';
import { DicomViewer } from '../dicom/DicomViewer';
import { uploadFile } from '../../services/uploadService';

interface Props {
  patient: Patient;
  theme: Theme;
}

export function ResultadosTab({ patient }: Props) {
  const { requests: auxRequests } = useAuxiliaryRequests(patient.id);
  const [viewingDicomUrl, setViewingDicomUrl] = useState<string | null>(null);
  const [uploadingDicom, setUploadingDicom] = useState(false);
  const [uploadedDicomUrl, setUploadedDicomUrl] = useState<string | null>(null);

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

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {viewingDicomUrl && (
        <DicomViewer url={viewingDicomUrl} onClose={() => setViewingDicomUrl(null)} />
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

        {/* --- Barra de acción: Subir DICOM --- */}
        <div className="px-4 pt-4 flex flex-wrap items-center gap-3">
          <label className="cursor-pointer bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 px-4 py-2.5 rounded-xl border border-indigo-200 dark:border-indigo-700 transition flex items-center gap-2 shadow-sm">
            <Upload className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span className="text-sm font-bold text-indigo-700 dark:text-indigo-300">
              {uploadingDicom ? 'Subiendo…' : 'Subir Archivo DICOM'}
            </span>
            <input
              type="file"
              className="hidden"
              accept=".dcm,.dicom,.zip,.DCM"
              onChange={handleDicomUpload}
              disabled={uploadingDicom}
            />
          </label>
          <button
            type="button"
            onClick={() => setViewingDicomUrl('/samples/radiografia_ejemplo.dcm')}
            className="text-sm font-bold bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300 px-4 py-2.5 rounded-xl flex items-center gap-1.5 hover:bg-teal-100 dark:hover:bg-teal-900/50 transition border border-teal-200 dark:border-teal-700 cursor-pointer shadow-sm"
            title="Abrir estudio radiológico DICOM de prueba (Tórax PA)"
          >
            <ImageIcon className="w-4 h-4 text-teal-600 dark:text-teal-400" /> Placa DICOM de Prueba
          </button>
          {uploadedDicomUrl && (
            <button
              onClick={() => setViewingDicomUrl(uploadedDicomUrl)}
              className="text-sm font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300 px-4 py-2.5 rounded-xl flex items-center gap-1.5 hover:bg-indigo-200 dark:hover:bg-indigo-800 transition border border-indigo-200 dark:border-indigo-700 cursor-pointer"
            >
              <ImageIcon className="w-4 h-4" /> Abrir último DICOM subido
            </button>
          )}
        </div>
        
        <div className="p-4 space-y-4">
          {resultadosCompletados.length === 0 ? (
            <div className="text-center p-8 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
              <FileText className="w-12 h-12 mx-auto text-slate-400 mb-3" />
              <p className="text-slate-500 font-medium">No hay resultados disponibles para este paciente.</p>
              <p className="text-xs text-slate-400 mt-2">Puede subir un archivo DICOM con el botón de arriba para visualizarlo.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {resultadosCompletados.map((req) => (
                <div key={req.id} className="p-4 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 shadow-sm">
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-xl ${req.type === 'laboratorio' ? 'bg-purple-100 text-purple-600' : 'bg-cyan-100 text-cyan-600'}`}>
                        {req.type === 'laboratorio' ? <FlaskConical className="w-5 h-5" /> : <Stethoscope className="w-5 h-5" />}
                      </div>
                      <div>
                        <h4 className="font-bold text-mdc-blue">
                          {req.type === 'laboratorio' ? 'Laboratorio Clínico' : 'Imagenología'}
                        </h4>
                        <p className="text-xs text-slate-500">{req.studies.join(', ')}</p>
                      </div>
                    </div>
                    <span className="text-xs bg-teal-100 text-teal-800 px-2 py-0.5 rounded-full font-bold">
                      Completado el {new Date(req.completedAt!).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap bg-slate-50 dark:bg-slate-800 p-3 rounded-lg">
                    {req.resultsText || 'Sin interpretación escrita.'}
                  </div>
                  {req.resultAttachments && req.resultAttachments.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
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
                              onClick={() => setViewingDicomUrl(att.url)}
                              className="text-xs font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300 px-3 py-1.5 rounded-lg flex items-center gap-1 hover:bg-indigo-200 dark:hover:bg-indigo-800 transition border border-indigo-200 dark:border-indigo-700"
                            >
                              <ImageIcon className="w-3.5 h-3.5" /> Ver DICOM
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
