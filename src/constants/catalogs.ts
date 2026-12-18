import { tenantService } from '../services/tenantService';
import {
  cleanFirestoreData,
  idbGetSetting,
  idbSetSetting,
  persistMultiLayerSetting,
} from '../services/persistentSettingsService';
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { auth } from '../lib/firebase';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { getAcheSwiftBridge } from '../lib/acheSwiftFirebase';
import type { FormatTemplate, InsurerConfig } from '../types/settings';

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
          } catch {
  /* ignore */
}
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
const HC_ASEGURADORAS_KEY = 'hc_aseguradoras_cat';
const HC_ASEGURADORAS_DELETED_KEY = 'hc_aseguradoras_deleted_ids';
const HC_ASEGURADORAS_META_KEY = 'hc_aseguradoras_cloud_meta_v1';
const HC_ASEGURADORAS_TS_KEY = 'hc_aseguradoras_updated_at_ms_v1';

export interface CanonicalInsurerEntry {
  id: string;
  nombre: string;
  alias?: string;
  previousAliases?: string[];
  color?: string;
  isDefault?: boolean;
  tenantId?: string | null;
  clinicPrivate?: boolean;
  formatos?: FormatTemplate[];
  tplMeta?: Record<string, unknown>;
}

export const ACHE_SWIFT_CANONICAL_DEFAULT_ENTRIES: readonly CanonicalInsurerEntry[] = [
  { id: 'particular', nombre: 'Particular', alias: 'Particular', color: '#64748b', isDefault: true },
  { id: 'qualitas', nombre: 'Quálitas Compañía de Seguros', alias: 'Quálitas', color: '#0284c7', isDefault: true },
  { id: 'chubb', nombre: 'CHUBB Seguros México', alias: 'CHUBB', color: '#2563eb', isDefault: true },
  { id: 'general_seguros', nombre: 'General de Seguros', alias: 'General de Seguros', color: '#0d9488', isDefault: true },
  { id: 'convenio_laser', nombre: 'Convenio Láser', alias: 'Convenio Láser', color: '#5c0000', isDefault: true },
  { id: 'convenio_farms', nombre: 'Convenio Farms LLC', alias: 'Convenio Farms LLC', color: '#16a34a', isDefault: true },
  { id: 'mapfre', nombre: 'Mapfre México', alias: 'Mapfre', color: '#b91c1c', isDefault: true },
  {
    id: 'aseg_chubb_siam_3975',
    nombre: 'CHUBB/SIAM',
    alias: 'CHUBB_SIAM',
    color: '#ffd900',
    isDefault: false,
    tplMeta: { name: 'AUTOS INFORME MEDICO CHUBB 2026 editable.pdf', updatedAt: '10/11/2026', size: 66720 },
  },
  {
    id: 'aseg_pemex_6063',
    nombre: 'PEMEX_AMHI',
    alias: 'PEMEX',
    color: '#007523',
    isDefault: false,
    tplMeta: { size: 736782, name: 'pemex_informe.pdf', acroFieldCount: 79, updatedAt: '11/11/2026' },
    formatos: [
      {
        id: 'fmt_aseg_pemex_6063',
        nombre: 'FORMATO INFORME MÉDICO AMHI_261008_122812',
        pdfFileName: 'pemex_informe.pdf',
      },
    ],
  },
];

export const ASEGURADORAS_DEFAULT = [
  'Particular',
  'Quálitas',
  'CHUBB',
  'General de Seguros',
  'Convenio Láser',
  'Convenio Farms LLC',
  'Mapfre',
  'CHUBB_SIAM',
  'PEMEX',
] as const;

export function normalizeInsurerLookup(raw?: string | null): string {
  return String(raw ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_/-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getInsurerDisplayLabel(entry: Pick<CanonicalInsurerEntry, 'id' | 'nombre' | 'alias'>): string {
  return String(entry.alias || entry.nombre || entry.id || '').trim();
}

function readDeletedIdsStorage(): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HC_ASEGURADORAS_DELETED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? Array.from(new Set(parsed.map((x) => String(x || '').trim()).filter(Boolean))) : [];
  } catch {
    return [];
  }
}

function writeDeletedIdsStorage(ids: string[]): string[] {
  const unique = Array.from(new Set(ids.map((x) => String(x || '').trim()).filter(Boolean)));
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(HC_ASEGURADORAS_DELETED_KEY, JSON.stringify(unique));
    } catch {
  /* ignore */
}
  }
  return unique;
}

function getEffectiveDeletedIdSet(explicitDeleted?: string[]): Set<string> {
  const src = explicitDeleted ?? readDeletedIdsStorage();
  const out = new Set<string>();
  for (const d of src) {
    const low = String(d || '').toLowerCase().trim();
    const norm = normalizeInsurerLookup(d);
    if (low) out.add(low);
    if (norm) out.add(norm);
  }
  return out;
}

