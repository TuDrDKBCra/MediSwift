import { tenantService } from '../services/tenantService';
import {
  cleanFirestoreData,
  idbGetSetting,
  idbSetSetting,
  persistMultiLayerSetting,
} from '../services/persistentSettingsService';
import { doc, setDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';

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
    const deletedRaw = localStorage.getItem('hc_aseguradoras_deleted_ids');
    const deletedSet = new Set<string>();
    if (deletedRaw) {
      try {
        const parsedDel = JSON.parse(deletedRaw);
        if (Array.isArray(parsedDel)) {
          parsedDel.forEach((d) => deletedSet.add(String(d).toLowerCase().trim()));
        }
      } catch {}
    }

    const raw = localStorage.getItem(key) || localStorage.getItem(ASEGURADORAS_STORAGE_KEY);
    const set = new Set<string>();

    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        for (const item of parsed) {
          const s = String(item || '').trim();
          if (s && !deletedSet.has(s.toLowerCase())) set.add(s);
        }
      }
    }

    // Sincronización bidireccional inmediata con el catálogo de AcheSwift (hc_aseguradoras_cat)
    const acheRaw = localStorage.getItem('hc_aseguradoras_cat');
    if (acheRaw) {
      try {
        const acheParsed = JSON.parse(acheRaw);
        if (Array.isArray(acheParsed)) {
          for (const a of acheParsed) {
            if (!a) continue;
            const tId = a.tenantId;
            if (tId && tId !== 'all' && tId !== '*' && tId !== 'universal' && tId !== targetId) {
              continue; // Exclusiva de otra clínica
            }
            const idLow = String(a.id || '').toLowerCase().trim();
            const nom = String(a.alias || a.nombre || a.id || '').trim();
            if (nom && !deletedSet.has(idLow) && !deletedSet.has(nom.toLowerCase())) {
              set.add(nom);
            }
          }
        }
      } catch {}
    }

    if (set.size > 0) {
      return Array.from(set);
    }

    void idbGetSetting<string[]>(key).then((idbVal) => {
      if (Array.isArray(idbVal) && idbVal.length > 0) {
        try {
          const valid = idbVal.filter(x => !deletedSet.has(String(x).toLowerCase().trim()));
          localStorage.setItem(key, JSON.stringify(valid));
          window.dispatchEvent(new CustomEvent('mediswift_aseguradoras_changed', { detail: valid }));
        } catch {}
      }
    });
  } catch {
    /* fallback to defaults */
  }
  return ASEGURADORAS_DEFAULT.filter(a => {
    try {
      const d = JSON.parse(localStorage.getItem('hc_aseguradoras_deleted_ids') || '[]');
      return !d.map((x: string) => String(x).toLowerCase()).includes(a.toLowerCase());
    } catch {
      return true;
    }
  });
}

