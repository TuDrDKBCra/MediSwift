/**
 * Executive Analytics Engine
 * 
 * Pure metrics aggregation functions calculating:
 * - Urgencias average wait time (minutes)
 * - Hospital admission rate percentage (0 - 100%)
 * - Medication consumption aggregation across patients
 * - Executive metrics summary with triage distribution and inventory health
 * 
 * Fully resilient to null, undefined, empty arrays, and partial records.
 * Contains ZERO DOM / browser dependencies to allow direct execution in Node.js test runners.
 */

import type { Patient, Med } from '../../types';

export interface MedicationConsumptionItem {
  medId: string;
  medicamento: string;
  totalConsumed: number;
}

export interface ExecutiveMetricsSummary {
  averageWaitTimeMinutes: number;
  admissionRatePercentage: number;
  totalMedicationsConsumed: number;
  medicationConsumption: MedicationConsumptionItem[];
  totalPatients: number;
  urgenciasCount: number;
  admittedCount: number;
  dischargedCount: number;
  inConsultCount: number;
  waitingCount: number;
  triageDistribution: {
    rojo: number;
    amarillo: number;
    verde: number;
    otros: number;
  };
  criticalStockCount: number;
  totalMedStockItems: number;
}

/**
 * Calculates average wait time in Urgencias in minutes.
 * 
 * Defensively extracts recorded `tiempoEsperaMinutos` or calculates elapsed
 * minutes between arrival (horaRecepcion || fechaIngreso) and consultation (horaAtencion || horaConsulta || fechaConsulta).
 * 
 * @param patients Array of patients (can be null, undefined, or empty)
 * @returns Average wait time in minutes rounded to 1 decimal place, or 0 if none found.
 */
export function computeAverageWaitTimeUrgencias(patients?: Array<Partial<Patient>> | null): number {
  if (!Array.isArray(patients) || patients.length === 0) {
    return 0;
  }

  const waitTimes: number[] = [];

  for (const p of patients) {
    if (!p) continue;

    // 1. Direct wait time in minutes if explicitly recorded
    if (typeof p.tiempoEsperaMinutos === 'number' && Number.isFinite(p.tiempoEsperaMinutos) && p.tiempoEsperaMinutos >= 0) {
      waitTimes.push(p.tiempoEsperaMinutos);
      continue;
    }

    // 2. Calculated from reception and consultation timestamps
    const startStr = (p.horaRecepcion || p.fechaIngreso) as string | undefined;
    const endStr = (p.horaAtencion || p.horaConsulta || p.fechaConsulta) as string | undefined;

    if (startStr && endStr) {
      const startTime = new Date(startStr).getTime();
      const endTime = new Date(endStr).getTime();
      if (!isNaN(startTime) && !isNaN(endTime) && endTime >= startTime) {
        const diffMinutes = Math.round((endTime - startTime) / (1000 * 60));
        if (Number.isFinite(diffMinutes) && diffMinutes >= 0) {
          waitTimes.push(diffMinutes);
        }
      }
    }
  }

  if (waitTimes.length === 0) {
    return 0;
  }

  const total = waitTimes.reduce((acc, curr) => acc + curr, 0);
  return Number((total / waitTimes.length).toFixed(1));
}

/**
 * Calculates emergency-to-inpatient hospital admission rate percentage (0 - 100).
 * 
 * Cohort selection:
 * - Identifies emergency cohort via areaId, folioPrefijo, esUrgencia flag, or horaRecepcion.
 * - Falls back to all valid patients if no emergency-specific patients are tagged.
 * - Identifies admitted patients as those with an assigned bed (camaId/camaLabel),
 *   inpatient room (excluding 'espera'), or explicit hospitalization status, excluding discharged ('Alta').
 * 
 * @param patients Array of patients (can be null, undefined, or empty)
 * @returns Admission rate percentage (0 - 100) rounded to 1 decimal place, or 0 if no cohort.
 */
export function computeAdmissionRate(patients?: Array<Partial<Patient>> | null): number {
  if (!Array.isArray(patients) || patients.length === 0) {
    return 0;
  }

  // Patients who presented in Urgencias / Emergency
  const emergencyPatients = patients.filter((p) => {
    if (!p) return false;
    const area = String(p.areaId || '').toLowerCase();
    const folio = String(p.folioPrefijo || '').toUpperCase();
    return area.includes('urg') || folio.includes('URG') || p.esUrgencia === true || Boolean(p.horaRecepcion);
  });

  const baseCohort = emergencyPatients.length > 0 ? emergencyPatients : patients.filter((p): p is Partial<Patient> => Boolean(p));
  if (baseCohort.length === 0) {
    return 0;
  }

  // Patients admitted to inpatient beds (camaId or habitacion assigned)
  const admitted = baseCohort.filter((p) => {
    if (!p) return false;
    const hasBed = Boolean(p.camaId || p.camaLabel);
    const hasRoom = Boolean(p.habitacion && !String(p.habitacion).toLowerCase().includes('espera'));
    const isHospitalized = p.estado === 'Hospitalizado' || p.admitidoPiso === true;
    return (hasBed || hasRoom || isHospitalized) && p.estado !== 'Alta';
  });

  const rate = (admitted.length / baseCohort.length) * 100;
  return Number(rate.toFixed(1));
}

/**
 * Aggregates medication consumption volume across all patients.
 * Traverses prescriptions (receta) and pharmacy service requests (solicitudes).
 * 
 * @param patients Array of patients (can be null, undefined, or empty)
 * @returns Sorted array of consumed items in descending order of volume.
 */
