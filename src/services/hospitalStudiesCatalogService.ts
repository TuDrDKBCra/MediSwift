import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { tenantService } from './tenantService';
import { tenantDatabaseBridge } from './tenantDatabaseBridge';
import { normalizeInstitutionId } from './tenantStorage';
import type { ServicePrice } from '../types/settings';
import { DEFAULT_SERVICE_PRICES, slug } from '../constants/services';

export type ImagingCategory =
  | 'Rayos X'
  | 'Ultrasonido y Doppler'
  | 'Tomografía (TAC)'
  | 'Resonancia y Especiales';

export interface ImagingStudyCatalogItem {
  id: string;
  nombre: string;
  categoria: ImagingCategory;
  precio: number;
  disponible: boolean;
  regionSugerida?: string;
  preparacionSugerida?: string;
  proyeccionesSugeridas?: string[];
}

export type LabCategory =
  | 'Hematología y Coagulación'
  | 'Química y Electrolitos'
  | 'Urianálisis y Microbiología'
  | 'Marcadores y Especiales';

export interface LabStudyCatalogItem {
  id: string;
  nombre: string;
  categoria: LabCategory;
  precio: number;
  disponible: boolean;
  indicacionMuestra?: string;
}

export interface LabPackageCatalogItem {
  id: string;
  nombre: string;
  descripcion: string;
  estudios: string[]; // nombres de los estudios incluidos
  precio: number;
  disponible: boolean;
}

export interface HospitalStudiesCatalog {
  tenantId: string;
  imagingStudies: ImagingStudyCatalogItem[];
  labStudies: LabStudyCatalogItem[];
  labPackages: LabPackageCatalogItem[];
  updatedAt: string;
}

