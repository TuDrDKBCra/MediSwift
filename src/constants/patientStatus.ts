import type { Patient, PatientEstado } from '../types';

/** En cola de urgencias: no anulado y no egresado. */
export function isInUrgenciasQueue(p: Pick<Patient, 'estado' | 'anulado'>): boolean {
  return !p.anulado && p.estado !== 'Alta';
}

const WAITING_ESTADOS = new Set([
  'Registrado',
  'Espera Triage',
  'Pendiente de autorización',
  'Espera Aseguradora',
  'En toma de signos vitales',
  'En sala de espera',
  // Alias legados / variantes de mayúsculas usadas en datos históricos
  'Pendiente de autorizacion',
  'Espera triage',
  'En Toma de Signos Vitales',
  'En Sala de Espera',
]);

export function isWaitingStatus(estado?: string | null): boolean {
  return Boolean(estado && WAITING_ESTADOS.has(estado));
}

export function isInConsultStatus(estado?: string | null): boolean {
  return estado === 'En consulta' || estado === 'En Consulta';
}

export const ALL_PATIENT_ESTADOS: PatientEstado[] = [
  'Registrado',
  'Pendiente de autorización',
  'En toma de signos vitales',
  'En consulta',
  'En espera de medicamentos',
  'En sala de espera',
  'Hospitalizado',
  'Ambulatorio',
  'Alta',
];

export interface StatusWorkflowInfo {
  id: PatientEstado;
  label: string;
  stepNumber?: number;
  badgeClass: string;
  description: string;
  nextDefault?: PatientEstado;
  nextActionLabel?: string;
}

export const STATUS_CONFIG: Record<string, StatusWorkflowInfo> = {
  Registrado: {
    id: 'Registrado',
    label: 'Registrado',
    stepNumber: 1,
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-300 dark:border-blue-700',
    description: 'Paciente recibido en admisión. Listo para signos vitales o autorización.',
    nextDefault: 'En toma de signos vitales',
    nextActionLabel: 'Pasar a toma de signos vitales',
  },
  'Pendiente de autorización': {
    id: 'Pendiente de autorización',
    label: 'Pendiente de autorización',
    stepNumber: 2,
    badgeClass: 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-700',
    description: 'Aguardando autorización de pase médico, aseguradora o convenio.',
    nextDefault: 'En toma de signos vitales',
    nextActionLabel: 'Autorizado → Pasar a signos vitales',
  },
  'En toma de signos vitales': {
    id: 'En toma de signos vitales',
    label: 'En toma de signos vitales',
    stepNumber: 3,
    badgeClass: 'bg-purple-100 text-purple-900 dark:bg-purple-950/80 dark:text-purple-300 border border-purple-300 dark:border-purple-700',
    description: 'Enfermería en toma de signos vitales, somatometría y triage.',
    nextDefault: 'En consulta',
    nextActionLabel: 'Signos listos → Pasar a consulta',
  },
  'En consulta': {
    id: 'En consulta',
    label: 'En consulta',
    stepNumber: 4,
    badgeClass: 'bg-teal-100 text-teal-900 dark:bg-teal-950/80 dark:text-teal-300 border border-teal-300 dark:border-teal-700',
    description: 'Médico en consulta, historia clínica y plan de tratamiento.',
    nextDefault: 'En espera de medicamentos',
    nextActionLabel: 'Consulta lista → Espera de medicamentos',
  },
  'En espera de medicamentos': {
    id: 'En espera de medicamentos',
    label: 'En espera de medicamentos',
    stepNumber: 5,
    badgeClass: 'bg-cyan-100 text-cyan-900 dark:bg-cyan-950/80 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-700',
    description: 'Receta emitida. Surtido en farmacia o aplicación de fármacos.',
    nextDefault: 'Alta',
    nextActionLabel: 'Medicamentos entregados → Dar de alta',
  },
  'En sala de espera': {
    id: 'En sala de espera',
    label: 'En sala de espera',
    badgeClass: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-600',
    description: 'Paciente aguardando turno en sala de espera.',
    nextDefault: 'En consulta',
    nextActionLabel: 'Llamar de sala → Reanudar atención',
  },
  Hospitalizado: {
    id: 'Hospitalizado',
    label: 'Hospitalizado',
    badgeClass: 'bg-rose-100 text-rose-900 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300 dark:border-rose-700',
    description: 'Paciente en cama de hospitalización.',
    nextDefault: 'Alta',
    nextActionLabel: 'Alta con nota',
  },
  Ambulatorio: {
    id: 'Ambulatorio',
    label: 'Ambulatorio',
    badgeClass: 'bg-sky-100 text-sky-900 dark:bg-sky-950/80 dark:text-sky-300 border border-sky-300 dark:border-sky-700',
    description: 'Atención ambulatoria de corta estancia.',
    nextDefault: 'Alta',
    nextActionLabel: 'Alta',
  },
  Alta: {
    id: 'Alta',
    label: 'Alta',
    badgeClass: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700',
    description: 'Atención concluida y egreso hospitalario.',
  },
  // Soporte para registros legados
  'Espera Triage': {
    id: 'Registrado',
    label: 'Registrado (Espera Triage)',
    stepNumber: 1,
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-300 dark:border-blue-700',
    description: 'Paciente registrado.',
    nextDefault: 'En toma de signos vitales',
    nextActionLabel: 'Pasar a toma de signos vitales',
  },
  'Espera Aseguradora': {
    id: 'Pendiente de autorización',
    label: 'Pendiente de autorización',
    stepNumber: 2,
    badgeClass: 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-700',
    description: 'Aguardando autorización de aseguradora.',
    nextDefault: 'En toma de signos vitales',
    nextActionLabel: 'Autorizado → Pasar a signos vitales',
  },
};