function isEntryDeleted(entry: { id?: string; nombre?: string; alias?: string }, deletedSet: Set<string>): boolean {
  const candidates = [
    String(entry.id || '').toLowerCase().trim(),
    normalizeInsurerLookup(entry.id),
    normalizeInsurerLookup(entry.alias),
    normalizeInsurerLookup(entry.nombre),
  ].filter(Boolean);
  return candidates.some((c) => deletedSet.has(c));
}

function sanitizeTenantScope(rawItem: Record<string, unknown>): string | null {
  // Las versiones previas marcaban tenantId='medicaciudad' en todas las aseguradoras globales.
  // Sólo conservamos tenantId si está marcado explícitamente como privado de clínica.
  if (rawItem.clinicPrivate === true && typeof rawItem.tenantId === 'string' && rawItem.tenantId.trim()) {
    return rawItem.tenantId.trim();
  }
  return null;
}

export function isPollutedLegacyInsurerPayload(data: Record<string, unknown> | null | undefined): boolean {
  if (!data || typeof data !== 'object') return false;
  if (data.canonicalSyncV2 === true) return false;
  const list = Array.isArray(data.list) ? (data.list as Array<Record<string, unknown>>) : [];
  if (list.length === 0) return false;
  const ids = new Set(list.map((a) => String(a?.id || '').trim()));
  const allMedicaciudad = list.every((a) => String(a?.tenantId || '').trim() === 'medicaciudad');
  const hasCorruptSlug = ids.has('qu_litas') || ids.has('convenio_l_ser') || ids.has('convenio_farms_llc');
  const legacyMsDevice = data.deviceId === 'd_mtd53u48_gcc259sw' && data.canonicalSyncV2 !== true;
  if (allMedicaciudad || hasCorruptSlug || legacyMsDevice) {
    return true;
  }
  return false;
}

function isCorruptLocalList(list: Array<Record<string, unknown>>): boolean {
  if (!Array.isArray(list) || list.length === 0) return false;
  const ids = new Set(list.map((a) => String(a?.id || '').trim()));
  if (ids.has('qu_litas') || ids.has('convenio_l_ser') || ids.has('convenio_farms_llc')) return true;
  if (list.every((a) => String(a?.tenantId || '').trim() === 'medicaciudad' && a?.clinicPrivate !== true)) {
    return true;
  }
  return false;
}

function extractCloudUpdatedAtMs(data: Record<string, unknown> | null | undefined): number {
  if (!data) return 0;
  if (typeof data.updatedAtMs === 'number' && Number.isFinite(data.updatedAtMs)) return data.updatedAtMs;
  const raw = data.updatedAt as { toMillis?: () => number; seconds?: number } | string | number | undefined;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (raw && typeof raw === 'object') {
    if (typeof raw.toMillis === 'function') return raw.toMillis();
    if (typeof raw.seconds === 'number') return raw.seconds * 1000;
  }
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

export function mergeCanonicalInsurerEntries(
  rawList: unknown,
  rawInsurers?: unknown,
  deletedIds?: string[],
): CanonicalInsurerEntry[] {
  const deletedSet = getEffectiveDeletedIdSet(deletedIds);
  const insurersById = new Map<string, Record<string, unknown>>();
  if (Array.isArray(rawInsurers)) {
    for (const row of rawInsurers) {
      if (!row || typeof row !== 'object') continue;
      const r = row as Record<string, unknown>;
      const id = String(r.id || '').trim();
      if (id) insurersById.set(id, r);
    }
  }

  const listArr = Array.isArray(rawList) && rawList.length > 0
    ? (rawList as Array<Record<string, unknown>>)
    : Array.isArray(rawInsurers)
      ? (rawInsurers as Array<Record<string, unknown>>)
      : [];

  const result: CanonicalInsurerEntry[] = [];
  const seenIds = new Set<string>();
  const seenLookup = new Set<string>();

  for (const row of listArr) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const id = String(r.id || '').trim();
    const nombre = String(r.nombre || r.alias || id).trim();
    const alias = String(r.alias || r.nombre || id).trim();
    if (!id || !nombre) continue;

    const meta = insurersById.get(id);
    const mergedFormatos =
      Array.isArray(r.formatos) && r.formatos.length > 0
        ? (r.formatos as FormatTemplate[])
        : Array.isArray(meta?.formatos) && (meta.formatos as unknown[]).length > 0
          ? (meta.formatos as FormatTemplate[])
          : undefined;

    const previousAliases = Array.isArray(r.previousAliases)
      ? Array.from(new Set(r.previousAliases.map((p) => String(p || '').trim()).filter(Boolean)))
      : undefined;

    const entry: CanonicalInsurerEntry = {
      id,
      nombre,
      alias,
      ...(previousAliases && previousAliases.length > 0 ? { previousAliases } : {}),
      color: typeof r.color === 'string' ? r.color : '#0284c7',
      isDefault: typeof r.isDefault === 'boolean' ? r.isDefault : false,
      tenantId: sanitizeTenantScope(r),
      ...(r.clinicPrivate === true ? { clinicPrivate: true } : {}),
      ...(mergedFormatos ? { formatos: mergedFormatos } : {}),
      ...(r.tplMeta && typeof r.tplMeta === 'object' ? { tplMeta: r.tplMeta as Record<string, unknown> } : {}),
    };

    if (isEntryDeleted(entry, deletedSet)) continue;
    const lookupKey = normalizeInsurerLookup(getInsurerDisplayLabel(entry));
    if (seenIds.has(id) || (lookupKey && seenLookup.has(lookupKey))) continue;
    seenIds.add(id);
    if (lookupKey) seenLookup.add(lookupKey);
    result.push(entry);
  }

  return result;
}