export const DEFAULT_IMAGING_CATALOG: ImagingStudyCatalogItem[] = [
  // Rayos X
  {
    id: 'img-rx-torax',
    nombre: 'Rx Tórax',
    categoria: 'Rayos X',
    precio: 480,
    disponible: true,
    regionSugerida: 'Tórax',
    proyeccionesSugeridas: ['PA y Lateral', 'AP Portátil', 'Tele de Tórax', 'Óseo costal'],
  },
  {
    id: 'img-rx-columna-cervical',
    nombre: 'Rx Columna Cervical',
    categoria: 'Rayos X',
    precio: 580,
    disponible: true,
    regionSugerida: 'Columna cervical',
    proyeccionesSugeridas: ['AP y Lateral', 'Oblicuas', 'Dinámicas (Flexión/Extensión)', 'Transoral'],
  },
  {
    id: 'img-rx-columna-lumbar',
    nombre: 'Rx Columna Lumbosacra',
    categoria: 'Rayos X',
    precio: 620,
    disponible: true,
    regionSugerida: 'Columna lumbosacra',
    proyeccionesSugeridas: ['AP y Lateral', 'Oblicuas', 'Dinámicas'],
  },
  {
    id: 'img-rx-abdomen',
    nombre: 'Rx Abdomen Agudo',
    categoria: 'Rayos X',
    precio: 750,
    disponible: true,
    regionSugerida: 'Abdomen',
    proyeccionesSugeridas: ['Simple en decúbito', '2 posiciones (De pie y decúbito)'],
  },
  {
    id: 'img-rx-pelvis',
    nombre: 'Rx Pelvis',
    categoria: 'Rayos X',
    precio: 480,
    disponible: true,
    regionSugerida: 'Pelvis / Cadera',
    proyeccionesSugeridas: ['AP de Pelvis', 'Axial de cadera derecha', 'Axial de cadera izquierda'],
  },
  {
    id: 'img-rx-miembro-sup',
    nombre: 'Rx Miembro Superior',
    categoria: 'Rayos X',
    precio: 480,
    disponible: true,
    regionSugerida: 'Extremidad superior',
    proyeccionesSugeridas: ['Hombro AP/Axial', 'Húmero AP/Lat', 'Codo AP/Lat', 'Antebrazo AP/Lat', 'Muñeca AP/Lat', 'Mano AP/Oblicua'],
  },
  {
    id: 'img-rx-miembro-inf',
    nombre: 'Rx Miembro Inferior',
    categoria: 'Rayos X',
    precio: 480,
    disponible: true,
    regionSugerida: 'Extremidad inferior',
    proyeccionesSugeridas: ['Fémur AP/Lat', 'Rodilla AP/Lat', 'Tibia y Peroné AP/Lat', 'Tobillo AP/Lat/Mortaja', 'Pie AP/Oblicua'],
  },
  {
    id: 'img-rx-craneo',
    nombre: 'Rx Cráneo / Senos Paranasales',
    categoria: 'Rayos X',
    precio: 520,
    disponible: true,
    regionSugerida: 'Cráneo / Macizo facial',
    proyeccionesSugeridas: ['AP y Lateral', 'Waters / Cadwell', 'Perfilograma nasal'],
  },

  // Ultrasonido y Doppler
  {
    id: 'img-usg-fast',
    nombre: 'USG FAST',
    categoria: 'Ultrasonido y Doppler',
    precio: 950,
    disponible: true,
    regionSugerida: 'Toracoabdominal (Rastreo de trauma)',
    proyeccionesSugeridas: ['Rastreo FAST en cubículo', 'Búsqueda de líquido libre'],
  },
  {
    id: 'img-usg-abdominal',
    nombre: 'USG Abdominal',
    categoria: 'Ultrasonido y Doppler',
    precio: 1200,
    disponible: true,
    regionSugerida: 'Abdomen completo',
    preparacionSugerida: 'Ayuno de 6 a 8 horas.',
    proyeccionesSugeridas: ['Abdomen superior (Hígado y vías biliares)', 'Abdomen completo', 'Fosa iliaca derecha (Apendicular)'],
  },
  {
    id: 'img-usg-renal',
    nombre: 'USG Renal y Vías Urinarias',
    categoria: 'Ultrasonido y Doppler',
    precio: 1150,
    disponible: true,
    regionSugerida: 'Retroperitoneo / Vejiga',
    preparacionSugerida: 'Vejiga llena.',
    proyeccionesSugeridas: ['Rastreo renoureterovesical', 'Medición de volumen residual', 'Renal y prostático'],
  },
  {
    id: 'img-usg-pelvico',
    nombre: 'USG Pélvico / Obstétrico',
    categoria: 'Ultrasonido y Doppler',
    precio: 1100,
    disponible: true,
    regionSugerida: 'Pelvis',
    preparacionSugerida: 'Vejiga llena para vía suprapúbica.',
    proyeccionesSugeridas: ['Pélvico ginecológico', 'Obstétrico vitalidad fetal', 'Endovaginal'],
  },
  {
    id: 'img-usg-doppler',
    nombre: 'USG Doppler Vascular',
    categoria: 'Ultrasonido y Doppler',
    precio: 1800,
    disponible: true,
    regionSugerida: 'Vascular periférico / Carotídeo',
    proyeccionesSugeridas: ['Venoso miembro inferior (Descartar TVP)', 'Arterial miembro inferior', 'Doppler testicular', 'Doppler carotídeo'],
  },

  // Tomografía (TAC)
  {
    id: 'img-tac-craneo',
    nombre: 'TAC Cráneo',
    categoria: 'Tomografía (TAC)',
    precio: 2800,
    disponible: true,
    regionSugerida: 'Cráneo / Encéfalo',
    proyeccionesSugeridas: ['Fase simple (Urgente)', 'Simple y contrastada', 'Con reconstrucción ósea 3D'],
  },
  {
    id: 'img-tac-torax',
    nombre: 'TAC Tórax',
    categoria: 'Tomografía (TAC)',
    precio: 3200,
    disponible: true,
    regionSugerida: 'Tórax / Mediastino',
    proyeccionesSugeridas: ['Simple de alta resolución (TACAR)', 'Contrastada', 'AngioTAC pulmonar'],
  },
  {
    id: 'img-tac-abdomen',
    nombre: 'TAC Abdomen y Pelvis',
    categoria: 'Tomografía (TAC)',
    precio: 4500,
    disponible: true,
    regionSugerida: 'Abdomen y pelvis',
    preparacionSugerida: 'Ayuno de 6 horas y creatinina sérica reciente si requiere contraste.',
    proyeccionesSugeridas: ['Fase simple (UroTAC / Litiasis)', 'Contrastada IV', 'Doble contraste (Oral e IV)'],
  },
  {
    id: 'img-tac-columna',
    nombre: 'TAC Columna',
    categoria: 'Tomografía (TAC)',
    precio: 3100,
    disponible: true,
    regionSugerida: 'Columna vertebral',
    proyeccionesSugeridas: ['Columna cervical simple', 'Columna dorsolumbar simple', 'Reconstrucción sagital/coronal'],
  },

  // Resonancia y Especiales
  {
    id: 'img-rmn',
    nombre: 'Resonancia Magnética',
    categoria: 'Resonancia y Especiales',
    precio: 5800,
    disponible: true,
    regionSugerida: 'Según indicación',
    proyeccionesSugeridas: ['Encéfalo simple', 'Columna lumbosacra', 'Rodilla / Hombro articular'],
  },
  {
    id: 'img-ecg',
    nombre: 'Electrocardiograma 12 Derivaciones',
    categoria: 'Resonancia y Especiales',
    precio: 450,
    disponible: true,
    regionSugerida: 'Precordial / Estándar',
    proyeccionesSugeridas: ['12 derivaciones en reposo', 'Con tira de ritmo DII largo', 'Derivaciones derechas (V3R-V4R)'],
  },
];