export function computeMedicationConsumption(patients?: Array<Partial<Patient>> | null): MedicationConsumptionItem[] {
  if (!Array.isArray(patients) || patients.length === 0) {
    return [];
  }

  const consumptionMap = new Map<string, MedicationConsumptionItem>();

  for (const p of patients) {
    if (!p) continue;

    // 1. From patient.receta (prescriptions)
    if (Array.isArray(p.receta)) {
      for (const r of p.receta) {
        if (!r) continue;
        const itemObj = typeof r === 'string' ? { medicamento: r, cantidad: 1 } : (r as unknown as Record<string, unknown>);
        const medId = String(itemObj.medId || itemObj.medicamentoId || itemObj.medicamento || 'unknown');
        const name = String(itemObj.medicamento || itemObj.nombre || 'Medicamento No Especificado');
        const rawQty = itemObj.cantidad ?? itemObj.unidades ?? itemObj.dosisDiaras ?? 1;
        const cantidad = Number(rawQty);

        const current = consumptionMap.get(medId) || { medId, medicamento: name, totalConsumed: 0 };
        current.totalConsumed += isNaN(cantidad) ? 0 : cantidad;
        consumptionMap.set(medId, current);
      }
    }

    // 2. From patient.solicitudes (pharmacy requests)
    if (p.solicitudes && typeof p.solicitudes === 'object') {
      const solicitudesList = Array.isArray(p.solicitudes)
        ? p.solicitudes
        : Object.values(p.solicitudes);

      for (const s of solicitudesList) {
        if (s && typeof s === 'object' && (s as Record<string, unknown>).tipo === 'Farmacia') {
          const items = (s as Record<string, unknown>).items;
          if (Array.isArray(items)) {
            for (const item of items) {
              if (!item) continue;
              const itemObj = item as Record<string, unknown>;
              const medId = String(itemObj.medId || itemObj.medicamento || 'unknown');
              const name = String(itemObj.medicamento || itemObj.nombre || 'Medicamento No Especificado');
              const rawQty = itemObj.cantidad ?? 1;
              const cantidad = Number(rawQty);

              const current = consumptionMap.get(medId) || { medId, medicamento: name, totalConsumed: 0 };
              current.totalConsumed += isNaN(cantidad) ? 0 : cantidad;
              consumptionMap.set(medId, current);
            }
          }
        }
      }
    }
  }

  return Array.from(consumptionMap.values()).sort((a, b) => b.totalConsumed - a.totalConsumed);
}

/**
 * Aggregates a comprehensive executive metrics summary for dashboard cards and reporting.
 * Handles empty and corrupt inputs gracefully.
 */
export function computeExecutiveMetricsSummary(
  patients?: Array<Partial<Patient>> | null,
  medStock?: Array<Partial<Med>> | null
): ExecutiveMetricsSummary {
  const safePatients = Array.isArray(patients)
    ? patients.filter((p): p is Partial<Patient> => Boolean(p))
    : [];
  const safeMedStock = Array.isArray(medStock)
    ? medStock.filter((m): m is Partial<Med> => Boolean(m))
    : [];

  const avgWait = computeAverageWaitTimeUrgencias(safePatients);
  const admRate = computeAdmissionRate(safePatients);
  const medicationConsumption = computeMedicationConsumption(safePatients);
  const totalMedicationsConsumed = medicationConsumption.reduce((sum, item) => sum + item.totalConsumed, 0);

  const urgenciasCount = safePatients.filter((p) => {
    const area = String(p.areaId || '').toLowerCase();
    const folio = String(p.folioPrefijo || '').toUpperCase();
    return area.includes('urg') || folio.includes('URG') || p.esUrgencia === true || Boolean(p.horaRecepcion);
  }).length;

  const admittedCount = safePatients.filter((p) => {
    const hasBed = Boolean(p.camaId || p.camaLabel);
    const hasRoom = Boolean(p.habitacion && !String(p.habitacion).toLowerCase().includes('espera'));
    const isHospitalized = p.estado === 'Hospitalizado' || p.admitidoPiso === true;
    return (hasBed || hasRoom || isHospitalized) && p.estado !== 'Alta';
  }).length;

  const dischargedCount = safePatients.filter((p) => p.estado === 'Alta').length;
  const inConsultCount = safePatients.filter((p) => p.estado === 'En consulta').length;
  const waitingCount = safePatients.filter((p) => {
    const st = String(p.estado || '');
    return st === 'En sala de espera' || st === 'Espera Triage' || st === 'En espera' || st === 'Triage' || st === 'En espera de medicamentos';
  }).length;

  const triageDistribution = {
    rojo: safePatients.filter((p) => p.prioridad === 'Rojo').length,
    amarillo: safePatients.filter((p) => p.prioridad === 'Amarillo').length,
    verde: safePatients.filter((p) => p.prioridad === 'Verde').length,
    otros: safePatients.filter((p) => !p.prioridad || (p.prioridad !== 'Rojo' && p.prioridad !== 'Amarillo' && p.prioridad !== 'Verde')).length,
  };

  const criticalStockCount = safeMedStock.filter((m) => {
    const stock = typeof m.stock === 'number' ? m.stock : 0;
    const min = typeof m.stockMinimo === 'number' ? m.stockMinimo : 5;
    return stock <= min;
  }).length;

  return {
    averageWaitTimeMinutes: avgWait,
    admissionRatePercentage: admRate,
    totalMedicationsConsumed,
    medicationConsumption,
    totalPatients: safePatients.length,
    urgenciasCount,
    admittedCount,
    dischargedCount,
    inConsultCount,
    waitingCount,
    triageDistribution,
    criticalStockCount,
    totalMedStockItems: safeMedStock.length,
  };
}