const LEGACY_INSURER_ALIASES: Record<string, string[]> = {
  particular: ['particular', 'sin seguro', 'ninguna', 'sin aseguradora'],
  qualitas: ['qualitas', 'qu litas', 'qu_litas', 'qualitas compania de seguros', 'qualitas seguros', 'qualitas salud', 'aseg qualitas salud'],
  chubb: ['chubb', 'chubb seguros', 'chubb seguros mexico'],
  general_seguros: ['general seguros', 'general de seguros', 'aseg general de seguros'],
  convenio_laser: ['convenio laser', 'convenio l ser', 'aseg laser'],
  convenio_farms: ['convenio farms', 'convenio farms llc', 'farms llc'],
  mapfre: ['mapfre', 'mapfre mexico', 'mapfre seguros'],
  aseg_chubb_siam_3975: ['aseg chubb siam 3975', 'chubb siam', 'chubb/siam'],
  aseg_pemex_6063: ['aseg pemex 6063', 'pemex', 'pemex amhi', 'aseg pemex 8076'],
};

export function findCanonicalInsurerEntry(
  rawOrName?: string | null,
  catalog?: readonly CanonicalInsurerEntry[],
): CanonicalInsurerEntry | undefined {
  const raw = String(rawOrName ?? '').trim();
  if (!raw) return undefined;
  const list = catalog ?? getAcheSwiftInsurerCatalog();

  // 1. Coincidencia exacta por id
  const byExactId = list.find((e) => e.id === raw || e.id.toLowerCase() === raw.toLowerCase());
  if (byExactId) return byExactId;

  // 2. Coincidencia normalizada exacta por id, alias o nombre
  const norm = normalizeInsurerLookup(raw);
  if (!norm) return undefined;
  const byExactNorm = list.find(
    (e) =>
      normalizeInsurerLookup(e.id) === norm ||
      normalizeInsurerLookup(e.alias) === norm ||
      normalizeInsurerLookup(e.nombre) === norm,
  );
  if (byExactNorm) return byExactNorm;

  // 2b. Alias anteriores conservados al renombrar aseguradoras
  const byPrevAlias = list.find(
    (e) => Array.isArray(e.previousAliases) && e.previousAliases.some((pa) => normalizeInsurerLookup(pa) === norm),
  );
  if (byPrevAlias) return byPrevAlias;

  // 3. Coincidencia por equivalentes conocidos (sin mezclar CHUBB vs CHUBB_SIAM)
  for (const [canonId, keys] of Object.entries(LEGACY_INSURER_ALIASES)) {
    if (keys.includes(norm)) {
      const target = list.find(
        (e) => e.id === canonId || keys.includes(normalizeInsurerLookup(e.alias || e.nombre || e.id)),
      );
      if (target) return target;
    }
  }

  return undefined;
}

export function getAcheSwiftInsurerCatalog(tenantId?: string): CanonicalInsurerEntry[] {
  const targetId = tenantId || tenantService.getActiveTenant().id;
  const deletedSet = getEffectiveDeletedIdSet();

  const filterForTenant = (entries: CanonicalInsurerEntry[]) =>
    entries.filter((entry) => {
      if (isEntryDeleted(entry, deletedSet)) return false;
      if (!entry.clinicPrivate || !entry.tenantId) return true;
      return entry.tenantId === 'all' || entry.tenantId === '*' || entry.tenantId === targetId;
    });

  if (typeof localStorage !== 'undefined') {
    try {
      const acheRaw = localStorage.getItem(HC_ASEGURADORAS_KEY);
      if (acheRaw) {
        const parsed = JSON.parse(acheRaw) as Array<Record<string, unknown>>;
        if (Array.isArray(parsed) && parsed.length > 0 && !isCorruptLocalList(parsed)) {
          const merged = mergeCanonicalInsurerEntries(parsed, undefined, readDeletedIdsStorage());
          if (merged.length > 0) return filterForTenant(merged);
        }
      }
    } catch {
  /* ignore */
}
  }

  return filterForTenant(ACHE_SWIFT_CANONICAL_DEFAULT_ENTRIES.map((e) => ({ ...e })));
}