export const DEFAULT_LAB_CATALOG: LabStudyCatalogItem[] = [
  // Hematología y Coagulación
  {
    id: 'lab-bh',
    nombre: 'Biometría Hemática',
    categoria: 'Hematología y Coagulación',
    precio: 320,
    disponible: true,
    indicacionMuestra: 'Tubo lila (EDTA). No requiere ayuno estricto.',
  },
  {
    id: 'lab-tiempos',
    nombre: 'Tiempos de Coagulación (TP, TTP, INR)',
    categoria: 'Hematología y Coagulación',
    precio: 380,
    disponible: true,
    indicacionMuestra: 'Tubo azul (Citrato de sodio).',
  },
  {
    id: 'lab-grupo-rh',
    nombre: 'Grupo Sanguíneo y Factor Rh',
    categoria: 'Hematología y Coagulación',
    precio: 180,
    disponible: true,
    indicacionMuestra: 'Tubo lila (EDTA).',
  },
  {
    id: 'lab-dimero-d',
    nombre: 'Dímero D Cuantitativo',
    categoria: 'Hematología y Coagulación',
    precio: 890,
    disponible: true,
    indicacionMuestra: 'Plasma citratado.',
  },
  {
    id: 'lab-vsg',
    nombre: 'Velocidad de Sedimentación Globular (VSG)',
    categoria: 'Hematología y Coagulación',
    precio: 190,
    disponible: true,
  },

  // Química y Electrolitos
  {
    id: 'lab-qs6',
    nombre: 'Química Sanguínea 6 elementos',
    categoria: 'Química y Electrolitos',
    precio: 450,
    disponible: true,
    indicacionMuestra: 'Glucosa, Urea, BUN, Creatinina, Ácido Úrico, Colesterol. Tubo rojo/oro.',
  },
  {
    id: 'lab-electrolitos-6',
    nombre: 'Electrolitos Séricos (6 elementos: Na, K, Cl, Ca, P, Mg)',
    categoria: 'Química y Electrolitos',
    precio: 450,
    disponible: true,
    indicacionMuestra: 'Suero sin hemólisis.',
  },
  {
    id: 'lab-pfh',
    nombre: 'Pruebas de Funcionamiento Hepático (PFH)',
    categoria: 'Química y Electrolitos',
    precio: 650,
    disponible: true,
    indicacionMuestra: 'Bilirrubinas, TGO, TGP, Fosfatasa Alcalina, GGT, Proteínas totales y Albúmina.',
  },
  {
    id: 'lab-enzimas-pancreaticas',
    nombre: 'Amilasa y Lipasa Sérica',
    categoria: 'Química y Electrolitos',
    precio: 580,
    disponible: true,
  },
  {
    id: 'lab-perfil-lipidico',
    nombre: 'Perfil de Lípidos Completo',
    categoria: 'Química y Electrolitos',
    precio: 480,
    disponible: true,
    indicacionMuestra: 'Ayuno de 8 a 12 horas.',
  },
  {
    id: 'lab-hba1c',
    nombre: 'Hemoglobina Glucosilada (HbA1c)',
    categoria: 'Química y Electrolitos',
    precio: 380,
    disponible: true,
  },
  {
    id: 'lab-gasometria',
    nombre: 'Gasometría Arterial / Venosa con Lactato',
    categoria: 'Química y Electrolitos',
    precio: 750,
    disponible: true,
    indicacionMuestra: 'Jeringa heparinizada en frío inmediato.',
  },

  // Urianálisis y Microbiología
  {
    id: 'lab-ego',
    nombre: 'Examen General de Orina (EGO)',
    categoria: 'Urianálisis y Microbiología',
    precio: 180,
    disponible: true,
    indicacionMuestra: 'Chorro medio en frasco estéril.',
  },
  {
    id: 'lab-urocultivo',
    nombre: 'Urocultivo con Antibiograma',
    categoria: 'Urianálisis y Microbiología',
    precio: 750,
    disponible: true,
    indicacionMuestra: 'Frasco estéril previo a inicio de antibiótico.',
  },
  {
    id: 'lab-reacciones-febriles',
    nombre: 'Reacciones Febriles',
    categoria: 'Urianálisis y Microbiología',
    precio: 340,
    disponible: true,
  },
  {
    id: 'lab-copro',
    nombre: 'Coprológico / Amiba en Fresco',
    categoria: 'Urianálisis y Microbiología',
    precio: 260,
    disponible: true,
  },

  // Marcadores y Especiales
  {
    id: 'lab-troponinas',
    nombre: 'Troponina I / Enzimas Cardiacas (CPK, CK-MB)',
    categoria: 'Marcadores y Especiales',
    precio: 850,
    disponible: true,
    indicacionMuestra: 'Procesamiento urgente.',
  },
  {
    id: 'lab-procalcitonina',
    nombre: 'Procalcitonina Cuantitativa',
    categoria: 'Marcadores y Especiales',
    precio: 1200,
    disponible: true,
  },
  {
    id: 'lab-pcr',
    nombre: 'Proteína C Reactiva Ultrasensible (PCR)',
    categoria: 'Marcadores y Especiales',
    precio: 390,
    disponible: true,
  },
  {
    id: 'lab-pie',
    nombre: 'Prueba Inmunológica de Embarazo en Sangre (Fracción Beta hCG)',
    categoria: 'Marcadores y Especiales',
    precio: 220,
    disponible: true,
  },
  {
    id: 'lab-perfil-tiroideo',
    nombre: 'Perfil Tiroideo (TSH, T3, T4 Libre)',
    categoria: 'Marcadores y Especiales',
    precio: 780,
    disponible: true,
  },
];

