import type { Patient } from '../types';
import type { ClinicalEvent } from '../types/clinical';
import type { ClinicalEventType, AltaMotivo } from '../constants/clinicalWorkflow';
import { CLINICAL_EVENT_LABELS } from '../constants/clinicalWorkflow.ts';
import { hasNotaData } from './sectionData.ts';

export function hasHistoriaClinicaInicial(patient: Patient): boolean {
  if (patient.historiaClinicaCompleta) return true;
  return hasNotaData(
    patient.historiaClinicaNom004,
    typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
  );
}

export function dayKeyFromIso(iso: string): string {
  try {
    return new Date(iso).toISOString().slice(0, 10);
  } catch {
    return iso.slice(0, 10);
  }
}

export function makeClinicalEvent(input: {
  type: ClinicalEventType;
  title?: string;
  body?: string;
  createdBy?: string;
  hospitalizacionId?: string;
  altaMotivo?: AltaMotivo;
}): ClinicalEvent {
  const createdAt = new Date().toISOString();
  return {
    id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    type: input.type,
    title: input.title ?? CLINICAL_EVENT_LABELS[input.type],
    body: input.body,
    createdAt,
    createdBy: input.createdBy,
    hospitalizacionId: input.hospitalizacionId,
    altaMotivo: input.altaMotivo,
    dayKey: dayKeyFromIso(createdAt),
  };
}

export function appendClinicalEvent(
  patient: Patient,
  event: ClinicalEvent,
): ClinicalEvent[] {
  return [...(patient.eventosClinicos ?? []), event];
}

/** Agrupa eventos por día (YYYY-MM-DD) descendente. */
export function groupEventsByDay(events: ClinicalEvent[]): { day: string; items: ClinicalEvent[] }[] {
  const map = new Map<string, ClinicalEvent[]>();
  for (const e of events) {
    const key = e.dayKey ?? dayKeyFromIso(e.createdAt);
    const list = map.get(key) ?? [];
    list.push(e);
    map.set(key, list);
  }
  return [...map.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([day, items]) => ({
      day,
      items: items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    }));
}

/** Eventos de la atención actual (desde fecha de ingreso del episodio). */
export function currentVisitEvents(patient: Patient): ClinicalEvent[] {
  const start = patient.fechaIngreso ? new Date(patient.fechaIngreso).getTime() : 0;
  return (patient.eventosClinicos ?? [])
    .filter((e) => {
      const t = new Date(e.createdAt).getTime();
      return !Number.isNaN(t) && t >= start - 60_000;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
