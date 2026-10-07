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
} from 'lucide-react';
import type { Patient, Theme } from '../../types';
import type { LabResultItem, AuxiliaryRequest } from '../../types/auxiliary';
import {
  LAB_PROFILE_TEMPLATES,
  parseCopiedLabText,
  type LabProfileTemplate,
} from '../../constants/labTemplates';
import { printLaboratorioResult } from '../../utils/printLaboratorioResult';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, storage } from '../../lib/firebase';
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
  theme,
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

  // Candado global para parámetros de referencia
  const [isReferenceLocked, setIsReferenceLocked] = useState(true);

  // Texto para detección automática
  const [autoText, setAutoText] = useState('');
  const [showAutoParser, setShowAutoParser] = useState(false);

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

  // Procesar texto automático
  const handleRunAutoParser = () => {
    if (!autoText.trim()) return;
    const parsed = parseCopiedLabText(autoText);
    if (parsed.length > 0) {
      setItems((prev) => [...prev.filter((p) => p.parametro.trim() !== ''), ...parsed]);
      setAutoText('');
      setShowAutoParser(false);
    }
  };

  // Agregar renglón extra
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

  // Actualizar campo de un renglón
  const handleUpdateItem = (id: string, field: keyof LabResultItem, val: unknown) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, [field]: val } : it))
    );
  };

  // Toggle de candado individual de renglón
  const handleToggleRowLock = (id: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, bloqueado: !it.bloqueado } : it))
    );
  };

  // Desbloquear candado de rangos de referencia con confirmación
  const handleToggleReferenceLock = () => {
    if (isReferenceLocked) {
      const confirmUnlock = window.confirm(
        '¿Desea desbloquear la edición de los valores de referencia normales?\n\nModifique los rangos únicamente si las unidades o el analizador de su laboratorio utilizan intervalos distintos.'
      );
      if (confirmUnlock) {
        setIsReferenceLocked(false);
      }
    } else {
      setIsReferenceLocked(true);
    }
  };

  // Guardar en Firestore
  const handleSave = async (andPrint = false) => {
    if (!studyTitle.trim()) {
      setErrorMsg('Indique el nombre del estudio de laboratorio');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);

    try {
      const reqId = existingRequest?.id || crypto.randomUUID();
      let attachments = existingRequest?.resultAttachments || [];

      if (file) {
        const fileRef = ref(
          storage,
          `patients/${patient.id}/laboratorio/${Date.now()}_${file.name.replace(/[^\w.\-]+/g, '_')}`
        );
        await uploadBytes(fileRef, file);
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

      const payload: Partial<AuxiliaryRequest> = {
        id: reqId,
        patientId: patient.id,
        patientNombre: patient.nombre,
        type: 'laboratorio',
        studies: [studyTitle],
        status: 'completado',
        requestedBy: existingRequest?.requestedBy || actorName,
        requestedAt: existingRequest?.requestedAt || new Date().toISOString(),
        completedBy: actorName,
        completedAt: new Date().toISOString(),
        resultsText: textSummary,
        resultAttachments: attachments,
        notes,
        parametricData: items,
        isExternal,
        externalInstitution: isExternal ? externalLabName : undefined,
        sampleType,
        validatedBy: actorName,
      };

      await setDoc(doc(db, 'auxiliary_requests', reqId), {
        ...payload,
        updatedAt: serverTimestamp(),
      });

      if (andPrint) {
        printLaboratorioResult({
          patient,
          request: payload as AuxiliaryRequest,
          items,
          studyName: studyTitle,
          notes,
          chemicalSigner: actorName,
          physicianName: existingRequest?.requestedBy || 'Médico Tratante',
          sampleType,
          isExternal,
          externalLabName,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-sm animate-in fade-in overflow-y-auto font-sans">
      <div
        className={`bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[94vh] flex flex-col border border-slate-200 overflow-hidden text-slate-900`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera del Modal */}
        <header className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-teal-500/20 text-teal-300 border border-teal-500/30">
              <FileText className="w-5 h-5 text-teal-400" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-white">
                  Registro de Resultados de Laboratorio
                </h3>
                {isExternal && (
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    Estudio Ajeno al Hospital
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Paciente: <strong className="text-slate-200">{patient.nombre}</strong> · Folio: {patient.folioNumero || patient.id.slice(0, 8)}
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

        {/* Contenido Desplazable */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-slate-50/60">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Fila 1: Selección de Perfil, Muestra y Modo Externo */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Plantilla / Formato de Estudio:
                </label>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => handleSelectTemplate(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-500 font-medium"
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre del Estudio:
                </label>
                <input
                  type="text"
                  value={studyTitle}
                  onChange={(e) => setStudyTitle(e.target.value)}
                  placeholder="Ej. Biometría Hemática, Perfil Tiroideo..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-500 font-bold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tipo de Muestra Biológica:
                </label>
                <input
                  type="text"
                  value={sampleType}
                  onChange={(e) => setSampleType(e.target.value)}
                  placeholder="Ej. Sangre venosa con EDTA, Orina, Suero..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            {/* Checkbox de Estudio Ajeno al Hospital */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-slate-800 select-none">
                <input
                  type="checkbox"
                  checked={isExternal}
                  onChange={(e) => setIsExternal(e.target.checked)}
                  className="w-4 h-4 rounded text-sky-600 focus:ring-sky-500 border-slate-300"
                />
                <span className="flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-slate-500" />
                  <strong>Estudio externo ajeno al hospital</strong> (se imprime y visualiza sin membrete de Médica de la Ciudad)
                </span>
              </label>

              {isExternal && (
                <div className="flex items-center gap-2 w-full md:w-auto">
                  <span className="text-xs text-slate-600 font-semibold">Institución / Laboratorio:</span>
                  <input
                    type="text"
                    value={externalLabName}
                    onChange={(e) => setExternalLabName(e.target.value)}
                    placeholder="Ej. Laboratorios Chopo, Salud Digna, etc."
                    className="px-2.5 py-1 text-xs border border-amber-300 bg-amber-50/60 rounded-md text-amber-900 font-semibold focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Barra de Herramientas de Captura */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAutoParser((prev) => !prev)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>{showAutoParser ? 'Cerrar Captura Automática' : 'Pegar Reporte / Captura Automática'}</span>
              </button>

              <button
                type="button"
                onClick={handleAddRow}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-600" />
                <span>+ Agregar Renglón Extra</span>
              </button>
            </div>

            {/* Lock de Parámetros de Referencia */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleReferenceLock}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer border ${
                  isReferenceLocked
                    ? 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                    : 'bg-amber-100 text-amber-900 border-amber-300 animate-pulse'
                }`}
                title={
                  isReferenceLocked
                    ? 'Los valores de referencia están bloqueados contra edición accidental. Clic para desbloquear.'
                    : 'Los valores de referencia están desbloqueados. Modifique con precaución.'
                }
              >
                {isReferenceLocked ? (
                  <>
                    <Lock className="w-3.5 h-3.5 text-slate-600" />
                    <span>Rangos de Referencia: Bloqueados</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5 text-amber-700" />
                    <span>Rangos Desbloqueados (Editable)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Panel Desplegable: Captura Automática por Texto */}
          {showAutoParser && (
            <div className="p-4 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-3 animate-in fade-in">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  Pegar Texto Copiado de Analizador o PDF de Laboratorio:
                </span>
                <span className="text-[11px] text-indigo-600">
                  Las cifras se bloquearán automáticamente pero podrás desbloquearlas si hay error
                </span>
              </div>
              <textarea
                rows={4}
                value={autoText}
                onChange={(e) => setAutoText(e.target.value)}
                placeholder="Ejemplo:&#10;Glucosa 115 mg/dL (70-100)&#10;Urea 38 mg/dL (15-45)&#10;Creatinina 1.1 mg/dL (0.6-1.2)"
                className="w-full p-2.5 text-xs bg-white border border-indigo-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAutoParser(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-md"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleRunAutoParser}
                  disabled={!autoText.trim()}
                  className="px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-md shadow-sm"
                >
                  Procesar y Agregar Resultados
                </button>
              </div>
            </div>
          )}

          {/* Tabla de Resultados Paramétricos */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100/90 text-slate-700 font-bold border-b border-slate-200 text-[11px] uppercase tracking-wide">
                    <th className="py-2.5 px-3 w-14 text-center">Orden</th>
                    <th className="py-2.5 px-3 min-w-[200px]">Parámetro / Análisis</th>
                    <th className="py-2.5 px-3 min-w-[140px]">Resultado</th>
                    <th className="py-2.5 px-3 w-10 text-center" title="Candado del resultado automático">Lock</th>
                    <th className="py-2.5 px-3 min-w-[90px]">Unidades</th>
                    <th className="py-2.5 px-3 min-w-[130px]">
                      Referencia {isReferenceLocked && '🔒'}
                    </th>
                    <th className="py-2.5 px-3 w-28 text-center">Alerta</th>
                    <th className="py-2.5 px-2 w-10 text-center">Quitar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400 italic">
                        No hay parámetros. Haz clic en "+ Agregar Renglón Extra" para capturar manualmente.
                      </td>
                    </tr>
                  ) : (
                    items.map((item, index) => {
                      const isLockedRow = item.bloqueado && item.esAutomatico;

                      return (
                        <tr
                          key={item.id}
                          className={`hover:bg-slate-50/80 transition-colors ${
                            item.esFueraDeRango ? 'bg-red-50/30' : ''
                          }`}
                        >
                          {/* Reacomodar: Subir / Bajar */}
                          <td className="py-2 px-1 text-center">
                            <div className="flex items-center justify-center gap-0.5 text-slate-400">
                              <button
                                type="button"
                                onClick={() => handleMoveUp(index)}
                                disabled={index === 0}
                                className="p-0.5 hover:text-slate-800 disabled:opacity-20 cursor-pointer"
                                title="Mover arriba"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveDown(index)}
                                disabled={index === items.length - 1}
                                className="p-0.5 hover:text-slate-800 disabled:opacity-20 cursor-pointer"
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
                              placeholder="Nombre del parámetro..."
                              className="w-full px-2 py-1 text-xs border border-transparent hover:border-slate-300 focus:border-sky-500 rounded bg-transparent focus:bg-white font-medium text-slate-900"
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
                              placeholder="Cifra o resultado..."
                              className={`w-full px-2 py-1 text-xs font-bold rounded ${
                                isLockedRow
                                  ? 'bg-slate-100 text-slate-600 border border-slate-200 cursor-not-allowed'
                                  : item.esFueraDeRango
                                  ? 'bg-red-50 border border-red-300 text-red-900'
                                  : 'bg-white border border-slate-300 text-slate-900 focus:ring-1 focus:ring-sky-500'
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
                                    ? 'text-amber-600 hover:text-amber-800 bg-amber-50'
                                    : 'text-emerald-600 hover:text-emerald-800 bg-emerald-50'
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
                              <span className="text-slate-300 text-[10px]">—</span>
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
                              placeholder="mg/dL..."
                              className="w-full px-2 py-1 text-xs border border-transparent hover:border-slate-300 focus:border-sky-500 rounded bg-transparent focus:bg-white text-slate-600"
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
                              placeholder="Normal..."
                              className={`w-full px-2 py-1 text-xs rounded transition-colors ${
                                isReferenceLocked
                                  ? 'bg-transparent text-slate-500 border border-transparent'
                                  : 'bg-amber-50/70 text-amber-900 border border-amber-300 font-medium'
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
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold transition cursor-pointer border ${
                                item.esFueraDeRango
                                  ? 'bg-red-100 text-red-800 border-red-300 font-bold'
                                  : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                              }`}
                            >
                              {item.esFueraDeRango ? '⚠️ Fuera Rango' : 'Normal'}
                            </button>
                          </td>

                          {/* Eliminar Fila */}
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveRow(item.id)}
                              className="p-1 text-slate-300 hover:text-red-600 transition cursor-pointer"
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
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Observaciones e Interpretación Clínica del Laboratorio:
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Observaciones de la muestra, hallazgos morfológicos, validación de diluciones..."
                className="w-full p-2.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Adjuntar Archivo de Soporte (PDF, Imagen, Escaneo):
              </label>
              <div className="border-2 border-dashed border-slate-200 rounded-xl p-3 text-center bg-slate-50/50 hover:bg-slate-50 transition">
                <input
                  type="file"
                  id="lab-file-upload"
                  className="hidden"
                  accept=".pdf,image/*"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
                <label
                  htmlFor="lab-file-upload"
                  className="cursor-pointer flex flex-col items-center justify-center gap-1.5"
                >
                  <Upload className="w-5 h-5 text-slate-400" />
                  <span className="text-xs font-semibold text-sky-700">
                    {file ? file.name : 'Seleccionar archivo local'}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Soporta PDF o imágenes de resultados externos
                  </span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Barra Inferior de Acciones */}
        <footer className="px-5 py-3.5 bg-slate-100 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition"
          >
            Cancelar
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSave(true)}
              className="px-4 py-2 text-xs font-bold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg shadow-sm transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>Guardar e Imprimir</span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSave(false)}
              className="px-5 py-2 text-xs font-bold text-white bg-[#0B2F64] hover:bg-[#1F4E79] rounded-lg shadow-sm transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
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