export const DEFAULT_LAB_PACKAGES: LabPackageCatalogItem[] = [
  {
    id: 'pkg-preoperatorio',
    nombre: 'Paquete Preoperatorio Integral',
    descripcion: 'Valoración prequirúrgica completa: BH, QS6, Tiempos de Coagulación, Grupo y Rh y EGO.',
    estudios: [
      'Biometría Hemática',
      'Química Sanguínea 6 elementos',
      'Tiempos de Coagulación (TP, TTP, INR)',
      'Grupo Sanguíneo y Factor Rh',
      'Examen General de Orina (EGO)',
    ],
    precio: 1250,
    disponible: true,
  },
  {
    id: 'pkg-urgencias-basico',
    nombre: 'Paquete Ingreso Urgencias / Metabólico',
    descripcion: 'Panel basal de urgencias: BH, QS6, Electrolitos Séricos 6 elem. y EGO.',
    estudios: [
      'Biometría Hemática',
      'Química Sanguínea 6 elementos',
      'Electrolitos Séricos (6 elementos: Na, K, Cl, Ca, P, Mg)',
      'Examen General de Orina (EGO)',
    ],
    precio: 1190,
    disponible: true,
  },
  {
    id: 'pkg-dolor-toracico',
    nombre: 'Perfil Dolor Torácico / Coronario Agudo',
    descripcion: 'Protocolo síndrome coronario: Troponina I / Enzimas, Dímero D, BH, QS6, Electrolitos y Tiempos.',
    estudios: [
      'Troponina I / Enzimas Cardiacas (CPK, CK-MB)',
      'Dímero D Cuantitativo',
      'Biometría Hemática',
      'Química Sanguínea 6 elementos',
      'Electrolitos Séricos (6 elementos: Na, K, Cl, Ca, P, Mg)',
      'Tiempos de Coagulación (TP, TTP, INR)',
    ],
    precio: 2450,
    disponible: true,
  },
  {
    id: 'pkg-abdomen-agudo',
    nombre: 'Perfil Abdomen Agudo / Hepatopancreático',
    descripcion: 'Estudio de dolor abdominal: BH, QS6, Pruebas de Función Hepática, Amilasa/Lipasa y EGO.',
    estudios: [
      'Biometría Hemática',
      'Química Sanguínea 6 elementos',
      'Pruebas de Funcionamiento Hepático (PFH)',
      'Amilasa y Lipasa Sérica',
      'Examen General de Orina (EGO)',
    ],
    precio: 1890,
    disponible: true,
  },
  {
    id: 'pkg-sepsis-fiebre',
    nombre: 'Perfil Sepsis / Síndrome Febril',
    descripcion: 'Protocolo infeccioso: BH, QS6, Procalcitonina, PCR, Gasometría con Lactato y EGO.',
    estudios: [
      'Biometría Hemática',
      'Química Sanguínea 6 elementos',
      'Procalcitonina Cuantitativa',
      'Proteína C Reactiva Ultrasensible (PCR)',
      'Gasometría Arterial / Venosa con Lactato',
      'Examen General de Orina (EGO)',
    ],
    precio: 2650,
    disponible: true,
  },
];