/**
 * Obtiene la siguiente transición de estatus recomendada según el flujo indicado.
 */
export function getWorkflowTransitions(patient: Patient): {
  primaryNext: { status: PatientEstado; label: string } | null;
  authRequiredOption?: { status: PatientEstado; label: string };
  waitingRoomOption?: { status: PatientEstado; label: string; isReturn?: boolean };
} {
  const current = patient.estado;

  // Si está en sala de espera, deducir a qué etapa debe regresar
  if (current === 'En sala de espera') {
    let returnStatus: PatientEstado = 'En toma de signos vitales';
    if (patient.historiaClinicaCompleta || patient.notaMedica) {
      returnStatus = 'En espera de medicamentos';
    } else if (patient.signosVitales?.fc || patient.signosVitales?.ta) {
      returnStatus = 'En consulta';
    }

    return {
      primaryNext: {
        status: returnStatus,
        label: `Llamar de sala → ${returnStatus}`,
      },
      waitingRoomOption: undefined,
    };
  }

  // Flujo ordenado estándar
  switch (current) {
    case 'Registrado':
    case 'Espera Triage':
      return {
        primaryNext: {
          status: 'En toma de signos vitales',
          label: 'Pasar a Signos Vitales',
        },
        authRequiredOption: {
          status: 'Pendiente de autorización',
          label: 'Pedir Autorización',
        },
        waitingRoomOption: {
          status: 'En sala de espera',
          label: 'Mandar a Sala de espera',
        },
      };

    case 'Pendiente de autorización':
    case 'Espera Aseguradora':
      return {
        primaryNext: {
          status: 'En toma de signos vitales',
          label: 'Autorizado → Pasar a Signos Vitales',
        },
        waitingRoomOption: {
          status: 'En sala de espera',
          label: 'Mandar a Sala de espera',
        },
      };

    case 'En toma de signos vitales':
      return {
        primaryNext: {
          status: 'En consulta',
          label: 'Pasar a Consulta Médica',
        },
        waitingRoomOption: {
          status: 'En sala de espera',
          label: 'Mandar a Sala de espera',
        },
      };

    case 'En consulta':
      return {
        primaryNext: {
          status: 'En espera de medicamentos',
          label: 'Pasar a Espera de Medicamentos',
        },
        waitingRoomOption: {
          status: 'En sala de espera',
          label: 'Mandar a Sala de espera',
        },
      };

    case 'Hospitalizado':
      return {
        primaryNext: null,
        waitingRoomOption: {
          status: 'En sala de espera',
          label: 'Mandar a Sala de espera',
        },
      };

    case 'En espera de medicamentos':
      return {
        primaryNext: {
          status: 'Alta',
          label: 'Alta',
        },
        waitingRoomOption: {
          status: 'En sala de espera',
          label: 'Mandar a Sala de espera',
        },
      };

    default: {
      const next = STATUS_CONFIG[current]?.nextDefault;
      return {
        primaryNext: next
          ? {
              status: next,
              label: STATUS_CONFIG[current]?.nextActionLabel || next,
            }
          : null,
        waitingRoomOption:
          current !== 'Alta'
            ? {
                status: 'En sala de espera',
                label: 'Mandar a Sala de espera',
              }
            : undefined,
      };
    }
  }
}

/** Estados que el selector y los botones de avance pueden ofrecer a la vez. */
export function statusChoicesFor(patient: Patient): string[] {
  const transitions = getWorkflowTransitions(patient);
  const ordered: string[] = [];
  const push = (status?: string | null) => {
    if (!status || ordered.includes(status)) return;
    ordered.push(status);
  };
  push(patient.estado);
  push(transitions.primaryNext?.status);
  push(transitions.authRequiredOption?.status);
  push(transitions.waitingRoomOption?.status);
  push(STATUS_CONFIG[patient.estado]?.nextDefault);
  push('Hospitalizado');
  push('Ambulatorio');
  if (patient.estado !== 'Alta' && patient.estado !== 'Hospitalizado' && !patient.hospitalizado) {
    push('Alta');
  }
  return ordered;
}
