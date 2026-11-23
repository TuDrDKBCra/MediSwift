import React, { useState } from 'react';
import {
  X,
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
  Lock,
  Unlock,
  Sparkles,
  Printer,
  Save,
  FileText,
  AlertTriangle,
  Upload,
  CheckCircle2,
  Building,
  Loader2,
} from 'lucide-react';
import type { Patient, Theme } from '../../types';
import type { LabResultItem, AuxiliaryRequest } from '../../types/auxiliary';
import {
  LAB_PROFILE_TEMPLATES,
  type LabProfileTemplate,
} from '../../constants/labTemplates';
import {
  parseCopiedLabText,
  extractLabDataFromFile,
  checkIsOutOfRange,
} from '../../utils/labExtractor';
import { printLaboratorioResult } from '../../utils/printLaboratorioResult';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { storage } from '../../lib/firebase';
import { tenantService } from '../../services/tenantService';
import { tenantDatabaseBridge } from '../../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../../services/tenantStorage';
import { appendAudit } from '../../utils/auditLog';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

interface Props {
  patient: Patient;
  theme: Theme;
  actorName: string;
  existingRequest?: AuxiliaryRequest | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function LaboratorioCaptureModal({
  patient,
  theme: _theme,
  actorName,
  existingRequest,
  onClose,
  onSuccess,
}: Props) {
  // Estado del perfil seleccionado
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    existingRequest?.studies?.[0] ? 'custom' : 'biometria_hematica'
  );
  const [studyTitle, setStudyTitle] = useState(
    existingRequest?.studies?.[0] || 'Biometría Hemática Completa'
  );

  // Parámetros de laboratorio
  const [items, setItems] = useState<LabResultItem[]>(() => {
    if (existingRequest?.parametricData && existingRequest.parametricData.length > 0) {
      return existingRequest.parametricData;
    }
    const def = LAB_PROFILE_TEMPLATES[0];
    return def.items.map((it) => ({
      ...it,
      id: crypto.randomUUID(),
      esAutomatico: false,
      bloqueado: false,
    }));
  });

  // Candado global para parámetros de referencia y confirmación in-app
  const [isReferenceLocked, setIsReferenceLocked] = useState(true);
  const [confirmUnlockRef, setConfirmUnlockRef] = useState(false);

  // Texto para detección automática
  const [autoText, setAutoText] = useState('');
  const [showAutoParser, setShowAutoParser] = useState(false);