const STORAGE_PREFIX = 'mediswift_hospital_studies_catalog_v1_';
export const STUDIES_CATALOG_CHANGED_EVENT = 'mediswift:studies-catalog-changed';

function getStorageKey(tenantId?: string): string {
  const id = tenantId || tenantService.getActiveTenant().id || 'default';
  return `${STORAGE_PREFIX}${id}`;
}

export function getHospitalStudiesCatalog(tenantId?: string): HospitalStudiesCatalog {
  const resolvedTenant = normalizeInstitutionId(tenantId || tenantService.getActiveTenant().id);
  try {
    const raw = localStorage.getItem(getStorageKey(resolvedTenant));
    if (raw) {
      const parsed = JSON.parse(raw) as HospitalStudiesCatalog;
      if (
        parsed &&
        Array.isArray(parsed.imagingStudies) &&
        Array.isArray(parsed.labStudies) &&
        Array.isArray(parsed.labPackages)
      ) {
        return { ...parsed, tenantId: resolvedTenant };
      }
    }
  } catch {
    /* fallback to defaults */
  }
  return {
    tenantId: resolvedTenant,
    imagingStudies: DEFAULT_IMAGING_CATALOG.map((i) => ({ ...i })),
    labStudies: DEFAULT_LAB_CATALOG.map((l) => ({ ...l })),
    labPackages: DEFAULT_LAB_PACKAGES.map((p) => ({ ...p, estudios: [...p.estudios] })),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Carga el catálogo de estudios y paquetes desde Firestore aislado por tenant activo
 * (`/institutions/{tenantId}/config/catalogs`, con fallback solo lectura al documento legacy del mismo tenant).
 */
export async function loadHospitalStudiesCatalog(tenantId?: string): Promise<HospitalStudiesCatalog> {
  const resolvedTenant = normalizeInstitutionId(tenantId || tenantService.getActiveTenant().id);
  const localCatalog = getHospitalStudiesCatalog(resolvedTenant);
  try {
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant();
    const canonicalPath = tenantDatabaseBridge.getInstitutionConfigDocPath('catalogs', resolvedTenant);
    let data: Partial<HospitalStudiesCatalog> | null = null;

    try {
      const canonicalSnap = await getDoc(doc(targetDb, canonicalPath));
      if (canonicalSnap.exists()) {
        data = canonicalSnap.data() as Partial<HospitalStudiesCatalog>;
      }
    } catch {
      // Fallback a settings específico del tenant si la colección canónica no está inicializada
    }

    if (!data) {
      try {
        const legacySnap = await getDoc(doc(targetDb, 'settings', `hospitalStudiesCatalog_${resolvedTenant}`));
        if (legacySnap.exists()) {
          data = legacySnap.data() as Partial<HospitalStudiesCatalog>;
        }
      } catch {
        // ignore
      }
    }

    if (
      data &&
      Array.isArray(data.imagingStudies) &&
      Array.isArray(data.labStudies) &&
      Array.isArray(data.labPackages)
    ) {
      const merged: HospitalStudiesCatalog = {
        tenantId: resolvedTenant,
        imagingStudies: data.imagingStudies,
        labStudies: data.labStudies,
        labPackages: data.labPackages,
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
      };
      try {
        localStorage.setItem(getStorageKey(resolvedTenant), JSON.stringify(merged));
      } catch {
        // ignore storage quota
      }
      return merged;
    }
  } catch (e) {
    console.warn('[HospitalStudiesCatalog] No se pudo cargar catálogo remoto del tenant:', e);
  }
  return localCatalog;
}

export async function saveHospitalStudiesCatalog(
  catalog: HospitalStudiesCatalog,
  syncToServicePrices = true,
): Promise<void> {
  const resolvedTenant = normalizeInstitutionId(catalog.tenantId || tenantService.getActiveTenant().id);
  const nextCatalog: HospitalStudiesCatalog = {
    ...catalog,
    tenantId: resolvedTenant,
    updatedAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(getStorageKey(resolvedTenant), JSON.stringify(nextCatalog));
    window.dispatchEvent(new CustomEvent(STUDIES_CATALOG_CHANGED_EVENT, { detail: nextCatalog }));
  } catch (e) {
    console.warn('[HospitalStudiesCatalog] Error guardando en localStorage:', e);
  }

  // Sincronizar con Firestore estrictamente aislado al tenant activo (NUNCA escribir en settings/servicePrices global)
  try {
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant();
    const canonicalCatalogPath = tenantDatabaseBridge.getInstitutionConfigDocPath('catalogs', resolvedTenant);
    try {
      await setDoc(doc(targetDb, canonicalCatalogPath), { ...nextCatalog, syncedAt: serverTimestamp() }, { merge: true });
    } catch {
      const tenantSettingsCatalogRef = doc(targetDb, 'settings', `hospitalStudiesCatalog_${resolvedTenant}`);
      await setDoc(tenantSettingsCatalogRef, { ...nextCatalog, syncedAt: serverTimestamp() }, { merge: true });
    }

    if (syncToServicePrices) {
      const canonicalPricesPath = tenantDatabaseBridge.getInstitutionConfigDocPath('service_prices', resolvedTenant);
      const tenantPricesFallbackRef = doc(targetDb, 'settings', `servicePrices_${resolvedTenant}`);
      let currentItems: ServicePrice[] | null = null;

      // 1. Leer precios del tenant activo
      try {
        const tenantSnap = await getDoc(doc(targetDb, canonicalPricesPath));
        if (tenantSnap.exists() && Array.isArray(tenantSnap.data().items)) {
          currentItems = tenantSnap.data().items as ServicePrice[];
        }
      } catch {
        // ignore
      }

      if (!currentItems) {
        try {
          const fallbackSnap = await getDoc(tenantPricesFallbackRef);
          if (fallbackSnap.exists() && Array.isArray(fallbackSnap.data().items)) {
            currentItems = fallbackSnap.data().items as ServicePrice[];
          }
        } catch {
          // ignore
        }
      }

      // 2. Fallback SOLO LECTURA al tabulador global para inicializar catálogo del tenant
      if (!currentItems) {
        try {
          const globalReadOnlySnap = await getDoc(doc(targetDb, 'settings', 'servicePrices'));
          if (globalReadOnlySnap.exists() && Array.isArray(globalReadOnlySnap.data().items)) {
            currentItems = globalReadOnlySnap.data().items as ServicePrice[];
          }
        } catch {
          // ignore
        }
      }

      const byId = new Map<string, ServicePrice>();
      for (const item of currentItems ?? [...DEFAULT_SERVICE_PRICES]) {
        byId.set(item.id, { ...item });
      }

      // Actualizar / insertar estudios de Imagenología
      for (const img of nextCatalog.imagingStudies) {
        const srvId = slug(img.nombre, 'imagen');
        const existing = byId.get(srvId);
        byId.set(srvId, {
          ...(existing || {}),
          id: srvId,
          nombre: img.nombre,
          categoria: 'imagen',
          precio: Number(img.precio) || 0,
          activo: img.disponible,
          descripcion: img.regionSugerida
            ? `Estudio de imagen (${img.categoria}) — ${img.regionSugerida}`
            : `Estudio de imagen (${img.categoria})`,
        });
      }

      // Actualizar / insertar estudios individuales de Laboratorio
      for (const lab of nextCatalog.labStudies) {
        const srvId = slug(lab.nombre, 'laboratorio');
        const existing = byId.get(srvId);
        byId.set(srvId, {
          ...(existing || {}),
          id: srvId,
          nombre: lab.nombre,
          categoria: 'laboratorio',
          precio: Number(lab.precio) || 0,
          activo: lab.disponible,
          descripcion: lab.indicacionMuestra || `Estudio de laboratorio (${lab.categoria})`,
        });
      }

      // Actualizar / insertar Paquetes de Laboratorio con sus precios asignados
      for (const pkg of nextCatalog.labPackages) {
        const srvId = slug(`Paquete ${pkg.nombre}`, 'laboratorio');
        const existing = byId.get(srvId);
        byId.set(srvId, {
          ...(existing || {}),
          id: srvId,
          nombre: `Paquete Lab: ${pkg.nombre}`,
          categoria: 'laboratorio',
          precio: Number(pkg.precio) || 0,
          activo: pkg.disponible,
          descripcion: `${pkg.descripcion || 'Conjunto de laboratorio'} [Incluye: ${pkg.estudios.join(', ')}]`,
        });
      }

      const pricesPayload = {
        tenantId: resolvedTenant,
        items: Array.from(byId.values()),
        updatedAt: serverTimestamp(),
      };

      // 3. Escribir EXCLUSIVAMENTE en el documento del tenant activo
      try {
        await setDoc(doc(targetDb, canonicalPricesPath), pricesPayload, { merge: true });
      } catch {
        await setDoc(tenantPricesFallbackRef, pricesPayload, { merge: true });
      }
    }
  } catch (e) {
    console.warn('[HospitalStudiesCatalog] No se pudo sincronizar catálogo con Firestore:', e);
  }
}
