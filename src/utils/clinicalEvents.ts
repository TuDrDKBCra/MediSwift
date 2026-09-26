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

export interface CareEpisode {
  type: 'ingreso' | 'subsecuencia';
  id: string;
  title: string;
  startDate: string;
  endDate?: string;
  altaMotivo?: string;
  items: ClinicalEvent[];
}

export function groupEventsByEpisode(patient: Patient): CareEpisode[] {
  const events = patient.eventosClinicos ?? [];
  const hospitalizaciones = patient.hospitalizaciones ?? [];
  const episodes: Record<string, CareEpisode> = {};
  
  for (const h of hospitalizaciones) {
    episodes[`h-${h.id}`] = {
      type: 'ingreso',
      id: `h-${h.id}`,
      title: `Ingreso Hospitalario`,
      startDate: h.fechaIngreso,
      endDate: h.fechaEgreso,
      altaMotivo: h.altaMotivo,
      items: [],
    };
  }
  
  if (patient.hospitalizado && patient.fechaIngreso) {
    if (!episodes[`h-current`]) {
      episodes[`h-current`] = {
        type: 'ingreso',
        id: `h-current`,
        title: `Ingreso Hospitalario (Actual)`,
        startDate: patient.fechaIngreso,
        altaMotivo: patient.altaMotivo,
        items: [],
      };
    }
  }

  for (const e of events) {
    let assigned = false;
    if (e.hospitalizacionId && episodes[`h-${e.hospitalizacionId}`]) {
       episodes[`h-${e.hospitalizacionId}`].items.push(e);
       assigned = true;
    } else {
       const eDate = new Date(e.createdAt).getTime();
       // Check current admission first
       if (patient.hospitalizado && patient.fechaIngreso) {
          const start = new Date(patient.fechaIngreso).getTime();
          if (eDate >= start - 3600000) {
             episodes[`h-current`].items.push(e);
             assigned = true;
          }
       }
       if (!assigned) {
         for (const h of hospitalizaciones) {
            const hStart = new Date(h.fechaIngreso).getTime();
            const hEnd = h.fechaEgreso ? new Date(h.fechaEgreso).getTime() : Infinity;
            if (eDate >= hStart - 3600000 && eDate <= hEnd) {
               episodes[`h-${h.id}`].items.push(e);
               assigned = true;
               break;
            }
         }
       }
    }
    
    if (!assigned) {
       const day = e.dayKey ?? dayKeyFromIso(e.createdAt);
       const subId = `s-${day}`;
       if (!episodes[subId]) {
         episodes[subId] = {
           type: 'subsecuencia',
           id: subId,
           title: `Atención Subsecuente / Ambulatoria`,
           startDate: day,
           items: [],
         };
       }
       episodes[subId].items.push(e);
    }
  }
  
  return Object.values(episodes)
    .filter(ep => ep.items.length > 0 || ep.type === 'ingreso')
    .sort((a, b) => {
      const aDate = new Date(a.startDate).getTime();
      const bDate = new Date(b.startDate).getTime();
      return bDate - aDate;
    })
    .map(ep => {
      ep.items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return ep;
    });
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