export function saveActiveAseguradoras(list: string[], tenantId?: string): void {
  const targetId = tenantId || tenantService.getActiveTenant().id;
  const key = `${ASEGURADORAS_STORAGE_KEY}:${targetId}`;
  try {
    const cleaned = Array.from(new Set(list.map((s) => String(s || '').trim()).filter(Boolean)));
    localStorage.setItem(key, JSON.stringify(cleaned));
    localStorage.setItem(ASEGURADORAS_STORAGE_KEY, JSON.stringify(cleaned));
    void idbSetSetting(key, cleaned);
    void persistMultiLayerSetting({
      localKey: key,
      firestoreDocId: `catalogs_aseguradoras_${targetId}`,
      value: { list: cleaned, tenantId: targetId },
    });

    // Sincronizar catálogo hacia AcheSwift en localStorage y Firestore settings/hc_aseguradoras_cat
    try {
      const acheRaw = localStorage.getItem('hc_aseguradoras_cat');
      const acheList: Array<any> = acheRaw ? JSON.parse(acheRaw) : [];
      const map = new Map<string, any>();
      if (Array.isArray(acheList)) {
        for (const item of acheList) {
          const k = String(item?.alias || item?.nombre || item?.id || '').toLowerCase().trim();
          if (k) map.set(k, item);
        }
      }

      const mergedAcheList = cleaned.map((name) => {
        const k = name.toLowerCase().trim();
        const existing = map.get(k);
        if (existing) return existing;
        const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '_');
        return {
          id: slug,
          nombre: name,
          alias: name,
          color: '#0284c7',
          isDefault: false,
          tenantId: targetId === 'mediswift-flagship' ? null : targetId,
          formatos: [{ id: `fmt_${slug}`, nombre: 'Informe médico' }],
        };
      });

      localStorage.setItem('hc_aseguradoras_cat', JSON.stringify(mergedAcheList));

      const delList = JSON.parse(localStorage.getItem('hc_aseguradoras_deleted_ids') || '[]');

      // Persistir en Firestore para AcheSwift y multi-terminales
      void setDoc(
        doc(db, 'settings', 'hc_aseguradoras_cat'),
        {
          list: mergedAcheList,
          insurers: mergedAcheList.map((a) => ({
            id: a.id,
            nombre: a.nombre,
            tenantId: a.tenantId || null,
            formatos: Array.isArray(a.formatos) && a.formatos.length > 0
              ? a.formatos
              : [{ id: `fmt_${a.id}`, nombre: 'Informe médico' }],
          })),
          deletedIds: delList,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ).catch(() => {});

      // Notificar a AcheSwift vía BroadcastChannel
      try {
        if (typeof BroadcastChannel !== 'undefined') {
          const bc = new BroadcastChannel('ache_swift_channel');
          bc.postMessage({ type: 'ACHE_SWIFT_ASEGURADORAS_UPDATED', list: mergedAcheList, deletedIds: delList });
        }
      } catch {}
    } catch {}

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

export function removeActiveAseguradora(nombre: string, tenantId?: string): string[] {
  const targetId = tenantId || tenantService.getActiveTenant().id;
  const current = getActiveAseguradoras(targetId);
  const trimmed = nombre.trim();
  const slug = trimmed.toLowerCase().replace(/[^a-z0-9]/g, '_');
  const filtered = current.filter((c) => c.toLowerCase() !== trimmed.toLowerCase());

  try {
    const deletedRaw = localStorage.getItem('hc_aseguradoras_deleted_ids');
    const delList: string[] = deletedRaw ? JSON.parse(deletedRaw) : [];
    if (!delList.includes(slug)) delList.push(slug);
    if (!delList.includes(trimmed.toLowerCase())) delList.push(trimmed.toLowerCase());
    localStorage.setItem('hc_aseguradoras_deleted_ids', JSON.stringify(delList));
  } catch {}

  saveActiveAseguradoras(filtered, targetId);
  return filtered;
}

// Suscripción reactiva global en tiempo real para catálogos de aseguradoras compartidos
if (typeof window !== 'undefined') {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel('ache_swift_channel');
      bc.onmessage = (ev) => {
        if (ev?.data?.type === 'ACHE_SWIFT_ASEGURADORAS_UPDATED') {
          const list = ev.data.list;
          const deletedIds = ev.data.deletedIds;
          if (Array.isArray(deletedIds)) {
            try {
              const curDel = JSON.parse(localStorage.getItem('hc_aseguradoras_deleted_ids') || '[]');
              const merged = Array.from(new Set([...curDel, ...deletedIds]));
              localStorage.setItem('hc_aseguradoras_deleted_ids', JSON.stringify(merged));
            } catch {}
          }
          if (Array.isArray(list)) {
            try {
              localStorage.setItem('hc_aseguradoras_cat', JSON.stringify(list));
              window.dispatchEvent(new CustomEvent('mediswift_aseguradoras_changed', { detail: list }));
            } catch {}
          }
        }
      };
    }
  } catch {}

  try {
    onSnapshot(doc(db, 'settings', 'hc_aseguradoras_cat'), (snap) => {
      try {
        if (!snap.exists()) return;
        const data = snap.data();
        if (Array.isArray(data?.deletedIds)) {
          const curDel = JSON.parse(localStorage.getItem('hc_aseguradoras_deleted_ids') || '[]');
          const merged = Array.from(new Set([...curDel, ...data.deletedIds]));
          localStorage.setItem('hc_aseguradoras_deleted_ids', JSON.stringify(merged));
        }
        if (Array.isArray(data?.list)) {
          localStorage.setItem('hc_aseguradoras_cat', JSON.stringify(data.list));
          window.dispatchEvent(new CustomEvent('mediswift_aseguradoras_changed', { detail: data.list }));
        }
      } catch {}
    }, () => {});
  } catch {}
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