export function resolveSelectInsurerOptions(
  rawCurrentValue: string | null | undefined,
  catalog?: readonly CanonicalInsurerEntry[],
  mode: 'display' | 'id' = 'display',
): { value: string; options: Array<{ value: string; label: string }> } {
  const list = catalog ?? getAcheSwiftInsurerCatalog();
  const options = list.map((e) => ({
    value: mode === 'id' ? e.id : getInsurerDisplayLabel(e),
    label: getInsurerDisplayLabel(e),
  }));

  const raw = String(rawCurrentValue ?? '').trim();
  if (!raw) {
    return { value: '', options };
  }

  const matched = findCanonicalInsurerEntry(raw, list);
  if (matched) {
    return {
      value: mode === 'id' ? matched.id : getInsurerDisplayLabel(matched),
      options,
    };
  }

  // Preservar aseguradoras históricas o personalizadas creadas previamente sin volverlas "desconocidas"
  if (!options.some((o) => o.value === raw)) {
    options.push({ value: raw, label: raw });
  }
  return { value: raw, options };
}

export function isParticularInsurerRaw(raw?: string | null): boolean {
  const s = String(raw ?? '').trim();
  if (!s || /^[-—]+$/.test(s)) return true;
  return /^(consulta[_\s-]*(privada|externa)|particular|privad[ao]|sin[_\s-]*aseguradora|ningun[ao]?|n\/?a)$/i.test(s);
}

export function resolveInsurerDisplayName(
  rawOrId?: string | null,
  catalog?: readonly CanonicalInsurerEntry[],
): string {
  const raw = String(rawOrId ?? '').trim();
  if (!raw) return '';
  const list = catalog ?? getAcheSwiftInsurerCatalog();
  const matched = findCanonicalInsurerEntry(raw, list);
  if (matched) return getInsurerDisplayLabel(matched);
  if (isParticularInsurerRaw(raw)) {
    const partEntry = findCanonicalInsurerEntry('particular', list);
    return partEntry ? getInsurerDisplayLabel(partEntry) : 'Particular';
  }
  return raw;
}

export function getActiveAseguradoras(tenantId?: string): string[] {
  return getAcheSwiftInsurerCatalog(tenantId).map((entry) => getInsurerDisplayLabel(entry));
}

function buildInsurerIdFromName(name: string, existing: readonly CanonicalInsurerEntry[]): string {
  const norm = normalizeInsurerLookup(name).replace(/\s+/g, '_');
  const rand = Math.floor(1000 + Math.random() * 9000);
  const candidate = `aseg_${norm || 'custom'}_${rand}`;
  if (!existing.some((e) => e.id === candidate)) return candidate;
  return `aseg_${norm || 'custom'}_${Date.now().toString(36)}`;
}

function mapEntriesToCloudPayload(entries: CanonicalInsurerEntry[], deletedIds: string[], updatedAtMs: number) {
  const insurers: InsurerConfig[] = entries.map((e) => ({
    id: e.id,
    nombre: getInsurerDisplayLabel(e),
    formatos:
      Array.isArray(e.formatos) && e.formatos.length > 0
        ? e.formatos
        : [{ id: `fmt_${e.id}`, nombre: 'Informe médico' }],
  }));
  const list = entries.map((e) => ({
    id: e.id,
    nombre: e.nombre || getInsurerDisplayLabel(e),
    alias: getInsurerDisplayLabel(e),
    ...(Array.isArray(e.previousAliases) && e.previousAliases.length > 0 ? { previousAliases: e.previousAliases } : {}),
    color: e.color || '#0284c7',
    isDefault: Boolean(e.isDefault),
    tenantId: e.clinicPrivate && e.tenantId ? e.tenantId : null,
    ...(e.clinicPrivate ? { clinicPrivate: true } : {}),
    ...(e.tplMeta ? { tplMeta: e.tplMeta } : {}),
    ...(Array.isArray(e.formatos) && e.formatos.length > 0 ? { formatos: e.formatos } : {}),
  }));
  return {
    list,
    insurers,
    deletedIds,
    seeded: true,
    canonicalSyncV2: true,
    updatedAtMs,
    syncedFrom: 'medi-swift',
    app: 'ache-swift',
  };
}

