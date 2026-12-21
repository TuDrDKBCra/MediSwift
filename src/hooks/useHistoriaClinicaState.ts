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

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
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
import { clinicalInstitutionService } from '../services/clinicalInstitutionService';
import { HOSPITAL_NAME, HOSPITAL_ADDRESS } from '../constants/hospitalBranding';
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

/** Claves que realmente pertenecen al bloque Siniestro / Aseguradoras */
export const SINIESTRO_FIELD_KEYS = new Set<string>([
  'n_siniestro',
  'n_poliza',
  'n_reporte',
  'n_inciso',
  'fecha_ocurrido',
  'cinematica',
  'plan_tipo',
  'padecimiento_informe',
  'causa_atencion_chubb',
  'tipo_padecimiento',
  'referido',
  'cie10',
  'relacionado_otro',
  'relacionado_otro_cual',
  'cpt',
  'complicaciones',
  'incapacidad_tipo',
  'incapacidad_inicio',
  'incapacidad_termino',
  'terapias_inicio',
  'clave_afiliacion',
  'derechohabiente',
  'causa_atencion',
  'familiar_responsable',
  'familiar_telefono',
  'referido_unidad',
]);

const EF_AND_VITAL_KEYS = new Set<string>([
  'pa', 'fc', 'fr', 'temp', 'sato2', 'peso', 'talla', 'imc', 'ped_pc', 'ped_percentiles',
  'rn_pc_act', 'rn_ictericia',
  'habitus', 'ef_cabeza', 'ef_piel', 'ef_torax', 'ef_cv', 'ef_abd', 'ef_gen',
  'ef_ext', 'ef_columna', 'ef_neuro',
]);

const VITAL_KEYS = new Set<string>(['pa', 'fc', 'fr', 'temp', 'sato2', 'peso', 'talla', 'imc']);

const PRONOSTICO_RADIO_VALUES = ['Bueno', 'Regular', 'Malo', 'Reservado', 'Grave', 'Otro'] as const;

export function normalizeGenderForSelect(raw?: unknown): string {
  const s = String(raw || '').trim();
  if (!s || s === '—' || s === '-') return '';
  const up = s.toUpperCase();
  if (up === 'M' || up === 'MASCULINO' || up === 'HOMBRE' || up === 'MALE') return 'Masculino';
  if (up === 'F' || up === 'FEMENINO' || up === 'MUJER' || up === 'FEMALE') return 'Femenino';
  if (up === 'OTRO' || up === 'OTHER') return 'Otro';
  return s;
}

export function normalizePronosticoForRadio(raw?: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  const low = s.toLowerCase();
  for (const opt of PRONOSTICO_RADIO_VALUES) {
    if (low === opt.toLowerCase() || low.startsWith(`${opt.toLowerCase()} `) || low.startsWith(`${opt.toLowerCase()},`)) {
      return opt;
    }
  }
  return '';
}

export function synthesizeExploracionFisica(values: Record<string, unknown>): string {
  const str = (k: string) => String(values[k] ?? '').trim();
  const svParts = [
    str('pa') ? `TA ${str('pa')}` : '',
    str('fc') ? `FC ${str('fc')}` : '',
    str('fr') ? `FR ${str('fr')}` : '',
    str('temp') ? `Temp ${str('temp')}°C` : '',
    str('sato2') ? `SatO2 ${str('sato2')}%` : '',
    str('peso') ? `Peso ${str('peso')} kg` : '',
    str('talla') ? `Talla ${str('talla')} cm` : '',
    str('imc') ? `IMC ${str('imc')}` : '',
    str('ped_pc') ? `PC ${str('ped_pc')} cm` : '',
    str('rn_pc_act') ? `PC ${str('rn_pc_act')} cm` : '',
    str('rn_ictericia') ? `Coloración/Ictericia: ${str('rn_ictericia')}` : '',
  ].filter(Boolean);

  const efParts = [
    str('habitus') ? `Habitus: ${str('habitus')}` : '',
    str('ef_cabeza') ? `Cabeza y cuello: ${str('ef_cabeza')}` : '',
    str('ef_torax') ? `Tórax: ${str('ef_torax')}` : '',
    str('ef_cv') ? `Cardiovascular: ${str('ef_cv')}` : '',
    str('ef_abd') ? `Abdomen: ${str('ef_abd')}` : '',
    str('ef_gen') ? `Genitales: ${str('ef_gen')}` : '',
    str('ef_ext') ? `Extremidades: ${str('ef_ext')}` : '',
    str('ef_columna') ? `Columna: ${str('ef_columna')}` : '',
    str('ef_neuro') ? `Neurológico: ${str('ef_neuro')}` : '',
    str('ef_piel') ? `Piel y anexos: ${str('ef_piel')}` : '',
  ].filter(Boolean);

  const sections: string[] = [];
  if (svParts.length) sections.push(`Signos vitales: ${svParts.join(', ')}.`);
  if (efParts.length) sections.push(efParts.join(' '));
  return sections.join('\n');
}

