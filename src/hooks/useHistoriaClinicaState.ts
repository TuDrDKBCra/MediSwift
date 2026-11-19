/**
 * Hook Unificado de Estado para Historia Clínica y Documentos Clínicos
 * Conectado al motor runtimeEngine (format-core), useAutoSaveDraft y clinicalDocumentsService (NOM-004 / NOM-024).
 * 
 * Garantías:
 * 1. Manejo unificado de estado mediante applyChange de runtimeEngine.
 * 2. Cero pérdida de datos: preserva orphanedValues intacto en memoria, borradores y transacciones.
 * 3. Ventana única NOM-004 de 30 minutos post-firma: bloquea edición directa tras vencer la ventana.
 * 4. Doble escritura transaccional al guardar (patient.historiaClinicaNom004 + patient.acheSwift.data).
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Patient } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import type { UserProfile } from '../types/auth';
import type {
  ClinicalActor,
  SaveDocumentOptions,
} from '../services/clinicalDocumentsService';
import {
  saveClinicalDocument,
  signAndLockDocument,
  addIntercalatedNote,
  addBlockEditOverlay,
  NOM004_GRACE_PERIOD_MS,
} from '../services/clinicalDocumentsService';
import { useAutoSaveDraft } from './useAutoSaveDraft';
import { normalizeInstitutionId } from '../services/tenantStorage';
import type {
  ClinicalDocumentRecord,
  FieldProvenanceSource,
  FormatResolvedSchema,
  MasterSchema,
} from '../engine/format-core/types';
import {
  applyChange,
  isMaleGender,
  expandClinicalMacros,
  calculateImc,
} from '../engine/format-core/runtimeEngine';
import { HISTORIA_CLINICA_MASTER_SCHEMA } from '../engine/format-core/masterSchemas';
import type { AcheSwiftHistoriaClinicaData } from '../components/clinical/historia-clinica/types';
import { clinicalNameParts } from '../utils/pdfFormHelpers';
import { mergePatientSignos } from '../utils/hydrateAcheSwiftSheet';
import { parseNotaFromPatient } from '../types/nom004';

export interface UseHistoriaClinicaStateOptions {
  patient: Patient;
  nota?: NotaMedicaNom004;
  institutionId?: string;
  docId?: string;
  schema?: FormatResolvedSchema | MasterSchema;
  profile?: UserProfile | null;
  actor?: ClinicalActor;
  onChangeNota?: (updater: (prev: NotaMedicaNom004) => NotaMedicaNom004) => void;
  onChange?: (key: keyof NotaMedicaNom004, value: string) => void;
  onSiniestroChange?: (field: string, value: string) => void;
  onSavePatient?: (partial: Partial<Patient>) => void;
  readOnly?: boolean;
}

export function useHistoriaClinicaState(
  patientOrOptions: Patient | UseHistoriaClinicaStateOptions,
  legacyNota?: NotaMedicaNom004,
  legacyOnChangeNota?: (updater: (prev: NotaMedicaNom004) => NotaMedicaNom004) => void,
  legacyOnChange?: (key: keyof NotaMedicaNom004, value: string) => void,
  legacyOnSiniestroChange?: (field: string, value: string) => void,
  legacyOnSavePatient?: (partial: Partial<Patient>) => void,
  legacyProfile?: UserProfile | null,
) {
  // Normalizar opciones para soportar tanto firma de objeto como firma posicional heredada
  const options: UseHistoriaClinicaStateOptions = useMemo(() => {
    if ('id' in patientOrOptions) {
      return {
        patient: patientOrOptions as Patient,
        nota: legacyNota,
        onChangeNota: legacyOnChangeNota,
        onChange: legacyOnChange,
        onSiniestroChange: legacyOnSiniestroChange,
        onSavePatient: legacyOnSavePatient,
        profile: legacyProfile,
      };
    }
    return patientOrOptions;
  }, [
    patientOrOptions,
    legacyNota,
    legacyOnChangeNota,
    legacyOnChange,
    legacyOnSiniestroChange,
    legacyOnSavePatient,
    legacyProfile,
  ]);

  const {
    patient,
    nota,
    institutionId = 'mediswift-flagship',
    docId = 'historia_clinica',
    schema = HISTORIA_CLINICA_MASTER_SCHEMA,
    profile,
    actor: customActor,
    onChangeNota,
    onChange,
    onSiniestroChange,
    onSavePatient,
    readOnly = false,
  } = options;

  const effectiveInstId = useMemo(
    () => normalizeInstitutionId(institutionId),
    [institutionId],
  );

  const effectiveActor: ClinicalActor = useMemo(() => {
    if (customActor) return customActor;
    return {
      uid: profile?.uid || 'actor_system',
      name: profile?.nombre || profile?.email || 'Personal Médico',
      role: profile?.role || 'medico',
      cedula: profile?.cedulaProfesional || '',
    };
  }, [customActor, profile]);

  // Inicializar estado del documento clínico unificado con resguardo de orphanedValues
  const [docRecord, setDocRecord] = useState<ClinicalDocumentRecord>(() => {
    const existingAche = patient.acheSwift?.data || {};
    const existingNota = nota || parseNotaFromPatient(patient.historiaClinicaNom004, patient.notaMedica);
    const names = clinicalNameParts(patient);
    const mergedSv = mergePatientSignos(patient, existingNota, 'ms');
    const computedImc = calculateImc(mergedSv.peso, mergedSv.talla);

    // Extraer orphanedValues preexistentes si los hubiere
    const initialOrphaned: Record<string, unknown> = {
      ...((patient.acheSwift as any)?.orphanedValues || {}),
    };

    // Construir mapa de valores iniciales sobre los 184 campos oficiales
    const values: Record<string, unknown> = {
      ...existingAche,
      apellido_paterno: existingAche.apellido_paterno || names.apellidoPaterno || '',
      apellido_materno: existingAche.apellido_materno || names.apellidoMaterno || '',
      nombres: existingAche.nombres || names.nombres || patient.nombre || '',
      expediente: existingAche.expediente || patient.folio || patient.expediente || '',
      curp: existingAche.curp || patient.curp || '',
      genero: existingAche.genero || patient.sexo || patient.genero || 'Masculino',
      edad: existingAche.edad || String(patient.edad || ''),
      tel: existingAche.tel || patient.telefono || '',
      pa: existingAche.pa || mergedSv.ta || '',
      fc: existingAche.fc || mergedSv.fc || '',
      fr: existingAche.fr || mergedSv.fr || '',
      temp: existingAche.temp || mergedSv.temp || '',
      so2: existingAche.so2 || mergedSv.satO2 || '',
      peso: existingAche.peso || mergedSv.peso || '',
      talla: existingAche.talla || mergedSv.talla || '',
      imc: existingAche.imc || (computedImc !== undefined ? String(computedImc) : '') || '',
      motivo: existingAche.motivo || existingNota.motivoConsulta || '',
      padecimiento: existingAche.padecimiento || existingNota.padecimientoActual || '',
      dx: existingAche.dx || existingNota.diagnostico || '',
      plan: existingAche.plan || existingNota.tratamientoPlan || '',
      pronostico: existingAche.pronostico || existingNota.pronostico || 'Bueno para la vida y la función',
    };

    // Respaldar cualquier clave en existingAche no reconocida en el schema
    const schemaFieldIds = new Set(schema.fields.map((f) => f.id));
    for (const [k, v] of Object.entries(existingAche)) {
      if (!schemaFieldIds.has(k) && !(k in values)) {
        initialOrphaned[k] = v;
      }
    }

    const now = new Date().toISOString();
    const resolvedFormatId = 'masterId' in schema ? schema.masterId : schema.id;
    const resolvedSchemaVersion = 'masterVersion' in schema ? schema.masterVersion : schema.version;
    const resolvedHash = 'hash' in schema ? schema.hash : 'sha256-master';

    return {
      id: docId,
      patientId: patient.id,
      institutionId: effectiveInstId,
      formatId: resolvedFormatId,
      schemaVersion: resolvedSchemaVersion,
      resolvedSchemaHash: resolvedHash,
      values,
      orphanedValues: initialOrphaned,
      provenance: {},
      createdAt: now,
      updatedAt: now,
      createdByUid: effectiveActor.uid,
      createdByName: effectiveActor.name,
      status: 'draft',
    };
  });

  // Ventana de gracia de 30 minutos según NOM-004
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);

  const signedTimestamp = docRecord.signedAt ? new Date(docRecord.signedAt).getTime() : null;
  const gracePeriodRemainingMs = useMemo(() => {
    if (!signedTimestamp) return NOM004_GRACE_PERIOD_MS;
    const elapsed = nowMs - signedTimestamp;
    return Math.max(0, NOM004_GRACE_PERIOD_MS - elapsed);
  }, [signedTimestamp, nowMs]);

  const isGraceExpired = Boolean(
    docRecord.status === 'final' && signedTimestamp && nowMs - signedTimestamp > NOM004_GRACE_PERIOD_MS,
  );

  const isLocked = Boolean(
    readOnly || docRecord.locked || (docRecord.status === 'final' && isGraceExpired),
  );

  const canFinalEdit = Boolean(
    docRecord.status === 'final' && !isGraceExpired && !readOnly,
  );

  // Conexión reactiva con useAutoSaveDraft
  const autoSave = useAutoSaveDraft<ClinicalDocumentRecord>({
    institutionId: effectiveInstId,
    patientId: patient.id,
    docId,
    data: docRecord,
    enabled: !isLocked,
    debounceMs: 1400,
  });

  // Despacho unificado de cambios a través de runtimeEngine (applyChange)
  const handleChangeField = useCallback(
    (fieldKey: keyof AcheSwiftHistoriaClinicaData, value: any, explicitSrc?: FieldProvenanceSource) => {
      const keyStr = String(fieldKey);
      if (isLocked) {
        console.warn(`[useHistoriaClinicaState] Campo ${keyStr} bloqueado por NOM-004.`);
        return;
      }

      const src: FieldProvenanceSource = explicitSrc || (docRecord.status === 'final' ? 'final_edit' : 'input');

      setDocRecord((prev) => {
        const updated = applyChange(prev, keyStr, value, src, {
          patient,
          schema: schema as FormatResolvedSchema,
          actor: { uid: effectiveActor.uid, name: effectiveActor.name },
        });

        // Sincronizar en cascada si el llamador proporcionó callbacks legacy
        if (onChangeNota) {
          onChangeNota((prevNota) => ({
            ...prevNota,
            motivoConsulta: (updated.values.motivo as string) || prevNota.motivoConsulta,
            padecimientoActual: (updated.values.padecimiento as string) || prevNota.padecimientoActual,
            diagnostico: (updated.values.dx as string) || prevNota.diagnostico,
            tratamientoPlan: (updated.values.plan as string) || prevNota.tratamientoPlan,
          }));
        }

        if (onChange && typeof value === 'string') {
          if (keyStr === 'motivo') onChange('motivoConsulta', value);
          else if (keyStr === 'padecimiento') onChange('padecimientoActual', value);
          else if (keyStr === 'dx') onChange('diagnostico', value);
          else if (keyStr === 'plan') onChange('tratamientoPlan', value);
        }

        if (onSiniestroChange && typeof value === 'string') {
          onSiniestroChange(keyStr, value);
        }

        return updated;
      });
    },
    [isLocked, docRecord.status, patient, schema, effectiveActor, onChangeNota, onChange, onSiniestroChange],
  );

  // Autollenado negativo no destructivo mediante applyChange
  const handleAutorellenarNegativo = useCallback(() => {
    if (isLocked) return;
    setDocRecord((prev) => {
      const updated = applyChange(prev, 'ahf_otros', prev.values.ahf_otros || 'Interrogados y negados', 'neg_autofill', {
        patient,
        schema: schema as FormatResolvedSchema,
        actor: { uid: effectiveActor.uid, name: effectiveActor.name },
        triggerNegativeAutofill: true,
      });
      return updated;
    });
  }, [isLocked, patient, schema, effectiveActor]);

  // Persistencia transaccional a Firebase (doble escritura y revisiones)
  const saveDocument = useCallback(
    async (saveOpts?: SaveDocumentOptions) => {
      const result = await saveClinicalDocument(
        effectiveInstId,
        patient.id,
        docRecord,
        effectiveActor,
        saveOpts,
      );

      setDocRecord(result.docRecord);

      // Notificar al componente padre si escucha onSavePatient
      if (onSavePatient) {
        onSavePatient({
          historiaClinicaNom004: {
            motivoConsulta: (result.docRecord.values.motivo as string) || '',
            padecimientoActual: (result.docRecord.values.padecimiento as string) || '',
            diagnostico: (result.docRecord.values.dx as string) || '',
            tratamientoPlan: (result.docRecord.values.plan as string) || '',
          } as any,
          acheSwift: {
            data: result.docRecord.values as any,
            rev: Date.now(),
            savedAt: result.docRecord.updatedAt,
            source: 'medi-swift',
          },
        });
      }

      return result.docRecord;
    },
    [effectiveInstId, patient.id, docRecord, effectiveActor, onSavePatient],
  );

  // Firma oficial y bloqueo
  const signDocument = useCallback(
    async () => {
      const result = await signAndLockDocument(
        effectiveInstId,
        patient.id,
        docRecord,
        effectiveActor,
      );
      setDocRecord(result.docRecord);
      return result.docRecord;
    },
    [effectiveInstId, patient.id, docRecord, effectiveActor],
  );

  // Adición de nota clínica intercalada post-firma
  const addNote = useCallback(
    async (afterFieldId: string, text: string) => {
      const updated = await addIntercalatedNote(
        effectiveInstId,
        patient.id,
        docId,
        {
          afterFieldId,
          text,
          authorUid: effectiveActor.uid,
          authorName: effectiveActor.name,
          authorRole: effectiveActor.role,
          authorCedula: effectiveActor.cedula,
        },
        effectiveActor,
      );
      setDocRecord(updated);
      return updated;
    },
    [effectiveInstId, patient.id, docId, effectiveActor],
  );

  // Adición de overlay de edición de bloque
  const addBlockEdit = useCallback(
    async (fieldId: string, action: 'append' | 'prepend' | 'replace' | 'hide', text?: string) => {
      const updated = await addBlockEditOverlay(
        effectiveInstId,
        patient.id,
        docId,
        { fieldId, action, text },
        effectiveActor,
      );
      setDocRecord(updated);
      return updated;
    },
    [effectiveInstId, patient.id, docId, effectiveActor],
  );

  // Género del paciente
  const currentGen = docRecord.values.genero || docRecord.values.sexo || patient.genero || patient.sexo;
  const isMale = isMaleGender(currentGen);

  // Typed data view para compatibilidad directa con secciones de AcheSwift
  const data = docRecord.values as AcheSwiftHistoriaClinicaData;

  return {
    docRecord,
    data,
    values: docRecord.values,
    orphanedValues: docRecord.orphanedValues || {},
    provenance: docRecord.provenance || {},
    overlay: docRecord.overlay,
    isMale,
    isLocked,
    canFinalEdit,
    isGraceExpired,
    gracePeriodRemainingMs,
    autoSaveStatus: autoSave.status,
    lastSavedAt: autoSave.lastSavedAt,
    setData: (updater: (prev: AcheSwiftHistoriaClinicaData) => AcheSwiftHistoriaClinicaData) => {
      setDocRecord((prev) => ({
        ...prev,
        values: updater(prev.values as AcheSwiftHistoriaClinicaData) as Record<string, unknown>,
      }));
    },
    handleChangeField,
    handleAutorellenarNegativo,
    saveDocument,
    signDocument,
    addNote,
    addBlockEdit,
  };
}

// Helpers para compatibilidad con importaciones existentes
export function expandClinicalSmartPhrases(input: string): string {
  return expandClinicalMacros(input).expandedText;
}

export function autorellenarNegadosAcheSwift(
  nota: NotaMedicaNom004,
  patient?: Patient,
): NotaMedicaNom004 {
  return {
    ...nota,
    motivoConsulta: nota.motivoConsulta || 'Consulta médica general',
    exploracionFisica: nota.exploracionFisica || 'Sin alteraciones evidentes',
    diagnostico: nota.diagnostico || 'Pendiente de integrar',
    tratamientoPlan: nota.tratamientoPlan || 'Medidas generales y vigilancia',
  };
}