function cacheInsurerCatalogLocally(
  entries: CanonicalInsurerEntry[],
  deletedIds: string[],
  targetTenantId?: string,
  updatedAtMs?: number,
): void {
  const targetId = targetTenantId || tenantService.getActiveTenant().id;
  const labels = entries.map((e) => getInsurerDisplayLabel(e));
  if (typeof localStorage !== 'undefined') {
    try {
      const payloadList = entries.map((e) => ({
        id: e.id,
        nombre: e.nombre || getInsurerDisplayLabel(e),
        alias: getInsurerDisplayLabel(e),
        ...(Array.isArray(e.previousAliases) && e.previousAliases.length > 0 ? { previousAliases: e.previousAliases } : {}),
        color: e.color || '#0284c7',
        isDefault: Boolean(e.isDefault),
        tenantId: e.clinicPrivate && e.tenantId ? e.tenantId : null,
        ...(e.clinicPrivate ? { clinicPrivate: true } : {}),
        ...(e.tplMeta ? { tplMeta: e.tplMeta } : {}),
        ...(Array.isArray(e.formatos) && e.formatos.length > 0 ? { formatos: e.formatos } : {}),
      }));
      localStorage.setItem(HC_ASEGURADORAS_KEY, JSON.stringify(payloadList));
      writeDeletedIdsStorage(deletedIds);
      localStorage.setItem(`${ASEGURADORAS_STORAGE_KEY}:${targetId}`, JSON.stringify(labels));
      localStorage.setItem(ASEGURADORAS_STORAGE_KEY, JSON.stringify(labels));

      // Sincronizar metadata cloud para resolución rápida de plantillas PDF
      const metaMap: Record<string, { id: string; nombre: string; formatos: FormatTemplate[] }> = {};
      for (const e of entries) {
        metaMap[e.id] = {
          id: e.id,
          nombre: getInsurerDisplayLabel(e),
          formatos:
            Array.isArray(e.formatos) && e.formatos.length > 0
              ? e.formatos
              : [{ id: `fmt_${e.id}`, nombre: 'Informe médico' }],
        };
      }
      localStorage.setItem(HC_ASEGURADORAS_META_KEY, JSON.stringify(metaMap));
      if (updatedAtMs && updatedAtMs > 0) {
        localStorage.setItem(HC_ASEGURADORAS_TS_KEY, String(updatedAtMs));
      }
    } catch {
  /* ignore */
}
  }
  void idbSetSetting(`${ASEGURADORAS_STORAGE_KEY}:${targetId}`, labels);
}

let latestAcheSnapshotMs = 0;

export async function saveInsurerCatalogToBothClouds(
  entries: CanonicalInsurerEntry[],
  deletedIds?: string[],
  opts?: { tenantId?: string; skipLocalBroadcast?: boolean },
): Promise<CanonicalInsurerEntry[]> {
  const cleanDel = writeDeletedIdsStorage(deletedIds ?? readDeletedIdsStorage());
  const normalized = mergeCanonicalInsurerEntries(entries, undefined, cleanDel);
  const now = Date.now();
  latestAcheSnapshotMs = Math.max(latestAcheSnapshotMs, now);

  cacheInsurerCatalogLocally(normalized, cleanDel, opts?.tenantId, now);

  const cloudDoc = mapEntriesToCloudPayload(normalized, cleanDel, now);

  if (typeof window !== 'undefined' && !opts?.skipLocalBroadcast) {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('ache_swift_channel');
        bc.postMessage({
          type: 'ACHE_SWIFT_ASEGURADORAS_UPDATED',
          list: cloudDoc.list,
          insurers: cloudDoc.insurers,
          deletedIds: cleanDel,
          updatedAtMs: now,
          canonicalSyncV2: true,
        });
      }
    } catch {
  /* ignore */
}
    window.dispatchEvent(new CustomEvent('mediswift_aseguradoras_changed', { detail: cloudDoc.list }));
  }

  // Persistir en la fuente primaria (ache-swift) y reflejar en mediswift-hospital
  const writes: Promise<unknown>[] = [];
  writes.push(
    getAcheSwiftBridge()
      .then((bridge) => {
        if (!bridge?.db) return;
        return setDoc(
          doc(bridge.db, 'settings', 'hc_aseguradoras_cat'),
          cleanFirestoreData({ ...cloudDoc, updatedAt: serverTimestamp() }),
          { merge: false },
        );
      })
      .catch(() => {}),
  );

  if (auth.currentUser) {
    const settingsDb = tenantDatabaseBridge.getGlobalPlatformFirestore('settings');
    writes.push(
      setDoc(
        doc(settingsDb, 'settings', 'hc_aseguradoras_cat'),
        cleanFirestoreData({ ...cloudDoc, updatedAt: serverTimestamp() }),
        { merge: false },
      ).catch(() => {}),
    );
  }

  await Promise.allSettled(writes);
  return normalized;
}

