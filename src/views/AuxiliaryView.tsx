import React, { useEffect, useState } from 'react';
import type { Patient, Theme } from '../types';
import { useAuth } from '../hooks/useAuth';
import { useAuxiliaryRequests } from '../hooks/useAuxiliaryRequests';
import { HisPanel } from '../components/ui/HisPanel';
import {
  FlaskConical,
  Stethoscope,
  Clock,
  CheckCircle,
  FileText,
  Upload,
  Image as ImageIcon,
  Printer,
  ExternalLink,
  Ban,
  AlertCircle,
  Eye,
} from 'lucide-react';
import type { AuxiliaryRequest } from '../types/auxiliary';
import { TextArea } from '../components/forms';
import { uploadFile } from '../services/uploadService';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../services/tenantStorage';
import { DicomViewer } from '../components/dicom/DicomViewer';
import { BandejaRadiografias } from '../components/dicom/BandejaRadiografias';
import { printLaboratorioResult } from '../utils/printLaboratorioResult';
import { printInterpretacionImagenologia } from '../utils/printInterpretacionImagenologia';

interface Props {
  theme: Theme;
  type: 'laboratorio' | 'imagenologia';
  onTypeChange?: (type: 'laboratorio' | 'imagenologia') => void;
}

function formatSafeDateTime(iso?: string): string {
  if (!iso) return 'Sin fecha';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 'Sin fecha' : d.toLocaleString('es-MX');
}

function minimalPatientFromRequest(req: AuxiliaryRequest): Patient {
  return {
    id: req.patientId,
    nombre: req.patientNombre || 'Paciente',
    nombreCompleto: req.patientNombre || 'Paciente',
    edad: '',
    sexo: 'M',
    aseguradora: '',
    prioridad: 'Verde',
    estado: 'Ambulatorio',
    fechaIngreso: req.requestedAt || new Date().toISOString(),
  } as unknown as Patient;
}

