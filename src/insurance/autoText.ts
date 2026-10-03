/**
 * Limpieza de textos AUTOMÁTICOS de la HC antes de armar el contexto del informe.
 *
 * `autorellenarNegados` (useHistoriaClinicaState) inyecta valores cuando el médico no escribió nada
 * («Pendiente de integrar», pronóstico «Bueno», «Ninguno por el momento», frases largas de negados…).
 * En un informe oficial a la aseguradora eso es riesgo médico-legal: aquí se vacían (igualdad EXACTA,
 * sin acentos ni punto final) para que ni los campos planos ni las prosas derivadas (resumen narrativo,
 * APP/APNP/GO) las repitan. No toca hallazgos asertivos como «Sin alteraciones» o «NEGADO».
 */
import type { Patient } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import { isAutoText } from '../engine/insurance/transforms';

function cleanRecord<T extends Record<string, unknown>>(rec: T | undefined | null): T | undefined {
  if (!rec) return undefined;
  const out: Record<string, unknown> = { ...rec };
  for (const [k, v] of Object.entries(out)) {
    if (typeof v === 'string' && isAutoText(v)) out[k] = '';
  }
  return out as T;
}

export function stripAutoTexts(
  patient: Patient,
  nota?: NotaMedicaNom004 | null,
): { patient: Patient; nota: NotaMedicaNom004 | null } {
  const cleanNota = (n: NotaMedicaNom004 | null | undefined): NotaMedicaNom004 | null => {
    if (!n) return null;
    const c = cleanRecord(n as unknown as Record<string, unknown>) as unknown as NotaMedicaNom004;
    if (n.acheSwiftData) c.acheSwiftData = cleanRecord(n.acheSwiftData as Record<string, unknown>) as Record<string, unknown>;
    return c;
  };
  const hcClean = cleanNota(patient.historiaClinicaNom004);
  const notaClean = nota ? cleanNota(nota) : null;
  const p: Patient = { ...(cleanRecord(patient as unknown as Record<string, unknown>) as unknown as Patient) };
  if (hcClean) p.historiaClinicaNom004 = hcClean;
  if (patient.acheSwift?.data) {
    p.acheSwift = { ...patient.acheSwift, data: cleanRecord(patient.acheSwift.data as Record<string, unknown>) as typeof patient.acheSwift.data };
  }
  return { patient: p, nota: notaClean };
}