function buildNotaSyncFingerprint(n?: Partial<NotaMedicaNom004> | null): string {
  if (!n) return '';
  let acheJson: string;
  try {
    acheJson = JSON.stringify(n.acheSwiftData || {});
  } catch {
    acheJson = '';
  }
  return [
    n.motivoConsulta ?? '',
    n.padecimientoActual ?? '',
    n.diagnostico ?? '',
    n.codigoCie10 ?? '',
    n.tratamientoPlan ?? '',
    n.estudiosAuxiliares ?? '',
    n.pronostico ?? '',
    n.exploracionFisica ?? '',
    acheJson,
  ].join('\u0001');
}

function buildInitialRecord(
  patient: Patient,
  nota: NotaMedicaNom004 | undefined,
  schema: FormatResolvedSchema | MasterSchema,
  docId: string,
  effectiveInstId: string,
  effectiveActor: ClinicalActor,
): ClinicalDocumentRecord {
  const existingNota = nota || parseNotaFromPatient(patient.historiaClinicaNom004, patient.notaMedica);
  const existingAche: Record<string, any> = {
    ...(patient.acheSwift?.data || {}),
    ...(existingNota.acheSwiftData || {}),
  };
  const names = clinicalNameParts(patient);
  const mergedSv = mergePatientSignos(patient, existingNota, 'ms');
  const computedImc = calculateImc(mergedSv.peso, mergedSv.talla);
  const activeInst = clinicalInstitutionService.getActiveInstitution();

  const initialOrphaned: Record<string, unknown> = {
    ...((patient.acheSwift as any)?.orphanedValues || {}),
  };

  const rawPronostico = existingAche.pronostico ?? existingNota.pronostico ?? '';
  const normalizedPron = normalizePronosticoForRadio(rawPronostico);
  const extraPronFund =
    !existingAche.pronostico_fund &&
    rawPronostico &&
    normalizedPron &&
    String(rawPronostico).trim().toLowerCase() !== normalizedPron.toLowerCase()
      ? String(rawPronostico).trim()
      : existingAche.pronostico_fund || '';

  const values: Record<string, unknown> = {
    ...existingAche,
    apellido_paterno: existingAche.apellido_paterno ?? names.apellidoPaterno ?? '',
    apellido_materno: existingAche.apellido_materno ?? names.apellidoMaterno ?? '',
    nombres: existingAche.nombres ?? names.nombres ?? patient.nombre ?? '',
    expediente: existingAche.expediente || patient.aseguradora || 'particular',
    curp: existingAche.curp ?? patient.curp ?? '',
    fnac: existingAche.fnac ?? (patient as any).fechaNacimiento ?? '',
    genero: normalizeGenderForSelect(existingAche.genero || patient.sexo || (patient as any).genero || ''),
    edad: existingAche.edad ?? (patient.edad != null ? String(patient.edad) : ''),
    tel: existingAche.tel ?? patient.telefono ?? '',
    alergias_lista: existingAche.alergias_lista ?? patient.alergias ?? '',
    pa: existingAche.pa ?? mergedSv.ta ?? '',
    fc: existingAche.fc ?? mergedSv.fc ?? '',
    fr: existingAche.fr ?? mergedSv.fr ?? '',
    temp: existingAche.temp ?? mergedSv.temp ?? '',
    sato2: existingAche.sato2 ?? existingAche.so2 ?? mergedSv.satO2 ?? '',
    peso: existingAche.peso ?? mergedSv.peso ?? '',
    talla: existingAche.talla ?? mergedSv.talla ?? '',
    imc: existingAche.imc ?? (computedImc !== undefined ? String(computedImc) : ''),
    motivo: existingAche.motivo ?? existingNota.motivoConsulta ?? '',
    padecimiento: existingAche.padecimiento ?? existingNota.padecimientoActual ?? '',
    estudios: existingAche.estudios ?? existingNota.estudiosAuxiliares ?? '',
    dx: existingAche.dx ?? existingNota.diagnostico ?? '',
    cie10: existingAche.cie10 ?? existingNota.codigoCie10 ?? '',
    plan: existingAche.plan ?? existingNota.tratamientoPlan ?? '',
    pronostico: normalizedPron,
    pronostico_fund: extraPronFund,
    med_estab: existingAche.med_estab ?? activeInst.name ?? (normalizeInstitutionId(activeInst.id) === 'mediswift-flagship' ? HOSPITAL_NAME : ''),
    med_dom: existingAche.med_dom ?? activeInst.address ?? (normalizeInstitutionId(activeInst.id) === 'mediswift-flagship' ? HOSPITAL_ADDRESS : ''),
    med_clues: existingAche.med_clues ?? activeInst.clues ?? '',
  };

  // Respaldar cualquier clave no reconocida en el schema en orphanedValues sin perderla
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
}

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
  const [docRecord, setDocRecord] = useState<ClinicalDocumentRecord>(() =>
    buildInitialRecord(patient, nota, schema, docId, effectiveInstId, effectiveActor),
  );

  // Huella de la última propagación local hacia el padre (evita bucles de sincronización)
  const lastPropagatedFingerprintRef = useRef<string>(buildNotaSyncFingerprint(nota));
  const lastPatientIdRef = useRef<string>(patient.id);
  const lastSchemaIdRef = useRef<string>('masterId' in schema ? schema.masterId : schema.id);

  // Reinicializar al cambiar de paciente
  useEffect(() => {
    if (lastPatientIdRef.current !== patient.id) {
      lastPatientIdRef.current = patient.id;
      const fresh = buildInitialRecord(patient, nota, schema, docId, effectiveInstId, effectiveActor);
      setDocRecord(fresh);
      lastPropagatedFingerprintRef.current = buildNotaSyncFingerprint(nota);
    }
  }, [patient.id, patient, nota, schema, docId, effectiveInstId, effectiveActor]);

  // Promover claves huérfanas al cambiar esquema/modalidad sin destruir datos en memoria
  useEffect(() => {
    const nextSchemaId = 'masterId' in schema ? schema.masterId : schema.id;
    if (lastSchemaIdRef.current === nextSchemaId) return;
    lastSchemaIdRef.current = nextSchemaId;
    const schemaFieldIds = new Set(schema.fields.map((f) => f.id));
    setDocRecord((prev) => {
      const nextValues = { ...prev.values };
      const nextOrphaned = { ...(prev.orphanedValues || {}) };
      for (const [k, v] of Object.entries(nextOrphaned)) {
        if (schemaFieldIds.has(k)) {
          nextValues[k] = v;
          delete nextOrphaned[k];
        }
      }
      return {
        ...prev,
        id: docId,
        formatId: nextSchemaId,
        schemaVersion: 'masterVersion' in schema ? schema.masterVersion : schema.version,
        resolvedSchemaHash: 'hash' in schema ? schema.hash : 'sha256-master',
        values: nextValues,
        orphanedValues: nextOrphaned,
      };
    });
  }, [schema, docId]);

  // Sincronización externa: cambios provenientes de NEG, Cie10ContextModal, Calculadoras, Vademécum, Macros, SOAP o Institución
  useEffect(() => {
    if (!nota) return;
    const incomingFp = buildNotaSyncFingerprint(nota);
    if (incomingFp === lastPropagatedFingerprintRef.current) return;
    lastPropagatedFingerprintRef.current = incomingFp;

    setDocRecord((prev) => {
      const nextValues: Record<string, unknown> = { ...prev.values };
      const nextOrphaned: Record<string, unknown> = { ...(prev.orphanedValues || {}) };
      const schemaFieldIds = new Set(schema.fields.map((f) => f.id));
      let changed = false;

      const assignField = (k: string, val: unknown) => {
        if (val === undefined) return;
        const target = schemaFieldIds.has(k) ? nextValues : nextOrphaned;
        if (target[k] !== val) {
          target[k] = val;
          changed = true;
        }
      };

      if (nota.acheSwiftData && typeof nota.acheSwiftData === 'object') {
        for (const [k, v] of Object.entries(nota.acheSwiftData)) {
          assignField(k, v);
        }
      }

      if (nota.motivoConsulta !== undefined && String(nextValues.motivo ?? '') !== nota.motivoConsulta) {
        assignField('motivo', nota.motivoConsulta);
      }
      if (nota.padecimientoActual !== undefined && String(nextValues.padecimiento ?? '') !== nota.padecimientoActual) {
        assignField('padecimiento', nota.padecimientoActual);
      }
      if (nota.diagnostico !== undefined && String(nextValues.dx ?? '') !== nota.diagnostico) {
        assignField('dx', nota.diagnostico);
      }
      if (nota.codigoCie10 !== undefined && String(nextValues.cie10 ?? '') !== nota.codigoCie10) {
        assignField('cie10', nota.codigoCie10);
      }
      if (nota.tratamientoPlan !== undefined && String(nextValues.plan ?? '') !== nota.tratamientoPlan) {
        assignField('plan', nota.tratamientoPlan);
      }
      if (nota.estudiosAuxiliares !== undefined && String(nextValues.estudios ?? '') !== nota.estudiosAuxiliares) {
        assignField('estudios', nota.estudiosAuxiliares);
      }
      if (nota.pronostico !== undefined) {
        const normPron = normalizePronosticoForRadio(nota.pronostico);
        if (normPron && String(nextValues.pronostico ?? '') !== normPron) {
          assignField('pronostico', normPron);
        }
      }
      if (nota.somatometria) {
        const s = nota.somatometria;
        if (s.peso && !nextValues.peso) assignField('peso', s.peso);
        if (s.talla && !nextValues.talla) assignField('talla', s.talla);
        if (s.imc && !nextValues.imc) assignField('imc', s.imc);
        if (s.cintura && !nextValues.cintura) assignField('cintura', s.cintura);
        if (s.perimetroCefalico && !nextValues.ped_pc) assignField('ped_pc', s.perimetroCefalico);
      }
      // Si un tool externo (ej. Calculadora/Macro EF) editó nota.exploracionFisica sin editar acheSwiftData
      if (nota.exploracionFisica !== undefined) {
        const currentSynth = synthesizeExploracionFisica({ ...nextOrphaned, ...nextValues });
        if (
          nota.exploracionFisica.trim() &&
          nota.exploracionFisica.trim() !== currentSynth.trim() &&
          !nota.acheSwiftData?.habitus
        ) {
          assignField('habitus', nota.exploracionFisica);
        }
      }

      if (!changed) return prev;
      return {
        ...prev,
        values: nextValues,
        orphanedValues: nextOrphaned,
        updatedAt: new Date().toISOString(),
      };
    });
  }, [nota, schema]);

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

  // Conexión reactiva con useAutoSaveDraft (desactivada si el padre ya orquesta autosave vía onChangeNota)
  const autoSave = useAutoSaveDraft<ClinicalDocumentRecord>({
    institutionId: effectiveInstId,
    patientId: patient.id,
    docId,
    data: docRecord,
    enabled: !isLocked && !onChangeNota,
    debounceMs: 1400,
  });

  // Helper para propagar un ClinicalDocumentRecord actualizado al padre (HistoriaClinicaSuite)
  const propagateToParent = useCallback(
    (updated: ClinicalDocumentRecord, changedKey?: string, rawVal?: unknown) => {
      const mergedAll: Record<string, any> = {
        ...(updated.orphanedValues || {}),
        ...updated.values,
      };

      if (onChangeNota) {
        onChangeNota((prevNota) => {
          const efSynth = synthesizeExploracionFisica(mergedAll);
          const nextMotivo =
            changedKey === 'motivo'
              ? String(mergedAll.motivo ?? '')
              : mergedAll.motivo !== undefined
                ? String(mergedAll.motivo ?? '')
                : prevNota.motivoConsulta;
          const nextPadecimiento =
            changedKey === 'padecimiento'
              ? String(mergedAll.padecimiento ?? '')
              : mergedAll.padecimiento !== undefined
                ? String(mergedAll.padecimiento ?? '')
                : prevNota.padecimientoActual;
          const nextDx =
            changedKey === 'dx'
              ? String(mergedAll.dx ?? '')
              : mergedAll.dx !== undefined
                ? String(mergedAll.dx ?? '')
                : prevNota.diagnostico;
          const nextCie10 =
            changedKey === 'cie10'
              ? String(mergedAll.cie10 ?? '')
              : mergedAll.cie10 !== undefined
                ? String(mergedAll.cie10 ?? '')
                : prevNota.codigoCie10;
          const nextPlan =
            changedKey === 'plan'
              ? String(mergedAll.plan ?? '')
              : mergedAll.plan !== undefined
                ? String(mergedAll.plan ?? '')
                : prevNota.tratamientoPlan;
          const nextEstudios =
            changedKey === 'estudios'
              ? String(mergedAll.estudios ?? '')
              : mergedAll.estudios !== undefined
                ? String(mergedAll.estudios ?? '')
                : prevNota.estudiosAuxiliares;
          const nextPronostico =
            changedKey === 'pronostico'
              ? String(mergedAll.pronostico ?? '')
              : mergedAll.pronostico !== undefined
                ? String(mergedAll.pronostico ?? '')
                : prevNota.pronostico;
          const nextEf =
            changedKey && EF_AND_VITAL_KEYS.has(changedKey)
              ? efSynth
              : efSynth || prevNota.exploracionFisica;

          const nextSomatometria =
            changedKey && (VITAL_KEYS.has(changedKey) || changedKey === 'cintura' || changedKey === 'ped_pc' || changedKey === 'rn_pc_act')
              ? {
                  ...(prevNota.somatometria || {}),
                  peso: String(mergedAll.peso ?? ''),
                  talla: String(mergedAll.talla ?? ''),
                  imc: String(mergedAll.imc ?? ''),
                  cintura: String(mergedAll.cintura ?? prevNota.somatometria?.cintura ?? ''),
                  perimetroCefalico: String(
                    mergedAll.ped_pc ?? mergedAll.rn_pc_act ?? mergedAll.rn_pc ?? prevNota.somatometria?.perimetroCefalico ?? '',
                  ),
                }
              : prevNota.somatometria;

          const nextNota: NotaMedicaNom004 = {
            ...prevNota,
            motivoConsulta: nextMotivo,
            padecimientoActual: nextPadecimiento,
            exploracionFisica: nextEf,
            estudiosAuxiliares: nextEstudios,
            diagnostico: nextDx,
            codigoCie10: nextCie10,
            pronostico: nextPronostico,
            tratamientoPlan: nextPlan,
            somatometria: nextSomatometria,
            acheSwiftData: mergedAll,
          };

          lastPropagatedFingerprintRef.current = buildNotaSyncFingerprint(nextNota);
          return nextNota;
        });
      }

      if (onChange && typeof rawVal === 'string' && changedKey) {
        if (changedKey === 'motivo') onChange('motivoConsulta', rawVal);
        else if (changedKey === 'padecimiento') onChange('padecimientoActual', rawVal);
        else if (changedKey === 'dx') onChange('diagnostico', rawVal);
        else if (changedKey === 'cie10') onChange('codigoCie10', rawVal);
        else if (changedKey === 'plan') onChange('tratamientoPlan', rawVal);
        else if (changedKey === 'estudios') onChange('estudiosAuxiliares', rawVal);
        else if (changedKey === 'pronostico') onChange('pronostico', rawVal);
      }

      if (onSiniestroChange && typeof rawVal === 'string' && changedKey && SINIESTRO_FIELD_KEYS.has(changedKey)) {
        onSiniestroChange(changedKey, rawVal);
      }
    },
    [onChangeNota, onChange, onSiniestroChange],
  );

  // Despacho unificado de cambios a través de runtimeEngine (applyChange)
  const handleChangeField = useCallback(
    (fieldKey: keyof AcheSwiftHistoriaClinicaData, value: any, explicitSrc?: FieldProvenanceSource) => {
      const keyStr = String(fieldKey);
      if (isLocked) {
        console.warn(`[useHistoriaClinicaState] Campo ${keyStr} bloqueado.`);
        return;
      }

      const src: FieldProvenanceSource = explicitSrc || (docRecord.status === 'final' ? 'final_edit' : 'input');

      setDocRecord((prev) => {
        const updated = applyChange(prev, keyStr, value, src, {
          patient,
          schema: schema as FormatResolvedSchema,
          actor: { uid: effectiveActor.uid, name: effectiveActor.name },
        });

        propagateToParent(updated, keyStr, value);
        return updated;
      });
    },
    [isLocked, docRecord.status, patient, schema, effectiveActor, propagateToParent],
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
      propagateToParent(updated);
      return updated;
    });
  }, [isLocked, patient, schema, effectiveActor, propagateToParent]);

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

  // Género del paciente (no forzar masculino cuando esté vacío)
  const currentGen = docRecord.values.genero ?? docRecord.values.sexo ?? patient.sexo ?? (patient as any).genero ?? '';
  const isMale = isMaleGender(currentGen);

  // Typed data view unificada (incluye valores resguardados en orphanedValues para cero pérdida)
  const data = useMemo(
    () => ({ ...(docRecord.orphanedValues || {}), ...docRecord.values }) as AcheSwiftHistoriaClinicaData,
    [docRecord.orphanedValues, docRecord.values],
  );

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