  // Estado de extracción de archivos (PDF/Imagen/Texto)
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractionMsg, setExtractionMsg] = useState('');
  const [extractionAlert, setExtractionAlert] = useState<{
    type: 'success' | 'warning' | 'info';
    msg: string;
  } | null>(null);

  // Estudio ajeno al hospital
  const [isExternal, setIsExternal] = useState<boolean>(existingRequest?.isExternal || false);
  const [externalLabName, setExternalLabName] = useState<string>(
    existingRequest?.externalInstitution || 'Laboratorio Clínico Externo'
  );

  // Adjuntos
  const [file, setFile] = useState<File | null>(null);
  const [sampleType, setSampleType] = useState<string>(
    existingRequest?.sampleType || 'Sangre total con EDTA'
  );
  const [notes, setNotes] = useState<string>(existingRequest?.notes || '');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Cambiar de plantilla predeterminada
  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const tmpl = LAB_PROFILE_TEMPLATES.find((t) => t.id === templateId);
    if (tmpl) {
      setStudyTitle(tmpl.nombre);
      setSampleType(tmpl.muestraDefault);
      setItems(
        tmpl.items.map((it) => ({
          ...it,
          id: crypto.randomUUID(),
          esAutomatico: false,
          bloqueado: false,
        }))
      );
    }
  };

  // Manejo de archivo subido con extracción automática de texto / OCR
  const handleFileChange = async (selectedFile: File | null) => {
    setFile(selectedFile);
    if (!selectedFile) return;

    setIsExtracting(true);
    setExtractionMsg('Analizando archivo y extrayendo parámetros...');
    setExtractionAlert(null);

    try {
      const res = await extractLabDataFromFile(selectedFile, (step) => {
        setExtractionMsg(step);
      });

      if (res.count > 0) {
        // Si ya hay parámetros en blanco, reemplazarlos o agregarlos
        setItems((prev) => {
          const validPrev = prev.filter((p) => p.parametro.trim() !== '');
          return [...validPrev, ...res.items];
        });
        setExtractionAlert({
          type: 'success',
          msg: `¡Éxito! Se detectaron y agregaron ${res.count} parámetros automáticamente de "${selectedFile.name}".`,
        });
      } else {
        setExtractionAlert({
          type: 'warning',
          msg: `Archivo "${selectedFile.name}" adjuntado. No se detectaron líneas de texto tabular clínico reconocible automáticamente. Puede capturar los resultados manualmente en la tabla o pegar el texto en "Captura Automática".`,
        });
      }
    } catch (err) {
      console.error('Error al extraer laboratorios del archivo:', err);
      setExtractionAlert({
        type: 'warning',
        msg: `Archivo adjuntado correctamente. Nota: La extracción automática no pudo leer texto digital en este archivo. Puede capturar las cifras manualmente.`,
      });
    } finally {
      setIsExtracting(false);
      setExtractionMsg('');
    }
  };

  // Procesar texto pegado manualmente
  const handleRunAutoParser = () => {
    if (!autoText.trim()) return;
    const parsed = parseCopiedLabText(autoText);
    if (parsed.length > 0) {
      setItems((prev) => [...prev.filter((p) => p.parametro.trim() !== ''), ...parsed]);
      setAutoText('');
      setShowAutoParser(false);
      setExtractionAlert({
        type: 'success',
        msg: `Se agregaron ${parsed.length} parámetros reconocidos desde el texto pegado.`,
      });
    } else {
      setErrorMsg('No se detectaron parámetros o valores legibles en el texto proporcionado.');
    }
  };

  // Plantillas de ejemplo para pruebas o captura rápida
  const handleLoadSampleText = (type: 'quimica' | 'biometria' | 'ego') => {
    if (type === 'quimica') {
      setAutoText(
        `QUIMICA SANGUINEA DE 6 ELEMENTOS\nGLUCOSA EN AYUNO\t94.00\tmg/dL\t70.00 - 99.00\nUREA\t28.5\tmg/dL\t15.0 - 45.0\nNITROGENO UREICO (BUN)\t13.3\tmg/dL\t7.0 - 20.0\nCREATININA SERICA\t0.85\tmg/dL\t0.60 - 1.20\nACIDO URICO\t5.1\tmg/dL\t3.5 - 7.2\nCOLESTEROL TOTAL\t185\tmg/dL\tMenor a 200\nTRIGLICERIDOS\t142\tmg/dL\tMenor a 150`
      );
    } else if (type === 'biometria') {
      setAutoText(
        `BIOMETRIA HEMATICA COMPLETA\nLEUCOCITOS\t6.8\t10^3/uL\t4.5 - 11.0\nERITROCITOS\t4.85\t10^6/uL\t4.3 - 5.9\nHEMOGLOBINA\t14.6\tg/dL\t13.0 - 17.5\nHEMATOCRITO\t43.8\t%\t39.0 - 50.0\nVCM\t90.3\tfL\t80.0 - 100.0\nHCM\t30.1\tpg\t27.0 - 33.0\nCHCM\t33.3\tg/dL\t32.0 - 36.0\nPLAQUETAS\t245\t10^3/uL\t150 - 450\nNEUTROFILOS\t58.0\t%\t45.0 - 70.0\nLINFOCITOS\t32.0\t%\t20.0 - 45.0`
      );
    } else {
      setAutoText(
        `EXAMEN GENERAL DE ORINA (EGO)\nAspecto : Transparente (Transparente)\nColor : Amarillo claro (Amarillo)\nDensidad : 1.020 (1.010 - 1.025)\npH : 6.0 (5.0 - 7.0)\nGlucosa : Negativo (Negativo)\nProteinas : Negativo (Negativo)\nLeucocitos : 1 (0 - 3 por campo)\nEritrocitos : 0 (0 - 2 por campo)\nBacterias : Escasas (Escasas o Nulas)`
      );
    }
  };

  // Agregar renglón extra en blanco
  const handleAddRow = () => {
    const newRow: LabResultItem = {
      id: crypto.randomUUID(),
      parametro: '',
      resultado: '',
      unidades: '',
      referencia: '',
      esAutomatico: false,
      bloqueado: false,
      esFueraDeRango: false,
    };
    setItems((prev) => [...prev, newRow]);
  };

  // Reordenar renglones (subir)
  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const next = [...items];
    const temp = next[index - 1];
    next[index - 1] = next[index];
    next[index] = temp;
    setItems(next);
  };

  // Reordenar renglones (bajar)
  const handleMoveDown = (index: number) => {
    if (index === items.length - 1) return;
    const next = [...items];
    const temp = next[index + 1];
    next[index + 1] = next[index];
    next[index] = temp;
    setItems(next);
  };

  // Eliminar renglón
  const handleRemoveRow = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  // Actualizar campo de un renglón (recalculando automáticamente fuera de rango al editar resultado o referencia)
  const handleUpdateItem = (id: string, field: keyof LabResultItem, val: unknown) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const next: LabResultItem = { ...it, [field]: val };
        if (field === 'resultado' || field === 'referencia') {
          next.esFueraDeRango = checkIsOutOfRange(
            String(next.resultado || ''),
            String(next.referencia || ''),
          );
        }
        return next;
      }),
    );
  };

  // Toggle de candado individual de renglón
  const handleToggleRowLock = (id: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, bloqueado: !it.bloqueado } : it))
    );
  };

  // Desbloquear candado de rangos de referencia con confirmación in-app (sin window.confirm)
  const handleToggleReferenceLock = () => {
    if (isReferenceLocked) {
      setConfirmUnlockRef(true);
    } else {
      setIsReferenceLocked(true);
      setConfirmUnlockRef(false);
    }
  };

  // Guardar en Firestore y Firebase Storage
  const handleSave = async (andPrint = false) => {
    if (!studyTitle.trim()) {
      setErrorMsg('Indique el nombre del estudio de laboratorio');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);

    try {
      const tenant = tenantService.getActiveTenant();
      const instId = normalizeInstitutionId(tenant.id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
      const reqId = existingRequest?.id || crypto.randomUUID();
      let attachments = existingRequest?.resultAttachments || [];

      if (file) {
        const isAllowedType =
          file.type === 'application/pdf' ||
          file.type.startsWith('image/') ||
          /\.(pdf|png|jpe?g|webp|gif)$/i.test(file.name);
        if (!isAllowedType) {
          throw new Error('Formato de archivo no admitido. Adjunta únicamente PDF o imagen (JPG, PNG, WebP).');
        }
        if (file.size >= 8 * 1024 * 1024) {
          throw new Error('El archivo adjunto excede el límite de 8 MB permitido.');
        }

        const safeName = file.name.replace(/[^\w.\-]+/g, '_');
        const storagePath = tenantDatabaseBridge.getStoragePatientPath(
          instId,
          patient.id,
          `laboratorio/${Date.now()}_${safeName}`,
        );
        const contentType =
          file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : 'image/jpeg');
        const fileRef = ref(storage, storagePath);
        await uploadBytes(fileRef, file, { contentType });
        const fileUrl = await getDownloadURL(fileRef);
        attachments = [...attachments, { url: fileUrl, name: file.name }];
      }

      // Generar resumen textual para interoperabilidad
      let textSummary = `INFORME DE LABORATORIO: ${studyTitle}\n`;
      textSummary += `Tipo de Muestra: ${sampleType}\n`;
      if (isExternal) {
        textSummary += `Origen: EXTERNO (${externalLabName})\n`;
      }
      textSummary += `\nResultados:\n`;
      items.forEach((it) => {
        if (it.parametro.trim()) {
          const alertTag = it.esFueraDeRango ? ' [!] ALERTA' : '';
          textSummary += `• ${it.parametro}: ${it.resultado || '—'} ${it.unidades} (Ref: ${it.referencia || 'N/D'})${alertTag}\n`;
        }
      });
      if (notes.trim()) {
        textSummary += `\nInterpretación: ${notes.trim()}\n`;
      }

      const cleanedItems = items.map((it) => ({
        id: it.id,
        parametro: it.parametro || '',
        resultado: it.resultado || '',
        unidades: it.unidades || '',
        referencia: it.referencia || '',
        esFueraDeRango: Boolean(it.esFueraDeRango),
        esAutomatico: Boolean(it.esAutomatico),
        bloqueado: Boolean(it.bloqueado),
      }));

      const payload: Record<string, any> = {
        id: reqId,
        patientId: patient.id,
        patientNombre: patient.nombre || '',
        type: 'laboratorio',
        studies: [studyTitle],
        status: 'completado',
        requestedBy: existingRequest?.requestedBy || actorName,
        requestedAt: existingRequest?.requestedAt || new Date().toISOString(),
        completedBy: actorName,
        completedAt: new Date().toISOString(),
        resultsText: textSummary,
        resultAttachments: attachments || [],
        notes: notes || '',
        parametricData: cleanedItems,
        isExternal: Boolean(isExternal),
        externalInstitution: isExternal ? (externalLabName.trim() || 'Laboratorio Clínico Externo') : '',
        sampleType: sampleType || '',
        validatedBy: actorName,
      };

      // Limpieza exhaustiva de cualquier propiedad undefined para prevenir errores en Firestore setDoc
      const sanitizedPayload = Object.fromEntries(
        Object.entries(payload).filter(([_, v]) => v !== undefined)
      );

      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', instId);
      await setDoc(
        doc(targetDb, colName, reqId),
        {
          tenantId: instId,
          clinicId: instId,
          institutionId: instId,
          ...sanitizedPayload,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      // Registrar huella en bitácora NOM-004 del paciente
      try {
        const patientsCol = tenantDatabaseBridge.getCollectionNamespace('patients', instId);
        const patientRef = doc(targetDb, patientsCol, patient.id);
        const patientSnap = await getDoc(patientRef);
        const currentPatient = patientSnap.exists() ? (patientSnap.data() as Patient) : patient;
        const nextBitacora = appendAudit(currentPatient, {
          action: existingRequest ? 'edicion' : 'nota',
          actorNombre: actorName || 'Personal de Laboratorio',
          detalle: `${existingRequest ? 'Actualización' : 'Captura'} de resultados de laboratorio: ${studyTitle}`,
        });
        await setDoc(
          patientRef,
          { bitacora: nextBitacora, updatedAt: serverTimestamp() },
          { merge: true },
        );
      } catch (auditErr) {
        console.warn('[LaboratorioCaptureModal] No se pudo registrar bitácora en paciente:', auditErr);
      }

      if (andPrint) {
        printLaboratorioResult({
          patient,
          request: sanitizedPayload as AuxiliaryRequest,
          items: cleanedItems,
          studyName: studyTitle,
          notes: notes || '',
          chemicalSigner: actorName,
          physicianName: existingRequest?.requestedBy || 'Médico Tratante',
          sampleType: sampleType || '',
          isExternal: Boolean(isExternal),
          externalLabName: isExternal ? (externalLabName.trim() || 'Laboratorio Clínico Externo') : '',
        });
      }

      onSuccess();
    } catch (err) {
      console.error('Error al guardar resultado de laboratorio:', err);
      setErrorMsg(err instanceof Error ? err.message : 'Error al guardar el resultado');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-xs animate-in fade-in overflow-y-auto font-sans">
      <div
        className="bg-white dark:bg-[#0B1F3A] rounded-2xl shadow-2xl max-w-5xl w-full max-h-[94vh] flex flex-col border border-slate-300 dark:border-slate-700 overflow-hidden text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera del Modal (Azul Marino HIS Classic) */}
        <header className="px-5 py-4 bg-[#0B1F3A] text-white flex items-center justify-between border-b border-slate-700/80 shrink-0">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-sky-500/20 text-sky-300 border border-sky-400/30">
              <FileText className="w-5 h-5 text-sky-400" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-white">
                  Registro de Resultados de Laboratorio
                </h3>
                {isExternal && (
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40">
                    Estudio Externo (Sin Membrete Hospitalario)
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300">
                Paciente: <strong className="text-white">{patient.nombre}</strong> · Folio: {patient.folioNumero || patient.id.slice(0, 8)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Contenido Desplazable con alto contraste */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-100 dark:bg-[#060e18]">
          {errorMsg && (
            <div className="p-3 bg-red-100 dark:bg-red-950/80 border border-red-300 dark:border-red-700 rounded-xl text-xs text-red-900 dark:text-red-200 flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {extractionAlert && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center gap-2 font-medium ${
                extractionAlert.type === 'success'
                  ? 'bg-emerald-100 dark:bg-emerald-950/70 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                  : 'bg-amber-100 dark:bg-amber-950/70 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
              }`}
            >
              {extractionAlert.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <span className="flex-1">{extractionAlert.msg}</span>
              <button
                type="button"
                onClick={() => setExtractionAlert(null)}
                className="text-xs font-bold underline cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          )}

          {isExtracting && (
            <div className="p-3.5 bg-sky-100 dark:bg-sky-950/70 border border-sky-300 dark:border-sky-700 rounded-xl text-xs text-sky-900 dark:text-sky-200 flex items-center gap-2.5 font-medium animate-pulse">
              <Loader2 className="w-4 h-4 text-sky-600 dark:text-sky-400 animate-spin shrink-0" />
              <span>{extractionMsg || 'Extrayendo laboratorios...'}</span>
            </div>
          )}

          {/* Fila 1: Selección de Perfil, Muestra y Modo Externo */}
          <div className="bg-white dark:bg-[#0B1F3A] p-4 rounded-xl border border-slate-300 dark:border-slate-700 shadow-xs space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                  Plantilla / Formato de Estudio:
                </label>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => handleSelectTemplate(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#071527] border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-sky-500"
                >
                  {LAB_PROFILE_TEMPLATES.map((tmpl) => (
                    <option key={tmpl.id} value={tmpl.id}>
                      {tmpl.nombre} ({tmpl.categoria})
                    </option>
                  ))}
                  <option value="custom">Otro / Personalizado</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                  Nombre del Estudio:
                </label>
                <input
                  type="text"
                  value={studyTitle}
                  onChange={(e) => setStudyTitle(e.target.value)}
                  placeholder="Ej. Biometría Hemática Completa"
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#071527] border border-slate-300 dark:border-slate-600 rounded-lg font-bold text-slate-950 dark:text-white focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                  Tipo de Muestra Biológica:
                </label>
                <input
                  type="text"
                  value={sampleType}
                  onChange={(e) => setSampleType(e.target.value)}
                  placeholder="Ej. Sangre total con EDTA, suero u orina"
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#071527] border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            {/* Checkbox de Estudio Ajeno al Hospital */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-slate-800 dark:text-slate-200 select-none">
                <input
                  type="checkbox"
                  checked={isExternal}
                  onChange={(e) => setIsExternal(e.target.checked)}
                  className="w-4 h-4 rounded text-sky-600 focus:ring-sky-500 border-slate-300 dark:border-slate-600"
                />
                <span className="flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  <strong>Estudio externo ajeno al hospital</strong> (se imprime y visualiza sin membrete del hospital)
                </span>
              </label>

              {isExternal && (
                <div className="flex items-center gap-2 w-full md:w-auto">
                  <span className="text-xs text-slate-700 dark:text-slate-300 font-bold">Institución / Laboratorio:</span>
                  <input
                    type="text"
                    value={externalLabName}
                    onChange={(e) => setExternalLabName(e.target.value)}
                    placeholder="Nombre del laboratorio externo"
                    className="px-2.5 py-1 text-xs border border-amber-400 bg-amber-50 dark:bg-amber-950/60 rounded-md text-amber-950 dark:text-amber-200 font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Barra de Herramientas de Captura */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#0B1F3A] p-3 rounded-xl border border-slate-300 dark:border-slate-700 shadow-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAutoParser((prev) => !prev)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-100 hover:bg-indigo-200 text-indigo-900 dark:bg-indigo-950 dark:hover:bg-indigo-900 dark:text-indigo-200 border border-indigo-300 dark:border-indigo-700 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>{showAutoParser ? 'Cerrar Captura Automática' : 'Pegar Reporte / Captura Automática'}</span>
              </button>

              <button
                type="button"
                onClick={handleAddRow}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-100 hover:bg-emerald-200 text-emerald-900 dark:bg-emerald-950 dark:hover:bg-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>+ Agregar Renglón Extra</span>
              </button>
            </div>

            {/* Lock de Parámetros de Referencia */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleReferenceLock}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                  isReferenceLocked
                    ? 'bg-slate-100 dark:bg-[#071527] text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:bg-slate-200 dark:hover:bg-slate-800'
                    : 'bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200 border-amber-400 animate-pulse'
                }`}
                title={
                  isReferenceLocked
                    ? 'Los valores de referencia están bloqueados contra edición accidental. Clic para desbloquear.'
                    : 'Los valores de referencia están desbloqueados. Modifique con precaución.'
                }
              >
                {isReferenceLocked ? (
                  <>
                    <Lock className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                    <span>Rangos de Referencia: Bloqueados</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Rangos Desbloqueados (Editable)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {confirmUnlockRef && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-amber-950 dark:text-amber-200 font-medium">
                ¿Desbloquear la edición de los rangos de referencia normales? Modifícalos solo si el analizador o laboratorio utiliza intervalos distintos.
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmUnlockRef(false)}
                  className="px-3 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsReferenceLocked(false);
                    setConfirmUnlockRef(false);
                  }}
                  className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                >
                  Desbloquear rangos
                </button>
              </div>
            </div>
          )}

          {/* Área Desplegable para Captura Automática Pegando Texto */}
          {showAutoParser && (
            <div className="p-4 bg-indigo-50/90 dark:bg-[#0f1d33] border-2 border-dashed border-indigo-300 dark:border-indigo-700 rounded-xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-indigo-950 dark:text-indigo-200 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  Pegue el texto extraído o copiado de un portal o reporte de laboratorio:
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Probar con:</span>
                  <button
                    type="button"
                    onClick={() => handleLoadSampleText('quimica')}
                    className="px-2 py-0.5 rounded text-[10px] font-bold bg-white dark:bg-[#071527] border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-300 hover:bg-indigo-100"
                  >
                    Química 6
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadSampleText('biometria')}
                    className="px-2 py-0.5 rounded text-[10px] font-bold bg-white dark:bg-[#071527] border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-300 hover:bg-indigo-100"
                  >
                    Biometría
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadSampleText('ego')}
                    className="px-2 py-0.5 rounded text-[10px] font-bold bg-white dark:bg-[#071527] border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-300 hover:bg-indigo-100"
                  >
                    EGO
                  </button>
                </div>
              </div>
              <textarea
                rows={4}
                value={autoText}
                onChange={(e) => setAutoText(e.target.value)}
                placeholder="Pega aquí las filas de resultados de laboratorio (Parámetro, Resultado, Unidades, Referencia)..."
                className="w-full p-2.5 text-xs bg-white dark:bg-[#071527] text-slate-900 dark:text-white border border-indigo-300 dark:border-indigo-600 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAutoParser(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-[#071527] border border-slate-300 dark:border-slate-600 rounded-md"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleRunAutoParser}
                  disabled={!autoText.trim()}
                  className="px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-md shadow-xs"
                >
                  Analizar Texto y Agregar a la Tabla
                </button>
              </div>
            </div>
          )}

          {/* Tabla de Resultados Paramétricos */}
          <div className="bg-white dark:bg-[#0B1F3A] rounded-xl border border-slate-300 dark:border-slate-700 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-[#071527] text-slate-800 dark:text-slate-200 font-bold border-b border-slate-300 dark:border-slate-700 text-[11px] uppercase tracking-wide">
                    <th className="py-2.5 px-3 w-14 text-center">Orden</th>
                    <th className="py-2.5 px-3 min-w-[200px]">Parámetro / Análisis</th>
                    <th className="py-2.5 px-3 min-w-[140px]">Resultado</th>
                    <th className="py-2.5 px-3 w-10 text-center" title="Candado del resultado automático">Lock</th>
                    <th className="py-2.5 px-3 min-w-[90px]">Unidades</th>
                    <th className="py-2.5 px-3 min-w-[130px]">
                      Referencia {isReferenceLocked && <Lock className="w-3 h-3 inline ml-1 text-slate-500" />}
                    </th>
                    <th className="py-2.5 px-3 w-28 text-center">Alerta</th>
                    <th className="py-2.5 px-2 w-10 text-center">Quitar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400 italic">
                        No hay parámetros. Haz clic en "+ Agregar Renglón Extra" para capturar manualmente o adjunte un archivo.
                      </td>
                    </tr>
                  ) : (
                    items.map((item, index) => {
                      const isLockedRow = item.bloqueado && item.esAutomatico;

                      return (
                        <tr
                          key={item.id}
                          className={`hover:bg-slate-50/80 dark:hover:bg-[#132238] transition-colors ${
                            item.esFueraDeRango
                              ? 'bg-red-50/70 dark:bg-red-950/40'
                              : ''
                          }`}
                        >
                          {/* Reacomodar: Subir / Bajar */}
                          <td className="py-2 px-1 text-center">
                            <div className="flex items-center justify-center gap-0.5 text-slate-500 dark:text-slate-400">
                              <button
                                type="button"
                                onClick={() => handleMoveUp(index)}
                                disabled={index === 0}
                                className="p-0.5 hover:text-slate-900 dark:hover:text-white disabled:opacity-20 cursor-pointer"
                                title="Mover arriba"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveDown(index)}
                                disabled={index === items.length - 1}
                                className="p-0.5 hover:text-slate-900 dark:hover:text-white disabled:opacity-20 cursor-pointer"
                                title="Mover abajo"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>

                          {/* Parámetro */}
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={item.parametro}
                              onChange={(e) =>
                                handleUpdateItem(item.id, 'parametro', e.target.value)
                              }
                              placeholder="Nombre del parámetro"
                              className="w-full px-2 py-1 text-xs border border-transparent hover:border-slate-300 dark:hover:border-slate-600 focus:border-sky-500 rounded bg-transparent focus:bg-white dark:focus:bg-[#071527] font-bold text-slate-900 dark:text-white"
                            />
                          </td>

                          {/* Resultado */}
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={item.resultado}
                              onChange={(e) =>
                                handleUpdateItem(item.id, 'resultado', e.target.value)
                              }
                              disabled={isLockedRow}
                              placeholder="Valor"
                              className={`w-full px-2 py-1 text-xs font-bold rounded ${
                                isLockedRow
                                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700 cursor-not-allowed'
                                  : item.esFueraDeRango
                                  ? 'bg-red-100 dark:bg-red-900/60 border border-red-300 dark:border-red-700 text-red-950 dark:text-red-100'
                                  : 'bg-white dark:bg-[#071527] border border-slate-300 dark:border-slate-600 text-slate-950 dark:text-white focus:ring-1 focus:ring-sky-500'
                              }`}
                            />
                          </td>

                          {/* Lock de Fila Automática */}
                          <td className="py-2 px-1 text-center">
                            {item.esAutomatico ? (
                              <button
                                type="button"
                                onClick={() => handleToggleRowLock(item.id)}
                                className={`p-1 rounded cursor-pointer transition ${
                                  item.bloqueado
                                    ? 'text-amber-700 dark:text-amber-400 hover:text-amber-800 bg-amber-100 dark:bg-amber-950'
                                    : 'text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 bg-emerald-100 dark:bg-emerald-950'
                                }`}
                                title={
                                  item.bloqueado
                                    ? 'Cifra detectada automáticamente (bloqueada). Clic para desbloquear y editar.'
                                    : 'Cifra desbloqueada. Clic para volver a bloquear.'
                                }
                              >
                                {item.bloqueado ? (
                                  <Lock className="w-3.5 h-3.5" />
                                ) : (
                                  <Unlock className="w-3.5 h-3.5" />
                                )}
                              </button>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-600 text-[10px]">—</span>
                            )}
                          </td>

                          {/* Unidades */}
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={item.unidades}
                              onChange={(e) =>
                                handleUpdateItem(item.id, 'unidades', e.target.value)
                              }
                              placeholder="mg/dL, %"
                              className="w-full px-2 py-1 text-xs border border-transparent hover:border-slate-300 dark:hover:border-slate-600 focus:border-sky-500 rounded bg-transparent focus:bg-white dark:focus:bg-[#071527] text-slate-700 dark:text-slate-300 font-medium"
                            />
                          </td>

                          {/* Rango de Referencia */}
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={item.referencia}
                              onChange={(e) =>
                                handleUpdateItem(item.id, 'referencia', e.target.value)
                              }
                              disabled={isReferenceLocked}
                              placeholder="Ej. 70 - 99"
                              className={`w-full px-2 py-1 text-xs rounded transition-colors ${
                                isReferenceLocked
                                  ? 'bg-transparent text-slate-600 dark:text-slate-400 border border-transparent font-medium'
                                  : 'bg-amber-100 dark:bg-amber-950 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-700 font-bold'
                              }`}
                            />
                          </td>

                          {/* Alerta Fuera de Rango */}
                          <td className="py-2 px-3 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateItem(
                                  item.id,
                                  'esFueraDeRango',
                                  !item.esFueraDeRango
                                )
                              }
                              className={`px-2 py-0.5 rounded text-[11px] font-bold transition cursor-pointer border ${
                                item.esFueraDeRango
                                  ? 'bg-red-600 text-white border-red-700 shadow-2xs'
                                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600 hover:bg-slate-300'
                              }`}
                            >
                              {item.esFueraDeRango ? (
                                <span className="inline-flex items-center gap-1 justify-center">
                                  <AlertTriangle className="w-3 h-3 inline" />
                                  <span>Fuera Rango</span>
                                </span>
                              ) : (
                                'Normal'
                              )}
                            </button>
                          </td>

                          {/* Eliminar Fila */}
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveRow(item.id)}
                              className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition cursor-pointer"
                              title="Eliminar renglón"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Fila 3: Observaciones e Interpretación y Archivo Adjunto */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#0B1F3A] p-4 rounded-xl border border-slate-300 dark:border-slate-700 shadow-xs space-y-2">
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                Observaciones e Interpretación Clínica del Laboratorio:
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Observaciones técnicas o correlación clínica..."
                className="w-full p-2.5 text-xs bg-slate-50 dark:bg-[#071527] border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 font-medium"
              />
            </div>

            <div className="bg-white dark:bg-[#0B1F3A] p-4 rounded-xl border border-slate-300 dark:border-slate-700 shadow-xs space-y-2">
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                Adjuntar y Extraer de Archivo de Soporte (PDF o Imagen):
              </label>
              <div className="border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl p-3 text-center bg-slate-50 dark:bg-[#071527] hover:bg-slate-100 dark:hover:bg-[#0f284a] transition">
                <input
                  type="file"
                  id="lab-file-upload"
                  className="hidden"
                  accept=".pdf,image/*"
                  onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                />
                <label
                  htmlFor="lab-file-upload"
                  className="cursor-pointer flex flex-col items-center justify-center gap-1.5"
                >
                  <Upload className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                  <span className="text-xs font-bold text-sky-700 dark:text-sky-400">
                    {file ? file.name : 'Seleccionar archivo local (extrae parámetros automáticamente)'}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    Soporta PDFs digitales, escaneos OCR o fotos de resultados
                  </span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Barra Inferior de Acciones */}
        <footer className="px-5 py-3.5 bg-slate-100 dark:bg-[#071527] border-t border-slate-300 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-[#0B1F3A] hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg transition"
          >
            Cerrar
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSave(true)}
              className="px-4 py-2 text-xs font-bold text-slate-800 dark:text-white bg-white dark:bg-[#0B1F3A] hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg shadow-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              <span>Guardar e Imprimir</span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSave(false)}
              className="px-5 py-2 text-xs font-bold text-white bg-[#0B2F64] hover:bg-[#1F4E79] dark:bg-sky-600 dark:hover:bg-sky-500 rounded-lg shadow-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <>Guardando...</>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Guardar Resultado</span>
                </>
              )}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