export function saveActiveAseguradoras(list: string[], tenantId?: string): void {
  const targetId = tenantId || tenantService.getActiveTenant().id;
  try {
    const cleanedNames = Array.from(new Set(list.map((s) => String(s || '').trim()).filter(Boolean)));
    const existingCatalog = getAcheSwiftInsurerCatalog(targetId);

    const nextEntries: CanonicalInsurerEntry[] = [];
    const usedIds = new Set<string>();

    for (const name of cleanedNames) {
      const existing = findCanonicalInsurerEntry(name, existingCatalog)
        ?? findCanonicalInsurerEntry(name, ACHE_SWIFT_CANONICAL_DEFAULT_ENTRIES);
      if (existing && !usedIds.has(existing.id)) {
        usedIds.add(existing.id);
        nextEntries.push(existing);
      } else if (!existing) {
        const newId = buildInsurerIdFromName(name, [...existingCatalog, ...nextEntries]);
        if (!usedIds.has(newId)) {
          usedIds.add(newId);
          nextEntries.push({
            id: newId,
            nombre: name,
            alias: name,
            color: '#0284c7',
            isDefault: false,
            tenantId: null,
            formatos: [{ id: `fmt_${newId}`, nombre: 'Informe médico' }],
          });
        }
      }
    }

    const delList = readDeletedIdsStorage().filter(
      (delId) => !nextEntries.some((e) => e.id === delId || normalizeInsurerLookup(e.alias || e.nombre) === normalizeInsurerLookup(delId)),
    );

    const key = `${ASEGURADORAS_STORAGE_KEY}:${targetId}`;
    const labels = nextEntries.map((e) => getInsurerDisplayLabel(e));
    void persistMultiLayerSetting({
      localKey: key,
      firestoreDocId: `catalogs_aseguradoras_${targetId}`,
      value: { list: labels, tenantId: targetId },
    });

    void saveInsurerCatalogToBothClouds(nextEntries, delList, { tenantId: targetId });
  } catch {
    /* ignore storage quota */
  }
}

export function addActiveAseguradora(nombre: string, tenantId?: string): string[] {
  const targetId = tenantId || tenantService.getActiveTenant().id;
  const trimmed = nombre.trim();
  const currentCatalog = getAcheSwiftInsurerCatalog(targetId);
  if (!trimmed) return currentCatalog.map((e) => getInsurerDisplayLabel(e));

  const existing = findCanonicalInsurerEntry(trimmed, currentCatalog);
  if (existing) {
    return currentCatalog.map((e) => getInsurerDisplayLabel(e));
  }

  const fromDefault = findCanonicalInsurerEntry(trimmed, ACHE_SWIFT_CANONICAL_DEFAULT_ENTRIES);
  const newEntry: CanonicalInsurerEntry = fromDefault
    ? { ...fromDefault }
    : {
        id: buildInsurerIdFromName(trimmed, currentCatalog),
        nombre: trimmed,
        alias: trimmed,
        color: '#0284c7',
        isDefault: false,
        tenantId: null,
        formatos: [{ id: `fmt_${normalizeInsurerLookup(trimmed).replace(/\s+/g, '_')}`, nombre: 'Informe médico' }],
      };

  const nextCatalog = [...currentCatalog, newEntry];
  const delList = readDeletedIdsStorage().filter(
    (d) => d !== newEntry.id && normalizeInsurerLookup(d) !== normalizeInsurerLookup(trimmed),
  );
  void saveInsurerCatalogToBothClouds(nextCatalog, delList, { tenantId: targetId });
  return nextCatalog.map((e) => getInsurerDisplayLabel(e));
}

export function removeActiveAseguradora(nombreOrId: string, tenantId?: string): string[] {
  const targetId = tenantId || tenantService.getActiveTenant().id;
  const currentCatalog = getAcheSwiftInsurerCatalog(targetId);
  const target = findCanonicalInsurerEntry(nombreOrId, currentCatalog);
  const trimmed = nombreOrId.trim();
  const delSet = new Set(readDeletedIdsStorage());
  if (target) {
    delSet.add(target.id);
  } else if (trimmed) {
    delSet.add(trimmed.toLowerCase());
  }

  const filtered = currentCatalog.filter((entry) => {
    if (target && entry.id === target.id) return false;
    return normalizeInsurerLookup(getInsurerDisplayLabel(entry)) !== normalizeInsurerLookup(trimmed);
  });

  void saveInsurerCatalogToBothClouds(filtered, Array.from(delSet), { tenantId: targetId });
  return filtered.map((e) => getInsurerDisplayLabel(e));
}

