import { tenantService } from '../services/tenantService';
import {
  cleanFirestoreData,
  idbGetSetting,
  idbSetSetting,
  persistMultiLayerSetting,
} from '../services/persistentSettingsService';

export const ESTUDIOS_LAB = [
  'Biometría Hemática',
  'Química Sanguínea 6 elementos',
  'Tiempos de Coagulación',
  'Grupo y Rh',
  'EGO',
  'Troponinas',
  'Gasometría Arterial',
] as const;

export const ESTUDIOS_IMAGEN = [
  'Rx Columna Cervical',
  'Rx Tórax',
  'Rx Pelvis',
  'Rx Miembro Superior',
  'Rx Miembro Inferior',
  'TAC Cráneo',
  'TAC Tórax',
  'USG FAST',
  'USG Abdominal',
] as const;

/** Especialidades nativas activas por defecto en el formato de AcheSwift */
export const ESPECIALIDADES_ACTIVAS_DEFAULT: string[] = [
  'Cirugía General',
  'Traumatología y Ortopedia',
  'Medicina Interna',
  'Ginecología y Obstetricia',
  'Cardiología',
  'Pediatría',
  'Terapia Intensiva (UCI)',
  'Nutrición Clínica',
  'Psicología Clínica',
];

export interface EspecialidadItem {
  id: string;
  nombre: string;
  categoria: 'clinica' | 'quirurgica' | 'pediatria_materno' | 'criticos_apoyo';
  descripcion?: string;
}

/** Catálogo exhaustivo de especialidades y subespecialidades hospitalarias */
export const ESPECIALIDADES_CATALOGO_COMPLETO: EspecialidadItem[] = [
  // Especialidades Clínicas
  { id: 'med_interna', nombre: 'Medicina Interna', categoria: 'clinica' },
  { id: 'cardiologia', nombre: 'Cardiología', categoria: 'clinica' },
  { id: 'neumologia', nombre: 'Neumología', categoria: 'clinica' },
  { id: 'nefrologia', nombre: 'Nefrología', categoria: 'clinica' },
  { id: 'gastroenterologia', nombre: 'Gastroenterología', categoria: 'clinica' },
  { id: 'neurologia', nombre: 'Neurología', categoria: 'clinica' },
  { id: 'endocrinologia', nombre: 'Endocrinología', categoria: 'clinica' },
  { id: 'reumatologia', nombre: 'Reumatología', categoria: 'clinica' },
  { id: 'infectologia', nombre: 'Infectología', categoria: 'clinica' },
  { id: 'hematologia', nombre: 'Hematología', categoria: 'clinica' },
  { id: 'oncologia_med', nombre: 'Oncología Médica', categoria: 'clinica' },
  { id: 'dermatologia', nombre: 'Dermatología', categoria: 'clinica' },
  { id: 'psiquiatria', nombre: 'Psiquiatría', categoria: 'clinica' },
  { id: 'geriatria', nombre: 'Geriatría', categoria: 'clinica' },

  // Especialidades Quirúrgicas
  { id: 'cirugia_gral', nombre: 'Cirugía General', categoria: 'quirurgica' },
  { id: 'traumatologia', nombre: 'Traumatología y Ortopedia', categoria: 'quirurgica' },
  { id: 'neurocirugia', nombre: 'Neurocirugía', categoria: 'quirurgica' },
  { id: 'urologia', nombre: 'Urología', categoria: 'quirurgica' },
  { id: 'cirugia_plastica', nombre: 'Cirugía Plástica y Reconstructiva', categoria: 'quirurgica' },
  { id: 'angiologia', nombre: 'Angiología y Cirugía Vascular', categoria: 'quirurgica' },
  { id: 'oftalmologia', nombre: 'Oftalmología', categoria: 'quirurgica' },
  { id: 'otorrino', nombre: 'Otorrinolaringología', categoria: 'quirurgica' },
  { id: 'cirugia_onco', nombre: 'Cirugía Oncológica', categoria: 'quirurgica' },
  { id: 'coloproctologia', nombre: 'Coloproctología', categoria: 'quirurgica' },
  { id: 'cirugia_cardio', nombre: 'Cirugía Cardiovascular', categoria: 'quirurgica' },

  // Pediatría y Materno-Infantil
  { id: 'pediatria', nombre: 'Pediatría', categoria: 'pediatria_materno' },
  { id: 'neonatologia', nombre: 'Neonatología', categoria: 'pediatria_materno' },
  { id: 'cirugia_ped', nombre: 'Cirugía Pediátrica', categoria: 'pediatria_materno' },
  { id: 'terapia_ped', nombre: 'Terapia Intensiva Pediátrica', categoria: 'pediatria_materno' },
  { id: 'ginecologia_obs', nombre: 'Ginecología y Obstetricia', categoria: 'pediatria_materno' },
  { id: 'materno_fetal', nombre: 'Medicina Materno-Fetal', categoria: 'pediatria_materno' },
  { id: 'reproduccion', nombre: 'Biología de la Reproducción', categoria: 'pediatria_materno' },

  // Servicios de Apoyo y Críticos
  { id: 'uci', nombre: 'Terapia Intensiva (UCI)', categoria: 'criticos_apoyo' },
  { id: 'urgencias', nombre: 'Urgencias Médicas', categoria: 'criticos_apoyo' },
  { id: 'anestesiologia', nombre: 'Anestesiología', categoria: 'criticos_apoyo' },
  { id: 'nutricion', nombre: 'Nutrición Clínica', categoria: 'criticos_apoyo' },
  { id: 'psicologia', nombre: 'Psicología Clínica', categoria: 'criticos_apoyo' },
  { id: 'rehabilitacion', nombre: 'Medicina Física y Rehabilitación', categoria: 'criticos_apoyo' },
  { id: 'inhaloterapia', nombre: 'Inhaloterapia', categoria: 'criticos_apoyo' },
  { id: 'trabajo_social', nombre: 'Trabajo Social', categoria: 'criticos_apoyo' },
  { id: 'paliativos', nombre: 'Algología y Cuidados Paliativos', categoria: 'criticos_apoyo' },
];

