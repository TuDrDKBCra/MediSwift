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

export function mapTemplateIdToEventType(templateId: string): ClinicalEventType {
  switch (templateId) {
    case 'sol_lab':
      return 'solicitud_laboratorio';
    case 'sol_imagen':
      return 'solicitud_radiologia';
    case 'nota_evolucion':
      return 'nota_evolucion';
    case 'nota_ingreso':
      return 'nota_ingreso_urgencias';
    case 'nota_egreso':
      return 'nota_alta';
    case 'sol_consentimiento':
      return 'consentimiento';
    case 'nota_receta':
      return 'receta';
    case 'nota_triage':
      return 'signos';
    case 'nota_hc':
    case 'nota_hc_ped':
    case 'nota_hc_rn':
    case 'hc':
      return 'historia_clinica';
    default:
      return 'otro';
  }
}

export function extractEventTemplateValues(
  event: ClinicalEvent,
): Record<string, string> | null {
  const raw = (event.body || '').trim();
  if (!raw.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, string>;
    }
  } catch {
    // ignore
  }
  return null;
}

export function mapEventToTemplateId(event: ClinicalEvent): string | null {
  const parsed = extractEventTemplateValues(event);
  if (parsed?.__templateId) return parsed.__templateId;
  if (event.type === 'solicitud_laboratorio') return 'sol_lab';
  if (event.type === 'solicitud_radiologia') return 'sol_imagen';
  if (event.type === 'nota_evolucion') return 'nota_evolucion';
  if (event.type === 'nota_ingreso_urgencias' || event.type === 'nota_ingreso_hospitalizacion')
    return 'nota_ingreso';
  if (event.type === 'nota_alta') return 'nota_egreso';
  if (event.type === 'consentimiento') return 'sol_consentimiento';
  if (event.type === 'receta') return 'nota_receta';
  if (event.type === 'historia_clinica') return 'hc';
  const t = (event.title || '').toLowerCase();
  if (t.includes('laboratorio')) return 'sol_lab';
  if (t.includes('imagenolog') || t.includes('radiolog')) return 'sol_imagen';
  if (t.includes('interconsulta')) return 'sol_interconsulta';
  if (t.includes('indicaciones')) return 'sol_indicaciones';
  if (t.includes('consentimiento')) return 'sol_consentimiento';
  if (t.includes('enfermer')) return 'sol_enfermeria';
  if (t.includes('evoluci')) return 'nota_evolucion';
  if (t.includes('egreso') || t.includes('alta')) return 'nota_egreso';
  if (t.includes('ingreso') || t.includes('valoraci')) return 'nota_ingreso';
  if (t.includes('receta')) return 'nota_receta';
  if (t.includes('quirúrgica') || t.includes('quirurgica')) return 'nota_quirurgica';
  if (t.includes('triage')) return 'nota_triage';
  if (t.includes('resumen') || t.includes('constancia')) return 'nota_resumen';
  return null;
}

export function parseCleanStudiesArray(rawEstudios?: string): string[] {
  if (!rawEstudios) return [];
  return rawEstudios
    .split('\n')
    .map((line) => line.replace(/^[•\-\d.)\s]+/, '').trim())
    .filter(
      (line) =>
        Boolean(line) &&
        !/^\[PAQUETE:/i.test(line) &&
        !/^Paquete:/i.test(line) &&
        !line.startsWith('📦 Paquete:')
    );
}

export function summarizeClinicalEventBody(event: ClinicalEvent): string {
  const parsed = extractEventTemplateValues(event);
  if (parsed) {
    if (parsed.estudios) {
      const lines = parsed.estudios
        .split('\n')
        .map((l) => l.replace(/^[•\-\s]+/, '').trim())
        .filter(Boolean);
      const region = parsed.regionAnatomica ? ` · Región: ${parsed.regionAnatomica}` : '';
      const dx =
        parsed.diagnostico || parsed.diagnosticoPresuntivo
          ? ` · Dx: ${parsed.diagnostico || parsed.diagnosticoPresuntivo}`
          : '';
      return `${lines.join(' | ')}${region}${dx}`;
    }
    if (parsed.subjetivo || parsed.analisis || parsed.plan) {
      return [
        parsed.subjetivo ? `Evolución: ${parsed.subjetivo}` : '',
        parsed.analisis ? `Dx: ${parsed.analisis}` : '',
        parsed.plan ? `Plan: ${parsed.plan}` : '',
      ]
        .filter(Boolean)
        .join(' · ');
    }
    if (parsed.prescripcion) {
      return parsed.prescripcion.replace(/\n+/g, ' · ');
    }
    if (parsed.servicioConsultado || parsed.resumenClinico) {
      return [
        parsed.servicioConsultado ? `Servicio: ${parsed.servicioConsultado}` : '',
        parsed.resumenClinico || '',
      ]
        .filter(Boolean)
        .join(' — ');
    }
    if (parsed.diagnosticoFinal || parsed.motivoEgreso) {
      return [
        parsed.motivoEgreso ? `Motivo: ${parsed.motivoEgreso}` : '',
        parsed.diagnosticoFinal ? `Dx final: ${parsed.diagnosticoFinal}` : '',
      ]
        .filter(Boolean)
        .join(' · ');
    }
    if (parsed.procedimiento) {
      return `Procedimiento: ${parsed.procedimiento}`;
    }
    const entries = Object.entries(parsed)
      .filter(([k, v]) => !k.startsWith('__') && Boolean((v || '').trim()))
      .slice(0, 3)
      .map(([, v]) => v.trim().replace(/\n+/g, ' '));
    return entries.join(' · ');
  }
  return (event.body || '').replace(/\n+/g, ' · ').trim();
}