export async function updateInsurerDisplayName(
  insurerIdOrName: string,
  newDisplayName: string,
  newOfficialName?: string,
  tenantId?: string,
): Promise<CanonicalInsurerEntry[]> {
  const cleanAlias = newDisplayName.trim();
  if (!cleanAlias) {
    throw new Error('Escriba el nombre con el que aparecerá la aseguradora en la Historia Clínica.');
  }
  const targetId = tenantId || tenantService.getActiveTenant().id;
  const currentCatalog = getAcheSwiftInsurerCatalog(targetId);
  const target = findCanonicalInsurerEntry(insurerIdOrName, currentCatalog);
  if (!target) {
    throw new Error('No se encontró la aseguradora a renombrar.');
  }
  const targetNorm = normalizeInsurerLookup(cleanAlias);
  const duplicate = currentCatalog.find(
    (e) => e.id !== target.id && normalizeInsurerLookup(getInsurerDisplayLabel(e)) === targetNorm,
  );
  if (duplicate) {
    throw new Error(`Ya existe otra aseguradora llamada "${cleanAlias}".`);
  }

  const prevAlias = getInsurerDisplayLabel(target);
  const prevAliases = Array.isArray(target.previousAliases) ? [...target.previousAliases] : [];
  if (
    prevAlias &&
    normalizeInsurerLookup(prevAlias) !== targetNorm &&
    !prevAliases.some((pa) => normalizeInsurerLookup(pa) === normalizeInsurerLookup(prevAlias))
  ) {
    prevAliases.push(prevAlias);
  }
  const cleanNombre = newOfficialName?.trim();
  const nextCatalog = currentCatalog.map((e) =>
    e.id !== target.id
      ? e
      : {
          ...e,
          alias: cleanAlias,
          nombre: cleanNombre || e.nombre || cleanAlias,
          ...(prevAliases.length > 0 ? { previousAliases: prevAliases } : {}),
        },
  );
  return saveInsurerCatalogToBothClouds(nextCatalog, undefined, { tenantId: targetId });
}

type InsurerCatalogSubscriber = (entries: CanonicalInsurerEntry[]) => void;
const catalogSubscribers = new Set<InsurerCatalogSubscriber>();
let catalogSyncStarted = false;

function notifyInsurerCatalogSubscribers(entries: CanonicalInsurerEntry[], deletedIds: string[], updatedAtMs: number): void {
  cacheInsurerCatalogLocally(entries, deletedIds, undefined, updatedAtMs);
  for (const sub of catalogSubscribers) {
    try {
      sub(entries);
    } catch {
  /* ignore */
}
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('mediswift_aseguradoras_changed', { detail: entries }));
  }
}

async function mirrorCanonicalCatalogToMediSwiftIfNeeded(
  entries: CanonicalInsurerEntry[],
  deletedIds: string[],
  acheUpdatedAtMs: number,
): Promise<void> {
  if (!auth.currentUser || entries.length === 0) return;
  try {
    const settingsDb = tenantDatabaseBridge.getGlobalPlatformFirestore('settings');
    const msSnap = await getDoc(doc(settingsDb, 'settings', 'hc_aseguradoras_cat'));
    const msData = msSnap.exists() ? (msSnap.data() as Record<string, unknown>) : null;
    const msPolluted = isPollutedLegacyInsurerPayload(msData);
    const msMs = extractCloudUpdatedAtMs(msData);
    const msCount = Array.isArray(msData?.list) ? msData.list.length : 0;
    const shouldRepair = !msSnap.exists() || msPolluted || msCount === 0 || (acheUpdatedAtMs > 0 && acheUpdatedAtMs > msMs);
    if (shouldRepair) {
      const repairPayload = mapEntriesToCloudPayload(entries, deletedIds, acheUpdatedAtMs || Date.now());
      await setDoc(
        doc(settingsDb, 'settings', 'hc_aseguradoras_cat'),
        cleanFirestoreData({ ...repairPayload, app: 'ache-swift', updatedAt: serverTimestamp() }),
        { merge: false },
      );
    }
  } catch {
    /* ignore transient permissions or offline */
  }
}