const ESPECIALIDADES_STORAGE_KEY = 'mediswift_especialidades_activas_v1';

export function getActiveEspecialidades(tenantId?: string): string[] {
  const targetId = tenantId || tenantService.getActiveTenant().id;
  const key = `${ESPECIALIDADES_STORAGE_KEY}:${targetId}`;
  try {
    const raw = localStorage.getItem(key) || localStorage.getItem(ESPECIALIDADES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } else {
      void idbGetSetting<string[]>(key).then((idbVal) => {
        if (Array.isArray(idbVal) && idbVal.length > 0) {
          try {
            localStorage.setItem(key, JSON.stringify(idbVal));
            window.dispatchEvent(new CustomEvent('mediswift_especialidades_changed', { detail: idbVal }));
          } catch {}
        }
      });
    }
  } catch {
    /* fallback to defaults */
  }
  return [...ESPECIALIDADES_ACTIVAS_DEFAULT];
}

export function saveActiveEspecialidades(list: string[], tenantId?: string): void {
  const targetId = tenantId || tenantService.getActiveTenant().id;
  const key = `${ESPECIALIDADES_STORAGE_KEY}:${targetId}`;
  try {
    const cleaned = cleanFirestoreData(list);
    localStorage.setItem(key, JSON.stringify(cleaned));
    localStorage.setItem(ESPECIALIDADES_STORAGE_KEY, JSON.stringify(cleaned));
    void idbSetSetting(key, cleaned);
    void persistMultiLayerSetting({
      localKey: key,
      firestoreDocId: `catalogs_especialidades_${targetId}`,
      value: { list: cleaned, tenantId: targetId },
    });
    window.dispatchEvent(new CustomEvent('mediswift_especialidades_changed', { detail: cleaned }));
  } catch {
    /* ignore storage quota */
  }
}

/** Especialidades compatibles hacia atrás */
export const ESPECIALIDADES = ESPECIALIDADES_ACTIVAS_DEFAULT;

const ASEGURADORAS_STORAGE_KEY = 'mediswift_aseguradoras_activas_v1';

export const ASEGURADORAS_DEFAULT = [
  'Particular',
  'Quálitas',
  'Chubb',
  'General de Seguros',
  'Convenio Láser',
  'Convenio Farms LLC',
  'MAPFRE',
  'Consultas privadas',
] as const;