export const AuxiliaryView: React.FC<Props> = ({ theme, type, onTypeChange }) => {
  const { profile, verifiedUser } = useAuth();
  const { requests, loading, completeRequest, cancelRequest } = useAuxiliaryRequests(
    undefined,
    type,
    { verifiedUser },
  );
  const [selectedReq, setSelectedReq] = useState<AuxiliaryRequest | null>(null);
  const [resultsText, setResultsText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fileUrl, setFileUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [viewingDicomUrl, setViewingDicomUrl] = useState<string | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; message: string } | null>(null);

  // Limpiar selección y estado al alternar Laboratorio <-> Imagenología
  useEffect(() => {
    setSelectedReq(null);
    setResultsText('');
    setFileUrl('');
    setFileName('');
    setConfirmCancel(false);
    setCancelReason('');
    setExpandedHistoryId(null);
    setFeedback(null);
  }, [type]);

  const title = type === 'laboratorio' ? 'Laboratorio Clínico' : 'Imagenología';
  const Icon = type === 'laboratorio' ? FlaskConical : Stethoscope;

  const handleComplete = async () => {
    if (!selectedReq) return;
    setSaving(true);
    setFeedback(null);
    try {
      const attachments = fileUrl ? [{ url: fileUrl, name: fileName || 'Reporte' }] : [];
      await completeRequest(
        selectedReq.id,
        profile?.nombre || 'Técnico',
        resultsText,
        attachments,
      );
      setSelectedReq(null);
      setResultsText('');
      setFileUrl('');
      setFileName('');
      setConfirmCancel(false);
      setCancelReason('');
      setFeedback({ kind: 'success', message: 'Resultado guardado y sincronizado en el expediente.' });
    } catch (err) {
      console.error('[AuxiliaryView] Error al completar la solicitud:', err);
      setFeedback({
        kind: 'error',
        message:
          err instanceof Error
            ? `No se pudo guardar el resultado: ${err.message}`
            : 'No se pudo completar la solicitud. Verifica tu conexión y permisos.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!selectedReq) return;
    setSaving(true);
    setFeedback(null);
    try {
      await cancelRequest(
        selectedReq.id,
        profile?.nombre || 'Técnico',
        cancelReason.trim() || 'Solicitud anulada desde servicio auxiliar.',
      );
      setSelectedReq(null);
      setResultsText('');
      setFileUrl('');
      setFileName('');
      setConfirmCancel(false);
      setCancelReason('');
      setFeedback({ kind: 'success', message: 'Solicitud anulada correctamente y registrada en bitácora.' });
    } catch (err) {
      console.error('[AuxiliaryView] Error al anular la solicitud:', err);
      setFeedback({
        kind: 'error',
        message:
          err instanceof Error
            ? `No se pudo anular la solicitud: ${err.message}`
            : 'No se pudo anular la solicitud. Verifica tus permisos.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedReq) return;
    e.target.value = '';
    setFeedback(null);

    const isDicomOrZip = /\.(dcm|dicom|zip)$/i.test(file.name);
    const isImageOrPdf =
      file.type === 'application/pdf' ||
      file.type.startsWith('image/') ||
      /\.(pdf|png|jpe?g|webp|gif)$/i.test(file.name);

    if (!isDicomOrZip && !isImageOrPdf) {
      setFeedback({
        kind: 'error',
        message: 'Formato no permitido. Adjunta PDF, imagen (JPG/PNG/WebP) o archivo DICOM/ZIP.',
      });
      return;
    }

    const maxBytes = isDicomOrZip ? 40 * 1024 * 1024 : 8 * 1024 * 1024;
    if (file.size >= maxBytes) {
      setFeedback({
        kind: 'error',
        message: `El archivo excede el límite permitido (${isDicomOrZip ? '40 MB para DICOM/ZIP' : '8 MB para PDF/Imagen'}).`,
      });
      return;
    }

    setUploading(true);
    try {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const safeName = file.name.replace(/[^\w.\-]+/g, '_');
      const targetPatientId = selectedReq.patientId || 'general';
      const path = isDicomOrZip
        ? tenantDatabaseBridge.getStorageDicomPath(instId, `${targetPatientId}/${Date.now()}_${safeName}`)
        : tenantDatabaseBridge.getStoragePatientPath(
            instId,
            targetPatientId,
            `auxiliares/${Date.now()}_${safeName}`,
          );
      const contentType = isDicomOrZip
        ? /\.zip$/i.test(file.name)
          ? 'application/zip'
          : 'application/dicom'
        : file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : 'image/jpeg');

      const url = await uploadFile(file, path, contentType);
      setFileUrl(url);
      setFileName(file.name);
      setFeedback({ kind: 'success', message: `Archivo "${file.name}" adjuntado correctamente.` });
    } catch (err) {
      console.error('[AuxiliaryView] Error al subir el archivo:', err);
      setFeedback({
        kind: 'error',
        message:
          err instanceof Error
            ? `Error al subir archivo: ${err.message}`
            : 'No se pudo subir el archivo. Verifica permisos de Storage y tamaño.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handlePrintCompleted = (req: AuxiliaryRequest) => {
    const pat = minimalPatientFromRequest(req);
    if (req.type === 'laboratorio') {
      printLaboratorioResult({
        patient: pat,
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
    } else if (req.interpretacion) {
      printInterpretacionImagenologia({
        patient: pat,
        request: req,
        interpretation: req.interpretacion,
        studyName: req.interpretacion.estudio || req.studies?.[0],
        physicianName: req.requestedBy,
        isExternal: req.isExternal,
        externalLabName: req.externalInstitution,
      });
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
              className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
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
              className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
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

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            feedback.kind === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.kind === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline opacity-80 hover:opacity-100 cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      )}

      {loading ? (
        <div className={`text-sm ${theme.muted}`}>Cargando solicitudes...</div>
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
                  setFileName('');
                  setConfirmCancel(false);
                  setCancelReason('');
                  setFeedback(null);
                }}
              >
                <div className="flex justify-between items-start mb-2">
                  <h3 className={`font-bold text-sm ${theme.text}`}>{req.patientNombre}</h3>
                  <span className="text-xs bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full font-bold">
                    Pendiente
                  </span>
                </div>
                <div className="text-xs space-y-1 mb-2">
                  <p className={theme.muted}>Solicitado por: <span className={theme.text}>{req.requestedBy}</span></p>
                  <p className={theme.muted}>
                    <Clock className="inline w-3 h-3 mr-1" />
                    {formatSafeDateTime(req.requestedAt)}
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
              <p className={`text-sm ${theme.muted} p-4 border rounded-xl border-dashed ${theme.border}`}>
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
                      <div className="mt-2 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg text-sm border border-slate-200 dark:border-slate-700">
                        <strong className="text-slate-600 dark:text-slate-400">Notas del médico:</strong><br />
                        <span className={theme.text}>{selectedReq.notes}</span>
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
                      placeholder="Escribe la interpretación clínica o los valores obtenidos..."
                      theme={theme}
                      rows={6}
                    />
                  </div>

                  <div>
                    <label className={`block text-xs font-bold uppercase tracking-wider ${theme.muted} mb-2`}>
                      Adjuntar Archivo (PDF, Imagen o DICOM/ZIP)
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="cursor-pointer bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 transition flex items-center gap-2">
                        <Upload className="w-4 h-4" />
                        <span className={`text-sm font-semibold ${theme.text}`}>{uploading ? 'Subiendo...' : 'Seleccionar archivo'}</span>
                        <input
                          type="file"
                          className="hidden"
                          accept={type === 'imagenologia' ? '.pdf,image/*,.dcm,.dicom,.zip' : '.pdf,image/*'}
                          onChange={handleUpload}
                          disabled={uploading || saving}
                        />
                      </label>
                      {fileUrl && (
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-mdc-teal font-bold flex items-center gap-1">
                            <CheckCircle className="w-4 h-4" /> {fileName || 'Archivo adjuntado'}
                          </span>
                          {type === 'imagenologia' && (
                            <button
                              type="button"
                              onClick={() => setViewingDicomUrl(fileUrl)}
                              className="ml-2 text-xs font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300 px-3 py-1 rounded-full flex items-center gap-1 hover:bg-indigo-200 transition cursor-pointer"
                            >
                              <ImageIcon className="w-3 h-3" /> Ver DICOM
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {confirmCancel && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800 space-y-2">
                      <p className="text-xs font-bold text-rose-800 dark:text-rose-200">
                        ¿Confirmas anular esta solicitud de {selectedReq.patientNombre}?
                      </p>
                      <input
                        type="text"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="Motivo de anulación (opcional)..."
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmCancel(false);
                            setCancelReason('');
                          }}
                          disabled={saving}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={handleCancelRequest}
                          disabled={saving}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                        >
                          {saving ? 'Anulando...' : 'Confirmar Anulación'}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="pt-4 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmCancel((prev) => !prev)}
                      disabled={uploading || saving}
                      className="px-3.5 py-2 rounded-lg text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800 flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Anular solicitud</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleComplete}
                      disabled={uploading || saving || (!resultsText.trim() && !fileUrl)}
                      className="his-btn-primary flex items-center gap-2 cursor-pointer"
                    >
                      <CheckCircle className="w-4 h-4" />
                      {saving ? 'Guardando...' : 'Marcar como Completado'}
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
                {requests.filter(r => r.status === 'completado').slice(0, 10).map(req => {
                  const isExpanded = expandedHistoryId === req.id;
                  return (
                    <div
                      key={req.id}
                      className={`p-3 rounded-lg border bg-slate-50 dark:bg-slate-900/50 ${theme.border} space-y-2`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className={`font-bold text-sm ${theme.text}`}>{req.patientNombre}</h4>
                          <p className={`text-xs ${theme.muted}`}>
                            {req.studies.join(', ')} · Completado el {formatSafeDateTime(req.completedAt || req.requestedAt)} por {req.completedBy || 'Personal'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                            <CheckCircle className="w-3 h-3" /> Completado
                          </span>
                          <button
                            type="button"
                            onClick={() => setExpandedHistoryId(isExpanded ? null : req.id)}
                            className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>{isExpanded ? 'Ocultar' : 'Ver resultado'}</span>
                          </button>
                          {(req.type === 'laboratorio' || req.interpretacion) && (
                            <button
                              type="button"
                              onClick={() => handlePrintCompleted(req)}
                              className="text-xs font-bold px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 dark:hover:bg-sky-900/60 flex items-center gap-1 cursor-pointer"
                            >
                              <Printer className="w-3 h-3" />
                              <span>Imprimir</span>
                            </button>
                          )}
                          {req.resultAttachments && req.resultAttachments.length > 0 && type === 'imagenologia' && (
                            <button
                              type="button"
                              onClick={() => setViewingDicomUrl(req.resultAttachments![0].url)}
                              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 flex items-center gap-1 underline cursor-pointer"
                            >
                              <ImageIcon className="w-3 h-3" /> Ver DICOM
                            </button>
                          )}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                          {req.parametricData && req.parametricData.length > 0 ? (
                            <div className="overflow-x-auto rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                              <table className="w-full text-left text-[11px]">
                                <thead>
                                  <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
                                    <th className="py-1 px-2">Parámetro</th>
                                    <th className="py-1 px-2 text-right">Resultado</th>
                                    <th className="py-1 px-2">Unidades</th>
                                    <th className="py-1 px-2">Referencia</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                  {req.parametricData.map((item, idx) => (
                                    <tr key={idx} className={item.esFueraDeRango ? 'bg-rose-50/70 dark:bg-rose-950/35' : ''}>
                                      <td className="py-1 px-2 text-slate-800 dark:text-slate-100">{item.parametro}</td>
                                      <td className={`py-1 px-2 text-right font-bold ${item.esFueraDeRango ? 'text-rose-700 dark:text-rose-300' : 'text-slate-900 dark:text-white'}`}>{item.resultado}</td>
                                      <td className="py-1 px-2 text-slate-500 dark:text-slate-400">{item.unidades}</td>
                                      <td className="py-1 px-2 text-slate-500 dark:text-slate-400">{item.referencia}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <p className={`whitespace-pre-wrap font-mono p-2.5 rounded bg-white dark:bg-slate-900 border ${theme.border} ${theme.text}`}>
                              {req.interpretacion
                                ? `${req.interpretacion.hallazgos}\n\nConclusión: ${req.interpretacion.conclusion}`
                                : req.resultsText || 'Sin texto registrado.'}
                            </p>
                          )}
                          {req.resultAttachments && req.resultAttachments.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {req.resultAttachments.map((att, idx) => (
                                <a
                                  key={idx}
                                  href={att.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sky-700 dark:text-sky-300 font-semibold hover:underline"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>{att.name}</span>
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
