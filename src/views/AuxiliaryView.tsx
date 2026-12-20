import React, { useState } from 'react';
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
    curp: req.patientCurp || '',
    edad: req.patientEdad || '',
    sexo: (req.patientSexo === 'F' || req.patientSexo === 'Femenino' ? 'F' : 'M'),
    aseguradora: req.patientAseguradora || '',
    diagnostico: req.diagnosticoPresuntivo || '',
    prioridad: 'Verde',
    estado: 'Ambulatorio',
    fechaIngreso: req.requestedAt || new Date().toISOString(),
  } as unknown as Patient;
}

export const AuxiliaryView: React.FC<Props> = (props) => (
  <AuxiliaryViewContent key={props.type} {...props} />
);

const AuxiliaryViewContent: React.FC<Props> = ({ theme, type, onTypeChange }) => {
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
      const safeName = file.name.replace(/[^\w.-]+/g, '_');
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

  const pendingRequests = requests.filter((r) => r.status === 'pendiente');
  const completedRequests = requests.filter((r) => r.status === 'completado').slice(0, 10);

  return (
    <div className="flex-1 overflow-y-auto p-3 sm:p-5 lg:p-6 space-y-5 relative">
      {viewingDicomUrl && (
        <DicomViewer url={viewingDicomUrl} onClose={() => setViewingDicomUrl(null)} />
      )}

      {type === 'imagenologia' && <BandejaRadiografias theme={theme} />}

      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-[var(--ms-surface)] border border-[var(--ms-border)] shrink-0">
            <Icon className="w-5 h-5 text-[var(--ms-primary)] dark:text-sky-300" aria-hidden />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--ms-text)] truncate">
              {title}
            </h1>
            <p className="text-xs text-[var(--ms-muted)] mt-0.5">
              Gestión de solicitudes y captura de resultados.
            </p>
          </div>
        </div>

        {onTypeChange && (
          <div
            className="inline-flex bg-[var(--ms-surface)] p-1 rounded-full border border-[var(--ms-border)]"
            role="tablist"
            aria-label="Cambiar servicio auxiliar"
          >
            <button
              type="button"
              role="tab"
              aria-selected={type === 'laboratorio'}
              onClick={() => onTypeChange('laboratorio')}
              className={`flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] lg:min-h-[34px] text-xs font-medium rounded-full transition cursor-pointer ${
                type === 'laboratorio'
                  ? 'bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/20 dark:text-sky-200 font-semibold'
                  : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" aria-hidden />
              <span>Laboratorio</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={type === 'imagenologia'}
              onClick={() => onTypeChange('imagenologia')}
              className={`flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] lg:min-h-[34px] text-xs font-medium rounded-full transition cursor-pointer ${
                type === 'imagenologia'
                  ? 'bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/20 dark:text-sky-200 font-semibold'
                  : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" aria-hidden />
              <span>Imagenología</span>
            </button>
          </div>
        )}
      </header>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
            feedback.kind === 'error'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-200'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-200'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.kind === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden />
            ) : (
              <CheckCircle className="w-4 h-4 shrink-0" aria-hidden />
            )}
            <span>{feedback.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="px-2 py-1 min-h-[44px] lg:min-h-[32px] text-xs underline opacity-85 hover:opacity-100 cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      )}

      {loading ? (
        <div className="text-xs text-[var(--ms-muted)]">Cargando solicitudes…</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Columna izquierda: Solicitudes pendientes */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--ms-text)]">
                Solicitudes pendientes
              </h2>
              <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--ms-surface)] border border-[var(--ms-border)] text-[var(--ms-muted)] tabular-nums">
                {pendingRequests.length}
              </span>
            </div>

            {pendingRequests.map((req) => {
              const isSelected = selectedReq?.id === req.id;
              return (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => {
                    setSelectedReq(req);
                    setResultsText('');
                    setFileUrl('');
                    setFileName('');
                    setConfirmCancel(false);
                    setCancelReason('');
                    setFeedback(null);
                  }}
                  className={`w-full text-left p-4 rounded-2xl border bg-[var(--ms-surface)] cursor-pointer transition space-y-2 ${
                    isSelected
                      ? 'border-[var(--ms-primary)] ring-1 ring-[var(--ms-primary)] dark:border-sky-400 dark:ring-sky-400/50'
                      : 'border-[var(--ms-border)] hover:border-[var(--ms-border-strong)]'
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <h3 className="font-semibold text-sm text-[var(--ms-text)] leading-snug">
                      {req.patientNombre}
                    </h3>
                    <span className="text-[11px] bg-amber-500/15 text-amber-800 dark:text-amber-300 px-2.5 py-0.5 rounded-full font-medium shrink-0">
                      Pendiente
                    </span>
                  </div>
                  <div className="text-xs space-y-1 text-[var(--ms-muted)]">
                    <p>
                      Solicitado por:{' '}
                      <span className="text-[var(--ms-text)] font-medium">{req.requestedBy}</span>
                    </p>
                    <p className="flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3 shrink-0" aria-hidden />
                      <span>{formatSafeDateTime(req.requestedAt)}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {req.studies.map((s) => (
                      <span
                        key={s}
                        className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] text-[var(--ms-text)]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}

            {pendingRequests.length === 0 && (
              <p className="text-xs text-[var(--ms-muted)] p-4 border rounded-2xl border-dashed border-[var(--ms-border)] bg-[var(--ms-surface)]">
                No hay solicitudes pendientes.
              </p>
            )}
          </div>

          {/* Columna derecha: Captura de resultados e historial reciente */}
          <div className="lg:col-span-8 space-y-6">
            {selectedReq ? (
              <HisPanel title={`Reportar Resultados: ${selectedReq.patientNombre}`}>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <h4 className="text-xs font-medium uppercase tracking-wider text-[var(--ms-muted)]">
                      Estudios solicitados
                    </h4>
                    <ul className="list-disc list-inside text-sm text-[var(--ms-text)] space-y-0.5">
                      {selectedReq.studies.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                    {selectedReq.notes && (
                      <div className="mt-2 p-3 bg-[var(--ms-surface-alt)] rounded-xl text-xs border border-[var(--ms-border)] space-y-1">
                        <div className="font-medium text-[var(--ms-muted)]">Notas del médico:</div>
                        <p className="text-[var(--ms-text)] leading-relaxed">{selectedReq.notes}</p>
                      </div>
                    )}
                  </div>

                  <hr className="border-[var(--ms-border)]" />

                  <TextArea
                    label="Interpretación / Valores de Resultados"
                    name="resultsText"
                    value={resultsText}
                    onChange={(e) => setResultsText(e.target.value)}
                    placeholder="Escribe la interpretación clínica o los valores obtenidos…"
                    theme={theme}
                    rows={6}
                  />

                  <div className="space-y-2">
                    <label className="block text-xs font-medium uppercase tracking-wider text-[var(--ms-muted)]">
                      Adjuntar Archivo (PDF, Imagen o DICOM/ZIP)
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="cursor-pointer bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] px-4 py-2 min-h-[44px] lg:min-h-[38px] rounded-xl border border-[var(--ms-border)] transition inline-flex items-center gap-2">
                        <Upload className="w-4 h-4 text-[var(--ms-muted)]" aria-hidden />
                        <span className="text-xs font-medium text-[var(--ms-text)]">
                          {uploading ? 'Subiendo…' : 'Seleccionar archivo'}
                        </span>
                        <input
                          type="file"
                          className="hidden"
                          accept={type === 'imagenologia' ? '.pdf,image/*,.dcm,.dicom,.zip' : '.pdf,image/*'}
                          onChange={handleUpload}
                          disabled={uploading || saving}
                        />
                      </label>
                      {fileUrl && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs text-emerald-700 dark:text-emerald-300 font-medium inline-flex items-center gap-1">
                            <CheckCircle className="w-4 h-4" aria-hidden />
                            <span>{fileName || 'Archivo adjuntado'}</span>
                          </span>
                          {type === 'imagenologia' && (
                            <button
                              type="button"
                              onClick={() => setViewingDicomUrl(fileUrl)}
                              className="min-h-[44px] lg:min-h-[34px] text-xs font-medium bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/20 dark:text-sky-200 px-3 py-1 rounded-full inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <ImageIcon className="w-3.5 h-3.5" aria-hidden />
                              <span>Ver DICOM</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {confirmCancel && (
                    <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2.5">
                      <p className="text-xs font-medium text-rose-700 dark:text-rose-200">
                        ¿Confirmas anular esta solicitud de {selectedReq.patientNombre}?
                      </p>
                      <input
                        type="text"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="Motivo de anulación (opcional)…"
                        className="w-full px-3 py-2 min-h-[44px] lg:min-h-[36px] text-xs rounded-xl border border-rose-500/35 bg-[var(--ms-surface)] text-[var(--ms-text)]"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmCancel(false);
                            setCancelReason('');
                          }}
                          disabled={saving}
                          className="px-3 py-1.5 min-h-[44px] lg:min-h-[34px] rounded-xl text-xs font-medium bg-[var(--ms-surface)] text-[var(--ms-text)] border border-[var(--ms-border)] cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={handleCancelRequest}
                          disabled={saving}
                          className="px-3.5 py-1.5 min-h-[44px] lg:min-h-[34px] rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                        >
                          {saving ? 'Anulando…' : 'Confirmar Anulación'}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-[var(--ms-border)] flex flex-wrap items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => setConfirmCancel((prev) => !prev)}
                      disabled={uploading || saving}
                      className="px-3.5 py-2 min-h-[44px] lg:min-h-[38px] rounded-xl text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-500/10 hover:bg-rose-500/15 border border-rose-500/30 flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" aria-hidden />
                      <span>Anular solicitud</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleComplete}
                      disabled={uploading || saving || (!resultsText.trim() && !fileUrl)}
                      className="his-btn-primary !min-h-[44px] lg:!min-h-[38px] !text-xs !rounded-xl flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle className="w-4 h-4" aria-hidden />
                      <span>{saving ? 'Guardando…' : 'Marcar como Completado'}</span>
                    </button>
                  </div>
                </div>
              </HisPanel>
            ) : (
              <div className="p-10 text-center border border-dashed border-[var(--ms-border)] rounded-2xl bg-[var(--ms-surface)] space-y-2">
                <FileText className="w-10 h-10 mx-auto text-[var(--ms-muted)] opacity-50" aria-hidden />
                <h3 className="text-base font-semibold text-[var(--ms-text)]">
                  Seleccione una solicitud
                </h3>
                <p className="text-xs text-[var(--ms-muted)]">
                  Elija una solicitud de la lista izquierda para capturar sus resultados.
                </p>
              </div>
            )}

            <section className="space-y-3" aria-label="Historial reciente">
              <h2 className="text-sm font-semibold text-[var(--ms-text)]">
                Historial Reciente (Completados)
              </h2>
              <div className="space-y-2.5">
                {completedRequests.map((req) => {
                  const isExpanded = expandedHistoryId === req.id;
                  return (
                    <article
                      key={req.id}
                      className="p-3.5 rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="min-w-0">
                          <h4 className="font-semibold text-sm text-[var(--ms-text)]">
                            {req.patientNombre}
                          </h4>
                          <p className="text-xs text-[var(--ms-muted)] tabular-nums mt-0.5">
                            {req.studies.join(', ')} · Completado el{' '}
                            {formatSafeDateTime(req.completedAt || req.requestedAt)} por{' '}
                            {req.completedBy || 'Personal'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 rounded-full font-medium inline-flex items-center gap-1">
                            <CheckCircle className="w-3 h-3" aria-hidden />
                            <span>Completado</span>
                          </span>

                          <button
                            type="button"
                            onClick={() => setExpandedHistoryId(isExpanded ? null : req.id)}
                            className="text-xs font-medium px-2.5 py-1.5 min-h-[44px] lg:min-h-[34px] rounded-xl bg-[var(--ms-bg-canvas)] border border-[var(--ms-border)] text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-[var(--ms-muted)]" aria-hidden />
                            <span>{isExpanded ? 'Ocultar' : 'Ver resultado'}</span>
                          </button>

                          {(req.type === 'laboratorio' || req.interpretacion) && (
                            <button
                              type="button"
                              onClick={() => handlePrintCompleted(req)}
                              className="text-xs font-medium px-2.5 py-1.5 min-h-[44px] lg:min-h-[34px] rounded-xl bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/15 dark:text-sky-200 border border-[var(--ms-border)] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" aria-hidden />
                              <span>Imprimir</span>
                            </button>
                          )}

                          {req.resultAttachments &&
                            req.resultAttachments.length > 0 &&
                            type === 'imagenologia' && (
                              <button
                                type="button"
                                onClick={() => setViewingDicomUrl(req.resultAttachments![0].url)}
                                className="text-xs font-medium px-2.5 py-1.5 min-h-[44px] lg:min-h-[34px] rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <ImageIcon className="w-3.5 h-3.5 text-[var(--ms-muted)]" aria-hidden />
                                <span>Ver DICOM</span>
                              </button>
                            )}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="pt-2.5 border-t border-[var(--ms-border)] space-y-2.5 text-xs">
                          {req.parametricData && req.parametricData.length > 0 ? (
                            <div className="overflow-x-auto rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)]">
                              <table className="w-full text-left text-xs">
                                <thead>
                                  <tr className="bg-[var(--ms-surface-alt)] text-[12px] font-medium text-[var(--ms-muted)] border-b border-[var(--ms-border)]">
                                    <th className="py-2 px-3 font-medium">Parámetro</th>
                                    <th className="py-2 px-3 font-medium text-right">Resultado</th>
                                    <th className="py-2 px-3 font-medium">Unidades</th>
                                    <th className="py-2 px-3 font-medium">Referencia</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--ms-border)]">
                                  {req.parametricData.map((item, idx) => (
                                    <tr
                                      key={idx}
                                      className={item.esFueraDeRango ? 'bg-rose-500/10' : ''}
                                    >
                                      <td className="py-2 px-3 text-[var(--ms-text)]">
                                        {item.parametro}
                                      </td>
                                      <td
                                        className={`py-2 px-3 text-right tabular-nums font-medium ${
                                          item.esFueraDeRango
                                            ? 'text-rose-700 dark:text-rose-300'
                                            : 'text-[var(--ms-text)]'
                                        }`}
                                      >
                                        {item.resultado}
                                      </td>
                                      <td className="py-2 px-3 text-[var(--ms-muted)]">
                                        {item.unidades}
                                      </td>
                                      <td className="py-2 px-3 text-[var(--ms-muted)]">
                                        {item.referencia}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <p className="whitespace-pre-wrap font-mono p-3 rounded-xl bg-[var(--ms-bg-canvas)] border border-[var(--ms-border)] text-[var(--ms-text)]">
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
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] lg:min-h-[34px] rounded-xl bg-[var(--ms-bg-canvas)] border border-[var(--ms-border)] text-[var(--ms-text)] font-medium hover:bg-[var(--ms-surface-alt)]"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 text-[var(--ms-muted)]" aria-hidden />
                                  <span>{att.name}</span>
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
