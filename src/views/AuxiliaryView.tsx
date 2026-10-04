import React, { useState } from 'react';
import type { Theme } from '../types';
import { useAuth } from '../hooks/useAuth';
import { useAuxiliaryRequests } from '../hooks/useAuxiliaryRequests';
import { HisPanel } from '../components/ui/HisPanel';
import { FlaskConical, Stethoscope, Clock, CheckCircle, FileText, Upload, Image as ImageIcon } from 'lucide-react';
import type { AuxiliaryRequest } from '../types/auxiliary';
import { TextArea } from '../components/forms';
import { uploadFile } from '../services/uploadService';
import { DicomViewer } from '../components/dicom/DicomViewer';
import { BandejaRadiografias } from '../components/dicom/BandejaRadiografias';

interface Props {
  theme: Theme;
  type: 'laboratorio' | 'imagenologia';
  onTypeChange?: (type: 'laboratorio' | 'imagenologia') => void;
}

export const AuxiliaryView: React.FC<Props> = ({ theme, type, onTypeChange }) => {
  const { profile } = useAuth();
  const { requests, loading, completeRequest } = useAuxiliaryRequests(undefined, type);
  const [selectedReq, setSelectedReq] = useState<AuxiliaryRequest | null>(null);
  const [resultsText, setResultsText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [fileUrl, setFileUrl] = useState('');
  const [viewingDicomUrl, setViewingDicomUrl] = useState<string | null>(null);

  const title = type === 'laboratorio' ? 'Laboratorio Clínico' : 'Imagenología';
  const Icon = type === 'laboratorio' ? FlaskConical : Stethoscope;

  const handleComplete = async () => {
    if (!selectedReq) return;
    try {
      const attachments = fileUrl ? [{ url: fileUrl, name: 'Reporte' }] : [];
      await completeRequest(selectedReq.id, profile?.nombre || 'Técnico', resultsText, attachments);
      setSelectedReq(null);
      setResultsText('');
      setFileUrl('');
    } catch (err) {
      console.error(err);
      console.error('Error al completar la solicitud');
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setUploading(true);
    try {
      // Usaremos un folder en storage para los resultados
      const path = `auxiliary_results/${Date.now()}_${file.name}`;
      const url = await uploadFile(file, path);
      setFileUrl(url);
    } catch (err) {
      console.error(err);
      console.error('Error al subir el archivo');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 space-y-6 relative">
      {viewingDicomUrl && (
        <DicomViewer url={viewingDicomUrl} onClose={() => setViewingDicomUrl(null)} />
      )}
      {type === 'imagenologia' && <BandejaRadiografias theme={theme} />}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className={`p-3 rounded-xl ${theme.panel} ${theme.border} border shadow-sm`}>
            <Icon className="w-6 h-6 text-mdc-teal" />
          </div>
          <div>
            <h1 className={`text-2xl font-black ${theme.text}`}>{title}</h1>
            <p className={theme.muted}>Gestión de solicitudes y captura de resultados.</p>
          </div>
        </div>

        {onTypeChange && (
          <div className="flex bg-slate-200/80 dark:bg-slate-800 p-1 rounded-xl border border-slate-300 dark:border-slate-700 shadow-xs">
            <button
              type="button"
              onClick={() => onTypeChange('laboratorio')}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                type === 'laboratorio'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              Laboratorio
            </button>
            <button
              type="button"
              onClick={() => onTypeChange('imagenologia')}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                type === 'imagenologia'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Imagenología
            </button>
          </div>
        )}
      </header>

      {loading ? (
        <div>Cargando solicitudes...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-1 space-y-4">
            <h2 className={`font-bold ${theme.text}`}>Solicitudes Pendientes</h2>
            {requests.filter(r => r.status === 'pendiente').map(req => (
              <div
                key={req.id}
                className={`p-4 rounded-xl border cursor-pointer transition ${theme.panel} ${
                  selectedReq?.id === req.id ? 'border-mdc-teal ring-1 ring-mdc-teal shadow-md' : theme.border
                }`}
                onClick={() => {
                  setSelectedReq(req);
                  setResultsText('');
                  setFileUrl('');
                }}
              >
                <div className="flex justify-between items-start mb-2">
                  <h3 className={`font-bold text-sm ${theme.text}`}>{req.patientNombre}</h3>
                  <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-bold">
                    Pendiente
                  </span>
                </div>
                <div className="text-xs space-y-1 mb-2">
                  <p className={theme.muted}>Solicitado por: <span className={theme.text}>{req.requestedBy}</span></p>
                  <p className={theme.muted}>
                    <Clock className="inline w-3 h-3 mr-1" />
                    {new Date(req.requestedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1 mt-2">
                  {req.studies.map(s => (
                    <span key={s} className={`text-[10px] px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 ${theme.text}`}>
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            ))}
            {requests.filter(r => r.status === 'pendiente').length === 0 && (
              <p className={`text-sm ${theme.muted} p-4 border rounded-xl border-dashed`}>
                No hay solicitudes pendientes.
              </p>
            )}
          </div>

          <div className="lg:col-span-2">
            {selectedReq ? (
              <HisPanel title={`Reportar Resultados: ${selectedReq.patientNombre}`}>
                <div className="space-y-4 p-4">
                  <div>
                    <h4 className={`text-xs font-bold uppercase tracking-wider ${theme.muted} mb-2`}>
                      Estudios Solicitados
                    </h4>
                    <ul className={`list-disc list-inside text-sm ${theme.text}`}>
                      {selectedReq.studies.map(s => <li key={s}>{s}</li>)}
                    </ul>
                    {selectedReq.notes && (
                      <div className="mt-2 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg text-sm border dark:border-slate-700">
                        <strong className="text-slate-600 dark:text-slate-400">Notas del médico:</strong><br />
                        {selectedReq.notes}
                      </div>
                    )}
                  </div>
                  
                  <hr className={`border-dashed ${theme.border}`} />
                  
                  <div>
                    <TextArea
                      label="Interpretación / Valores de Resultados"
                      name="resultsText"
                      value={resultsText}
                      onChange={(e) => setResultsText(e.target.value)}
                      placeholder="Escriba los resultados de los estudios aquí..."
                      theme={theme}
                      rows={6}
                    />
                  </div>

                  <div>
                    <label className={`block text-xs font-bold uppercase tracking-wider ${theme.muted} mb-2`}>
                      Adjuntar Archivo (PDF, DICOM ZIP, Imagen)
                    </label>
                    <div className="flex items-center gap-3">
                      <label className="cursor-pointer bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-4 py-2 rounded-lg border dark:border-slate-700 transition flex items-center gap-2">
                        <Upload className="w-4 h-4" />
                        <span className="text-sm font-semibold">{uploading ? 'Subiendo...' : 'Seleccionar archivo'}</span>
                        <input type="file" className="hidden" onChange={handleUpload} disabled={uploading} />
                      </label>
                      {fileUrl && (
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-mdc-teal font-bold flex items-center gap-1">
                            <CheckCircle className="w-4 h-4" /> Archivo adjuntado
                          </span>
                          {type === 'imagenologia' && (
                            <button
                              onClick={() => setViewingDicomUrl(fileUrl)}
                              className="ml-2 text-xs font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300 px-3 py-1 rounded-full flex items-center gap-1 hover:bg-indigo-200 transition"
                            >
                              <ImageIcon className="w-3 h-3" /> Ver DICOM
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 flex justify-end">
                    <button
                      onClick={handleComplete}
                      disabled={uploading || (!resultsText.trim() && !fileUrl)}
                      className="his-btn-primary flex items-center gap-2"
                    >
                      <CheckCircle className="w-4 h-4" />
                      Marcar como Completado
                    </button>
                  </div>
                </div>
              </HisPanel>
            ) : (
              <div className={`p-12 text-center border rounded-2xl border-dashed ${theme.border}`}>
                <FileText className={`w-12 h-12 mx-auto mb-4 ${theme.muted} opacity-50`} />
                <h3 className={`text-lg font-bold ${theme.text}`}>Seleccione una solicitud</h3>
                <p className={theme.muted}>Elija una solicitud de la lista izquierda para capturar sus resultados.</p>
              </div>
            )}
            
            <div className="mt-8">
              <h2 className={`font-bold mb-4 ${theme.text}`}>Historial Reciente (Completados)</h2>
              <div className="space-y-3">
                {requests.filter(r => r.status === 'completado').slice(0, 10).map(req => (
                  <div key={req.id} className={`p-3 rounded-lg flex items-center justify-between border bg-slate-50 dark:bg-slate-900/50 ${theme.border}`}>
                    <div>
                      <h4 className={`font-bold text-sm ${theme.text}`}>{req.patientNombre}</h4>
                      <p className={`text-xs ${theme.muted}`}>
                        {req.studies.join(', ')} · Completado el {new Date(req.completedAt!).toLocaleString()} por {req.completedBy}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1 items-end">
                      <span className="text-xs bg-teal-100 text-teal-800 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                        <CheckCircle className="w-3 h-3" /> Completado
                      </span>
                      {req.resultAttachments && req.resultAttachments.length > 0 && type === 'imagenologia' && (
                        <button
                          onClick={() => setViewingDicomUrl(req.resultAttachments![0].url)}
                          className="text-xs font-bold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 flex items-center gap-1 underline"
                        >
                          <ImageIcon className="w-3 h-3" /> Ver DICOM
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