function ensureInsurerCatalogCloudSync(): void {
  if (catalogSyncStarted || typeof window === 'undefined') return;
  catalogSyncStarted = true;

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel('ache_swift_channel');
      bc.onmessage = (ev) => {
        if (ev?.data?.type !== 'ACHE_SWIFT_ASEGURADORAS_UPDATED') return;
        const incoming = ev.data as Record<string, unknown>;
        if (isPollutedLegacyInsurerPayload(incoming)) return;
        const delList = Array.isArray(incoming.deletedIds)
          ? writeDeletedIdsStorage([...readDeletedIdsStorage(), ...incoming.deletedIds.map(String)])
          : readDeletedIdsStorage();
        const entries = mergeCanonicalInsurerEntries(incoming.list, incoming.insurers, delList);
        if (entries.length > 0 || Array.isArray(incoming.list)) {
          notifyInsurerCatalogSubscribers(entries, delList, Number(incoming.updatedAtMs || Date.now()));
        }
      };
    }
  } catch {
  /* ignore */
}

  // 1. Fuente primaria obligatoria: proyecto `ache-swift` (settings/hc_aseguradoras_cat)
  void getAcheSwiftBridge()
    .then((bridge) => {
      if (!bridge?.db) return;
      onSnapshot(
        doc(bridge.db, 'settings', 'hc_aseguradoras_cat'),
        (snap) => {
          try {
            if (!snap.exists()) return;
            const data = snap.data() as Record<string, unknown>;
            if (isPollutedLegacyInsurerPayload(data)) return;
            const cloudMs = extractCloudUpdatedAtMs(data);
            latestAcheSnapshotMs = Math.max(latestAcheSnapshotMs, cloudMs || Date.now());
            const delList = Array.isArray(data.deletedIds)
              ? writeDeletedIdsStorage(data.deletedIds.map(String))
              : readDeletedIdsStorage();
            const entries = mergeCanonicalInsurerEntries(data.list, data.insurers, delList);
            if (entries.length > 0 || Array.isArray(data.list)) {
              notifyInsurerCatalogSubscribers(entries, delList, latestAcheSnapshotMs);
              void mirrorCanonicalCatalogToMediSwiftIfNeeded(entries, delList, latestAcheSnapshotMs);
            }
          } catch {
  /* ignore */
}
        },
        () => {},
      );
    })
    .catch(() => {});

  // 2. Listener secundario en MediSwift (`mediswift-hospital`): únicamente acepta cambios válidos y más recientes
  try {
    const settingsDb = tenantDatabaseBridge.getGlobalPlatformFirestore('settings');
    onSnapshot(
      doc(settingsDb, 'settings', 'hc_aseguradoras_cat'),
      (snap) => {
        try {
          if (!snap.exists()) return;
          const data = snap.data() as Record<string, unknown>;
          if (isPollutedLegacyInsurerPayload(data)) return;
          const cloudMs = extractCloudUpdatedAtMs(data);
          if (latestAcheSnapshotMs > 0 && cloudMs > 0 && cloudMs <= latestAcheSnapshotMs) {
            return;
          }
          const delList = Array.isArray(data.deletedIds)
            ? writeDeletedIdsStorage(data.deletedIds.map(String))
            : readDeletedIdsStorage();
          const entries = mergeCanonicalInsurerEntries(data.list, data.insurers, delList);
          if (entries.length > 0 && (data.canonicalSyncV2 === true || latestAcheSnapshotMs === 0)) {
            if (cloudMs > latestAcheSnapshotMs) latestAcheSnapshotMs = cloudMs;
            notifyInsurerCatalogSubscribers(entries, delList, cloudMs || Date.now());
          }
        } catch {
  /* ignore */
}
      },
      () => {},
    );
  } catch {
  /* ignore */
}
}

export function subscribeAcheSwiftInsurerCatalog(listener: InsurerCatalogSubscriber): () => void {
  catalogSubscribers.add(listener);
  ensureInsurerCatalogCloudSync();
  try {
    listener(getAcheSwiftInsurerCatalog());
  } catch {
  /* ignore */
}
  return () => {
    catalogSubscribers.delete(listener);
  };
}

if (typeof window !== 'undefined') {
  ensureInsurerCatalogCloudSync();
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
  { id: 'hub', label: '1. Resumen', iconKey: 'hub', group: 'clinica' as const, shortcut: '1' },
  { id: 'nota', label: '2. Notas y HC', iconKey: 'nota', group: 'clinica' as const, shortcut: '2' },
  { id: 'solicitudes', label: '3. Órdenes y Recetas', iconKey: 'solicitudes', group: 'clinica' as const, shortcut: '3' },
  { id: 'resultados', label: '4. Resultados', iconKey: 'resultados', group: 'clinica' as const, shortcut: '4' },
  { id: 'seguros', label: '5. Aseguradora y Caja', iconKey: 'seguros', group: 'clinica' as const, shortcut: '5' },
] as const;

export type SegurosSubTab = 'cobranza' | 'informes' | 'tarifario' | 'plantillas';

export const MODULOS_SEGUROS = [
  { id: 'cobranza' as const, label: 'Cobranza', iconKey: 'finanzas' },
  { id: 'informes' as const, label: 'Informes', iconKey: 'informe' },
  { id: 'tarifario' as const, label: 'Tarifario', iconKey: 'tarifario' },
  /** Motor de mapeo de aseguradoras: solo para roles con `view` del motor (coordinadora_seguros, administradora). */
  { id: 'plantillas' as const, label: 'Plantillas', iconKey: 'informe' },
] as const;