export function getActiveAseguradoras(tenantId?: string): string[] {
  const targetId = tenantId || tenantService.getActiveTenant().id;
  const key = `${ASEGURADORAS_STORAGE_KEY}:${targetId}`;
  try {
    const raw = localStorage.getItem(key) || localStorage.getItem(ASEGURADORAS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const cleaned = parsed.filter((item) => {
          const s = String(item).toLowerCase().trim();
          return (
            s !== 'quálitas salud' &&
            s !== 'qualitas salud' &&
            s !== 'axa' &&
            s !== 'axa seguros' &&
            s !== 'banorte' &&
            s !== 'seguros banorte' &&
            s !== 'metlife' &&
            s !== 'gnp' &&
            s !== 'gnp seguros' &&
            s !== 'seguros monterrey' &&
            s !== 'monterrey' &&
            s !== 'inbursa' &&
            s !== 'seguros inbursa'
          );
        });
        if (cleaned.length !== parsed.length) {
          try {
            localStorage.setItem(key, JSON.stringify(cleaned));
            localStorage.setItem(ASEGURADORAS_STORAGE_KEY, JSON.stringify(cleaned));
          } catch {}
        }
        return cleaned;
      }
    } else {
      void idbGetSetting<string[]>(key).then((idbVal) => {
        if (Array.isArray(idbVal) && idbVal.length > 0) {
          try {
            localStorage.setItem(key, JSON.stringify(idbVal));
            window.dispatchEvent(new CustomEvent('mediswift_aseguradoras_changed', { detail: idbVal }));
          } catch {}
        }
      });
    }
  } catch {
    /* fallback to defaults */
  }
  return [...ASEGURADORAS_DEFAULT];
}

export function saveActiveAseguradoras(list: string[], tenantId?: string): void {
  const targetId = tenantId || tenantService.getActiveTenant().id;
  const key = `${ASEGURADORAS_STORAGE_KEY}:${targetId}`;
  try {
    const cleaned = list.filter((item) => {
      const s = String(item).toLowerCase().trim();
      return (
        s !== 'quálitas salud' &&
        s !== 'qualitas salud' &&
        s !== 'axa' &&
        s !== 'axa seguros' &&
        s !== 'banorte' &&
        s !== 'seguros banorte' &&
        s !== 'metlife' &&
        s !== 'gnp' &&
        s !== 'gnp seguros' &&
        s !== 'seguros monterrey' &&
        s !== 'monterrey' &&
        s !== 'inbursa' &&
        s !== 'seguros inbursa'
      );
    });
    localStorage.setItem(key, JSON.stringify(cleaned));
    localStorage.setItem(ASEGURADORAS_STORAGE_KEY, JSON.stringify(cleaned));
    void idbSetSetting(key, cleaned);
    void persistMultiLayerSetting({
      localKey: key,
      firestoreDocId: `catalogs_aseguradoras_${targetId}`,
      value: { list: cleaned, tenantId: targetId },
    });
    window.dispatchEvent(new CustomEvent('mediswift_aseguradoras_changed', { detail: cleaned }));
  } catch {
    /* ignore storage quota */
  }
}

export function addActiveAseguradora(nombre: string, tenantId?: string): string[] {
  const targetId = tenantId || tenantService.getActiveTenant().id;
  const current = getActiveAseguradoras(targetId);
  const trimmed = nombre.trim();
  if (!trimmed) return current;
  if (!current.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
    const next = [...current, trimmed];
    saveActiveAseguradoras(next, targetId);
    return next;
  }
  return current;
}

/** Aseguradoras / convenios activos en el hospital */
export const ASEGURADORAS = ASEGURADORAS_DEFAULT;

export const ESTADOS_PACIENTE = [
  'Todos',
  'Registrado',
  'Pendiente de autorización',
  'En toma de signos vitales',
  'En consulta',
  'En espera de medicamentos',
  'En sala de espera',
  'Hospitalizado',
  'Ambulatorio',
  'Alta',
] as const;

/** Grupo visual del menú lateral del paciente (expediente clínico médico puro). */
export type HisModuleGroup = 'clinica';

export const HIS_MODULE_GROUPS: {
  id: HisModuleGroup;
  label: string;
  hint: string;
}[] = [
  {
    id: 'clinica',
    label: 'Atención Médica',
    hint: 'Signos vitales, historia clínica, solicitudes (con consentimiento), receta y resumen clínico',
  },
];

export const MODULOS_HIS = [
  { id: 'hub', label: 'Portada', iconKey: 'hub', group: 'clinica' as const, shortcut: '1' },
  { id: 'nota', label: 'Expediente clínico', iconKey: 'nota', group: 'clinica' as const, shortcut: '2' },
  { id: 'resultados', label: 'Resultados (PACS/LIS)', iconKey: 'resultados', group: 'clinica' as const, shortcut: '3' },

] as const;

export type SegurosSubTab = 'cobranza' | 'informes' | 'tarifario' | 'plantillas';

export const MODULOS_SEGUROS = [
  { id: 'cobranza' as const, label: 'Cobranza', iconKey: 'finanzas' },
  { id: 'informes' as const, label: 'Informes', iconKey: 'informe' },
  { id: 'tarifario' as const, label: 'Tarifario', iconKey: 'tarifario' },
  /** Motor de mapeo de aseguradoras: solo para roles con `view` del motor (coordinadora_seguros, administradora). */
  { id: 'plantillas' as const, label: 'Plantillas', iconKey: 'informe' },
] as const;





