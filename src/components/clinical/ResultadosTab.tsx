import React, { useEffect, useState } from 'react';
import type { Patient, Theme } from '../../types';
import type { UserProfile } from '../../types/auth';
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
  Clock,
  Printer,
  Edit2,
  Building,
  AlertCircle,
  Trash2,
} from 'lucide-react';
const DicomViewer = React.lazy(() =>
  import('../dicom/DicomViewer').then((m) => ({ default: m.DicomViewer })),
);
import { uploadFile } from '../../services/uploadService';
import { tenantService } from '../../services/tenantService';
import { tenantDatabaseBridge } from '../../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../../services/tenantStorage';
import { LaboratorioCaptureModal } from './LaboratorioCaptureModal';
import { HistorialEstudiosModal } from './HistorialEstudiosModal';
import { InterpretacionImagenModal } from './InterpretacionImagenModal';
import { printLaboratorioResult } from '../../utils/printLaboratorioResult';
import { printInterpretacionImagenologia } from '../../utils/printInterpretacionImagenologia';
import type { ImagingInterpretation } from '../../types/auxiliary';
import { Activity } from '../../constants/icons';

interface Props {
  patient: Patient;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
}

function formatSafeDate(iso?: string, withTime = false): string {
  if (!iso) return 'Sin fecha';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Sin fecha';
  return withTime
    ? d.toLocaleDateString('es-MX', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('es-MX');
}

export function ResultadosTab({ patient, theme, readOnly = false, profile }: Props) {
  const { requests: auxRequests, updateRequest, createRequest, cancelRequest } = useAuxiliaryRequests(patient.id);
  const [viewingDicomUrl, setViewingDicomUrl] = useState<string | null>(null);
  const [uploadingDicom, setUploadingDicom] = useState(false);
  const [uploadedDicomUrl, setUploadedDicomUrl] = useState<string | null>(null);
  const [dicomNotice, setDicomNotice] = useState<string | null>(null);

  // Modales de Laboratorio, Historial e Interpretación de Imagen
  const [isLabModalOpen, setIsLabModalOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState<AuxiliaryRequest | null>(null);
  const [isHistorialModalOpen, setIsHistorialModalOpen] = useState(false);
  const [isInterpModalOpen, setIsInterpModalOpen] = useState(false);
  const [selectedImagingRequest, setSelectedImagingRequest] = useState<AuxiliaryRequest | null>(null);
  const [selectedStudyName, setSelectedStudyName] = useState<string>('Radiografía de Tórax PA');
  const [requestToCancel, setRequestToCancel] = useState<AuxiliaryRequest | null>(null);
  const [cancelReason, setCancelReason] = useState('Cancelado por médico tratante');

  // Aislamiento estricto cross-paciente al cambiar el expediente seleccionado
  useEffect(() => {
    setUploadedDicomUrl(null);
    setViewingDicomUrl(null);
    setDicomNotice(null);
    setIsLabModalOpen(false);
    setEditingRequest(null);
    setIsHistorialModalOpen(false);
    setIsInterpModalOpen(false);
    setSelectedImagingRequest(null);
    setRequestToCancel(null);
  }, [patient.id]);

  const actorNombre = profile?.nombre?.trim() || patient.medicoAtencion || 'Personal clínico';
  const solicitudesPendientes = auxRequests.filter((r) => r.status === 'pendiente');
  const resultadosCompletados = auxRequests.filter((r) => r.status === 'completado');

  const handleConfirmCancelAuxRequest = async () => {
    if (!requestToCancel || readOnly) return;
    const req = requestToCancel;
    setRequestToCancel(null);
    await cancelRequest(req.id, actorNombre, cancelReason.trim() || 'Eliminado por el médico');
  };

  const handleDicomUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (readOnly) return;
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setDicomNotice(null);

    // Crear URL local instantánea para visualización sin espera de red ni problemas de CORS
    const localUrl = URL.createObjectURL(file);
    setUploadedDicomUrl(localUrl);
    setViewingDicomUrl(localUrl);

    setUploadingDicom(true);
    try {
      const safeName = file.name.replace(/[^\w.\-]+/g, '_');
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const path = tenantDatabaseBridge.getStorageDicomPath(
        instId,
        `${patient.id}/${Date.now()}_${safeName}`,
      );
      const contentType = /\.zip$/i.test(file.name) ? 'application/zip' : 'application/dicom';
      const url = await uploadFile(file, path, contentType);
      setUploadedDicomUrl(url);
      await createRequest({
        patientId: patient.id,
        patientNombre:
          typeof patient.nombreCompleto === 'string' && patient.nombreCompleto.trim()
            ? patient.nombreCompleto
            : patient.nombre,
        type: 'imagenologia',
        studies: [file.name.replace(/\.(dcm|dicom|zip)$/i, '') || 'Estudio DICOM'],
        requestedBy: actorNombre,
        completedBy: actorNombre,
        status: 'completado',
        completedAt: new Date().toISOString(),
        resultsText: 'Archivo DICOM cargado en expediente.',
        resultAttachments: [{ url, name: file.name }],
      });
    } catch (err) {
      console.warn('Subida de respaldo a la nube falló, estudio visible localmente:', err);
      setDicomNotice(
        'El estudio DICOM se abrió localmente, pero no se pudo respaldar en la nube. Verifica permisos o tamaño (máx. 40 MB).',
      );
    } finally {
      setUploadingDicom(false);
    }
  };

  const handlePrintLab = (req: AuxiliaryRequest) => {
    printLaboratorioResult({
      patient,
      request: req,
      items: req.parametricData || [],
      studyName: req.studies?.[0] || 'Laboratorio Clínico',
      notes: req.notes,
      chemicalSigner: req.validatedBy || req.completedBy || '',
      physicianName: req.requestedBy || '',
      sampleType: req.sampleType,
      isExternal: req.isExternal,
      externalLabName: req.externalInstitution,
    });
  };

  const handleOpenInterpretation = (req?: AuxiliaryRequest, study?: string) => {
    if (readOnly) return;
    setSelectedImagingRequest(req || null);
    setSelectedStudyName(study || req?.studies?.[0] || 'Radiografía de Tórax PA');
    setIsInterpModalOpen(true);
  };

  const handleSaveInterpretation = async (interp: ImagingInterpretation, req?: AuxiliaryRequest) => {
    if (readOnly) return;
    const completedAt = interp.fechaInterpretacion || new Date().toISOString();
    if (req?.id) {
      await updateRequest(req.id, {
        interpretacion: interp,
        status: 'completado',
        completedBy: interp.radiologoNombre || actorNombre,
        completedAt,
      });
    } else {
      await createRequest({
        patientId: patient.id,
        patientNombre:
          typeof patient.nombreCompleto === 'string' && patient.nombreCompleto.trim()
            ? patient.nombreCompleto
            : patient.nombre,
        type: 'imagenologia',
        studies: [interp.estudio],
        requestedBy: actorNombre,
        interpretacion: interp,
        status: 'completado',
        completedBy: interp.radiologoNombre || actorNombre,
        completedAt,
      });
    }
  };

  const handlePrintImaging = (req: AuxiliaryRequest) => {
    if (req.interpretacion) {
      printInterpretacionImagenologia({
        patient,
        request: req,
        interpretation: req.interpretacion,
        studyName: req.interpretacion.estudio || req.studies?.[0],
        physicianName: req.requestedBy,
        isExternal: req.isExternal,
        externalLabName: req.externalInstitution,
      });
    } else if (!readOnly) {
      handleOpenInterpretation(req);
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Modal Visor DICOM */}
      {viewingDicomUrl && (
        <React.Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 text-white text-sm">
              Cargando visor PACS…
            </div>
          }
        >
          <DicomViewer
            url={viewingDicomUrl}
            patient={patient}
            onClose={() => setViewingDicomUrl(null)}
          />
        </React.Suspense>
      )}

      {/* Modal de Captura y Edición de Laboratorio */}
      {isLabModalOpen && !readOnly && (
        <LaboratorioCaptureModal
          patient={patient}
          theme={theme}
          actorName={actorNombre}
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

      {/* Modal de Interpretación Radiológica Oficial */}
      <InterpretacionImagenModal
        isOpen={isInterpModalOpen && !readOnly}
        onClose={() => setIsInterpModalOpen(false)}
        patient={patient}
        theme={theme}
        request={selectedImagingRequest}
        studyName={selectedStudyName}
        onSave={handleSaveInterpretation}
      />

      <HisPanel title="Resultados de Estudios" subtitle="Laboratorio Clínico e Imagenología">
        {dicomNotice && (
          <div className="mx-4 mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>{dicomNotice}</span>
          </div>
        )}

        {resultadosCompletados.length > 0 && (
          <div className="p-4 bg-teal-50 dark:bg-teal-900/20 border-b border-teal-100 dark:border-teal-800 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex-1">
              <h4 className="text-sm font-bold text-teal-800 dark:text-teal-400">Portal del Paciente</h4>
              <p className="text-xs text-teal-600 dark:text-teal-500 mb-2">
                El paciente puede consultar sus resultados escaneando este código QR desde su celular, o ingresando a este enlace:
              </p>
              <code className="text-xs font-bold inline-block bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-2 py-1 rounded select-all break-all border border-teal-200 dark:border-teal-700">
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
        <div className="px-4 pt-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {!readOnly && (
              <>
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

                {/* Botón Nueva Interpretación de Imagen */}
                <button
                  type="button"
                  onClick={() => handleOpenInterpretation()}
                  className="bg-sky-600 hover:bg-sky-700 text-white px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 shadow-sm transition cursor-pointer"
                >
                  <Activity className="w-4 h-4 text-sky-200" />
                  <span>+ Interpretación Imagen</span>
                </button>

                {/* Subir Archivo DICOM */}
                <label className="cursor-pointer bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-200 px-3.5 py-2.5 rounded-xl border border-indigo-200 dark:border-indigo-700 transition flex items-center gap-2 text-xs font-bold shadow-xs">
                  <Upload className="w-4 h-4 text-indigo-600 dark:text-indigo-300" />
                  <span>{uploadingDicom ? 'Subiendo…' : 'Subir DICOM'}</span>
                  <input
                    type="file"
                    className="hidden"
                    accept=".dcm,.dicom,.zip,.DCM"
                    onChange={handleDicomUpload}
                    disabled={uploadingDicom}
                  />
                </label>
              </>
            )}

            {/* Placa DICOM de Prueba */}
            <button
              type="button"
              onClick={() => setViewingDicomUrl('/samples/radiografia_ejemplo.dcm')}
              className="text-xs font-bold bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition border border-teal-200 dark:border-teal-800 cursor-pointer shadow-xs"
              title="Abrir estudio radiológico DICOM de prueba (Tórax PA)"
            >
              <ImageIcon className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>Placa DICOM de Prueba</span>
            </button>

            {uploadedDicomUrl && (
              <button
                type="button"
                onClick={() => setViewingDicomUrl(uploadedDicomUrl)}
                className="text-xs font-bold bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200 px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 hover:bg-indigo-200 dark:hover:bg-indigo-800 transition border border-indigo-300 dark:border-indigo-700 cursor-pointer"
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
            className="text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
            title="Consultar atenciones y estudios previos del paciente"
          >
            <Clock className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>Historial de Estudios Previos ({auxRequests.length})</span>
          </button>
        </div>

        {/* Lista de Solicitudes Pendientes y Resultados del Expediente */}
        <div className="p-4 space-y-4">
          {solicitudesPendientes.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Solicitudes Auxiliares Creadas ({solicitudesPendientes.length})
              </div>
              {solicitudesPendientes.map((req) => (
                <div
                  key={req.id}
                  className="p-3.5 border border-amber-200 dark:border-amber-800/70 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10.5px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
                        {req.type === 'laboratorio' ? 'Laboratorio · Pendiente' : 'Imagenología · Pendiente'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 dark:text-white">
                        {req.studies.join(', ')}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Solicitó: {req.requestedBy || 'Médico'} · {formatSafeDate(req.requestedAt, true)}
                      {req.notes ? ` · ${req.notes}` : ''}
                    </p>
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        setCancelReason('Solicitud eliminada por el médico');
                        setRequestToCancel(req);
                      }}
                      className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300 flex items-center gap-1 transition cursor-pointer"
                      title="Eliminar solicitud creada"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Eliminar solicitud</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {resultadosCompletados.length === 0 ? (
            <div className="text-center p-8 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
              <FileText className="w-12 h-12 mx-auto text-slate-400 mb-3" />
              <p className="text-slate-600 dark:text-slate-200 font-semibold">No hay resultados registrados en esta atención.</p>
              <p className="text-xs text-slate-400 mt-1">
                Utiliza el botón &quot;+ Capturar Laboratorio&quot; o &quot;Subir DICOM&quot; para ingresar los resultados de este paciente.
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
                            ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                            : 'bg-cyan-100 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300'
                        }`}
                      >
                        {req.type === 'laboratorio' ? (
                          <FlaskConical className="w-5 h-5" />
                        ) : (
                          <Stethoscope className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-bold text-sm text-mdc-blue dark:text-sky-300">
                            {req.studies.join(', ')}
                          </h4>
                          {req.isExternal && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-1">
                              <Building className="w-3 h-3" />
                              {req.externalInstitution || 'Externo'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {req.type === 'laboratorio' ? 'Laboratorio Clínico' : 'Imagenología'} · Validó:{' '}
                          <strong className="text-slate-700 dark:text-slate-200">{req.completedBy || 'Personal autorizado'}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 px-2.5 py-0.5 rounded-full font-bold">
                        {formatSafeDate(req.completedAt || req.requestedAt)}
                      </span>

                      {/* Botón Imprimir Reporte de Laboratorio */}
                      {req.type === 'laboratorio' && (
                        <button
                          type="button"
                          onClick={() => handlePrintLab(req)}
                          className="px-2.5 py-1 text-xs font-bold bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/50 dark:hover:bg-sky-900/60 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-800 rounded-lg flex items-center gap-1 transition cursor-pointer"
                          title="Imprimir reporte formal de laboratorio"
                        >
                          <Printer className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
                          <span>Imprimir</span>
                        </button>
                      )}

                      {/* Botón Editar Laboratorio */}
                      {req.type === 'laboratorio' && !readOnly && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRequest(req);
                            setIsLabModalOpen(true);
                          }}
                          className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg flex items-center gap-1 transition cursor-pointer"
                          title="Editar parámetros o agregar renglones"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                          <span>Editar</span>
                        </button>
                      )}

                      {/* Botones de Imagenología */}
                      {req.type === 'imagenologia' && (
                        <>
                          {(req.interpretacion || !readOnly) && (
                            <button
                              type="button"
                              onClick={() => handlePrintImaging(req)}
                              className="px-2.5 py-1 text-xs font-bold bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/50 dark:hover:bg-sky-900/60 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-800 rounded-lg flex items-center gap-1 transition cursor-pointer"
                              title="Imprimir reporte oficial de interpretación radiológica"
                            >
                              <Printer className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
                              <span>Imprimir Reporte</span>
                            </button>
                          )}

                          {!readOnly && (
                            <button
                              type="button"
                              onClick={() => handleOpenInterpretation(req)}
                              className="px-2.5 py-1 text-xs font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 rounded-lg flex items-center gap-1 transition cursor-pointer"
                              title="Agregar o editar interpretación médica por estudio"
                            >
                              <Activity className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300" />
                              <span>{req.interpretacion ? 'Editar Interpretación' : '+ Interpretación'}</span>
                            </button>
                          )}
                        </>
                      )}

                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => {
                            setCancelReason('Solicitud eliminada por el médico');
                            setRequestToCancel(req);
                          }}
                          className="px-2.5 py-1 text-xs font-bold bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-lg flex items-center gap-1 transition cursor-pointer"
                          title="Eliminar solicitud creada"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Eliminar</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Detalle de Interpretación Radiológica si es Imagenología */}
                  {req.type === 'imagenologia' && req.interpretacion ? (
                    <div className="p-3.5 rounded-xl border border-blue-100 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 space-y-2 text-xs">
                      {req.interpretacion.tecnica && (
                        <p className="text-slate-600 dark:text-slate-300">
                          <strong className="text-slate-800 dark:text-white uppercase text-[10px]">Técnica:</strong> {req.interpretacion.tecnica}
                        </p>
                      )}
                      <div>
                        <strong className="text-slate-800 dark:text-white uppercase text-[10px] block mb-0.5">Hallazgos Radiológicos:</strong>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                          {req.interpretacion.hallazgos}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800">
                        <strong className="text-blue-800 dark:text-cyan-400 uppercase text-[10px] block mb-0.5">Conclusión / Impresión Diagnóstica:</strong>
                        <p className="text-blue-950 dark:text-blue-200 font-bold">
                          {req.interpretacion.conclusion}
                        </p>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 flex items-center justify-between">
                        <span>Radiólogo: <strong>{req.interpretacion.radiologoNombre}</strong> {req.interpretacion.radiologoCedula ? `(Céd. ${req.interpretacion.radiologoCedula})` : ''}</span>
                        <span>{formatSafeDate(req.interpretacion.fechaInterpretacion || req.completedAt || req.requestedAt, true)}</span>
                      </div>
                    </div>
                  ) : req.type === 'imagenologia' ? (
                    <div className="flex items-center justify-between p-3 rounded-xl border border-dashed border-sky-300 dark:border-sky-800 bg-sky-50/50 dark:bg-sky-950/20 text-xs">
                      <span className="text-sky-800 dark:text-sky-300 font-medium">
                        Estudio registrado sin interpretación radiológica oficial emitida todavía.
                      </span>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => handleOpenInterpretation(req)}
                          className="px-3 py-1.5 rounded-lg bg-[#0B2F64] hover:bg-blue-900 text-white font-bold text-xs flex items-center gap-1 shadow-xs cursor-pointer"
                        >
                          <Activity className="w-3.5 h-3.5 text-cyan-300" />
                          <span>Agregar Interpretación</span>
                        </button>
                      )}
                    </div>
                  ) : null}

                  {/* Tabla Paramétrica si existe */}
                  {req.parametricData && req.parametricData.length > 0 ? (
                    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40">
                      <table className="w-full text-xs text-left">
                        <thead>
                          <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold border-b border-slate-200 dark:border-slate-700 text-[10.5px]">
                            <th className="py-1.5 px-3">Análisis / Parámetro</th>
                            <th className="py-1.5 px-3 text-right">Resultado</th>
                            <th className="py-1.5 px-3">Unidades</th>
                            <th className="py-1.5 px-3">Referencia</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700/80">
                          {req.parametricData.map((item, idx) => (
                            <tr
                              key={idx}
                              className={item.esFueraDeRango ? 'bg-red-50/60 dark:bg-red-950/35' : ''}
                            >
                              <td className="py-1.5 px-3 font-medium text-slate-800 dark:text-slate-100">{item.parametro}</td>
                              <td
                                className={`py-1.5 px-3 text-right font-bold ${
                                  item.esFueraDeRango
                                    ? 'text-red-700 dark:text-red-300'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {item.resultado || '—'}
                              </td>
                              <td className="py-1.5 px-3 text-slate-500 dark:text-slate-400 text-[11px]">{item.unidades}</td>
                              <td className="py-1.5 px-3 text-slate-500 dark:text-slate-400 text-[11px]">{item.referencia}</td>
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
                    <p className="text-xs text-amber-900 dark:text-amber-200 bg-amber-50/70 dark:bg-amber-950/35 p-2.5 rounded-lg border border-amber-200 dark:border-amber-800">
                      <strong>Interpretación clínica:</strong> {req.notes}
                    </p>
                  )}

                  {/* Archivos adjuntos */}
                  {req.resultAttachments && req.resultAttachments.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      {req.resultAttachments.map((att, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <a
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-600 flex items-center gap-1.5 transition text-mdc-blue dark:text-sky-300 font-semibold"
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

      {requestToCancel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setRequestToCancel(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Eliminar solicitud creada
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Se cancelará la solicitud de{' '}
              <strong>{requestToCancel.type === 'laboratorio' ? 'Laboratorio' : 'Imagenología'}</strong>:{' '}
              {requestToCancel.studies.join(', ')}.
            </p>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Motivo
              </label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                autoFocus
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRequestToCancel(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCancelAuxRequest()}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                Confirmar eliminación
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