/**
 * Autorelleno negativo (botón NEG): niega exclusivamente antecedentes y sistemas vacíos
 * sin inventar motivo de consulta, exploración física, diagnósticos ni plan terapéutico.
 */
export function autorellenarNegadosAcheSwift(
  nota: NotaMedicaNom004,
  _patient?: Patient,
): NotaMedicaNom004 {
  const prevAche: Record<string, any> = { ...(nota.acheSwiftData || {}) };
  const fillEmpty = (k: string, val: string) => {
    const cur = prevAche[k];
    if (cur === undefined || cur === null || String(cur).trim() === '') {
      prevAche[k] = val;
    }
  };

  // AHF
  for (const k of [
    'ahf_dm', 'ahf_hta', 'ahf_cardio', 'ahf_tiroides', 'ahf_ca',
    'ahf_nefro', 'ahf_mental', 'ahf_tb', 'ahf_asma',
  ]) {
    fillEmpty(k, 'Negado');
  }
  fillEmpty('ahf_otros', 'Interrogados y negados');

  // APNP (solo toxicomanías y otros)
  fillEmpty('apnp_tabaco', 'Negado');
  fillEmpty('apnp_alcohol', 'Negado');
  fillEmpty('apnp_drogas', 'Negado');
  fillEmpty('apnp_otros', 'Interrogados y negados');

  // APP
  for (const k of [
    'app_cirugias', 'app_hosp', 'app_dm', 'app_hta', 'app_tiroides',
    'app_ca', 'app_alergias', 'app_trauma', 'app_transf', 'app_infec', 'app_meds',
  ]) {
    fillEmpty(k, 'Negado');
  }
  fillEmpty('app_otros', 'Interrogados y negados');

  // IPAS
  for (const k of [
    'dig_det', 'resp_det', 'cv_det', 'gu_det', 'sn_det',
    'me_det', 'en_det', 'piel_det', 'hem_det',
  ]) {
    fillEmpty(k, 'Interrogado y negado');
  }

  return {
    ...nota,
    antecedentesHeredofamiliares: nota.antecedentesHeredofamiliares?.trim() || 'Interrogados y negados.',
    antecedentesPersonalesNoPatologicos: nota.antecedentesPersonalesNoPatologicos?.trim() || 'Interrogados y negados.',
    antecedentesPersonalesPatologicos: nota.antecedentesPersonalesPatologicos?.trim() || 'Interrogados y negados.',
    interrogatorioAparatosSistemas: nota.interrogatorioAparatosSistemas?.trim() || 'Interrogado y negado por aparatos y sistemas.',
    acheSwiftData: prevAche,
  };
}
