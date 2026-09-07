import type { Patient, SignosVitales, Solicitudes, Finanzas } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';

function hasText(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value).length > 0;
  if (Array.isArray(value)) return value.some(hasText);
  if (value && typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).some(hasText);
  }
  return false;
}

export function hasSignosData(signos?: SignosVitales): boolean {
  if (!signos) return false;
  return Object.values(signos).some((v) => hasText(String(v ?? '')));
}

export function hasNotaData(historia?: NotaMedicaNom004, legacy?: string): boolean {
  if (historia && Object.values(historia).some((v) => hasText(v))) return true;
  return hasText(legacy);
}

export function hasSolicitudesData(solicitudes?: Solicitudes): boolean {
  if (!solicitudes) return false;
  return hasText(solicitudes.lab) || hasText(solicitudes.imaging) || hasText(solicitudes.especialidad)
    || hasText(solicitudes.labNotas) || hasText(solicitudes.imagingNotas);
}

export function hasRecetaData(receta?: Patient['receta']): boolean {
  if (!receta) return false;
  if (typeof receta === 'string') return hasText(receta);
  return receta.length > 0;
}

export function hasFinanzasData(finanzas?: Finanzas): boolean {
  if (!finanzas) return false;
  return (
    finanzas.montoInicial > 0
    || hasText(finanzas.numeroAutorizacion)
    || finanzas.estadoTramite !== 'En revisión'
    || (finanzas.cargos?.length ?? 0) > 0
    || (finanzas.abonos?.length ?? 0) > 0
  );
}