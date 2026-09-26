import type { AppSection } from './navigation';
import type { ClinicalTabId, UserRole } from '../types/auth';
import {
  getAllowedSections as getSections,
  getAllowedTabs as getTabs,
  ROLE_LABELS as LABELS,
} from './permissions';

export const ROLE_LABELS = LABELS;

export function getAllowedSections(role: UserRole): AppSection[] {
  return getSections(role);
}

export function getAllowedTabs(role: UserRole): ClinicalTabId[] {
  return getTabs(role);
}

export const ROLE_CONFIG_SUMMARY: Record<UserRole, string> = {
  recepcionista:
    'Registra ingresos, actualiza estado de cola y consulta pacientes. No captura nota clínica.',
  enfermeria: 'Signos vitales, solicitudes y apoyo en recetas. Cambia estado del paciente.',
  medico: 'Nota médica, recetas, solicitudes, expediente y reportes.',
  cirujano: 'Nota y solicitudes; lectura de signos y expediente.',
  especialista: 'Nota y solicitudes de su área; lectura de signos y expediente.',
  farmacia: 'Inventario, solicitudes de medicamentos y consulta de recetas.',
  laboratorio: 'Acceso a solicitudes de laboratorio para capturar resultados y anexos.',
  imagenologia: 'Acceso a solicitudes de imagenología para capturar resultados y anexos.',
  coordinadora_seguros:
    'Cobranza (finanzas), informe de aseguradora (PDF siniestro) y seguimiento de autorizaciones. La HC clínica la captura el médico.',
  administradora: 'Acceso total: usuarios, apariencia, configuración, clínica, cobranza e informes.',
  director: 'Supervisión amplia (clínica, cobranza e informes) sin gestión de usuarios.',
};
