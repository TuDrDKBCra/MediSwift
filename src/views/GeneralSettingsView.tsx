import React, { useEffect, useState, useMemo, useRef } from 'react';
import type { Theme } from '../types';
import {
  useAppConfig,
  saveAppConfig,
  applyAppConfigToDom,
  getTenantPreferencesKey,
  getDefaultConfigForTenant,
  loadCachedConfig,
  THEME_PRESET_PALETTES,
  type AppConfig,
  type DefaultLanding,
  type ThemePreset,
} from '../hooks/useAppConfig';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { createTenantStorage, normalizeInstitutionId } from '../services/tenantStorage';
import {
  buildDefaultHostingConfig,
  buildDomainRoutePayload,
  getInstitutionExclusiveUrls,
  isValidHostname,
  normalizeDomainInput,
} from '../utils/hospitalHosting';
import { getAgentsEdgeBaseDomain } from '../services/clinicAgentClient';
import { useTheme } from '../contexts/ThemeContext';
import { APP_SECTIONS, type AppSection } from '../constants/navigation';
import { CONFIGURABLE_SECTIONS, ROLE_LABELS, defaultConfigurableSections } from '../constants/permissions';
import type { UserRole } from '../types/auth';
import { app, auth } from '../lib/firebase';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { doc, setDoc, getDoc, getDocs, collection } from 'firebase/firestore';
import { logClinicalEvent } from '../services/clinicalAuditService';
import {
  Settings2,
  Building2,
  LayoutDashboard,
  Shield,
  Undo,
  RefreshCw,
  Palette,
  Maximize,
  Activity,
  Bed,
  Plus,
  Trash2,
  User,
  Stethoscope,
  Download,
  Upload,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Check,
  RotateCcw,
  FileText,
} from '../constants/icons';
import { Link as LinkIcon, Sun, Moon, Monitor } from 'lucide-react';
import { AseguradorasAdminView } from './AseguradorasAdminView';
import { EspecialidadesAdminPanel } from '../components/admin/EspecialidadesAdminPanel';
import { RoleAccessMatrix } from '../components/admin/RoleAccessMatrix';
import { useBedContext } from '../contexts/BedContext';
import { BedFormModal } from '../components/census/BedModals';
import { BrandLogo } from '../components/BrandLogo';
import { HospitalPrintFormatDesigner } from '../components/admin/HospitalPrintFormatDesigner';
import { InstitutionImageSlotPicker } from '../components/settings/InstitutionImageSlotPicker';
import { Nom024AuditViewer } from '../components/admin/Nom024AuditViewer';
import { Printer, ShieldCheck } from 'lucide-react';
import {
  cleanFirestoreData,
  idbSetSetting,
} from '../services/persistentSettingsService';
import { getHospitalPrintConfig, saveHospitalPrintConfig } from '../types/printConfig';
import { clinicalInstitutionService } from '../services/clinicalInstitutionService';

const THEME_OPTIONS: { id: ThemePreset; name: string; desc: string }[] = [
  { id: 'classic', name: 'Hospitalario Clásico', desc: 'Estándar institucional de alta densidad' },
  { id: 'clinical', name: 'Clínico Zafiro', desc: 'Azul profundo con acento cian clínico' },
  { id: 'pediatric', name: 'MediSwift Lima', desc: 'Navy corporativo con acento verde lima' },
  { id: 'ocean', name: 'Océano Quirúrgico', desc: 'Tonos marinos limpios y relajantes' },
  { id: 'midnight', name: 'Pizarra Nocturna', desc: 'Azul pizarra sobrio con acento celeste' },
  { id: 'rose', name: 'Borgoña Ejecutivo', desc: 'Vino profundo con acento rubí institucional' },
  { id: 'forest', name: 'Esmeralda Vital', desc: 'Verde hospitalario de alto contraste' },
  { id: 'graphite', name: 'Grafito Moderno', desc: 'Gris neutro con acento índigo' },
  { id: 'amber', name: 'Ámbar Clínico', desc: 'Cálido institucional con acento dorado' },
  { id: 'cyan', name: 'Cian Diagnóstico', desc: 'Turquesa médico con acento cian' },
  { id: 'lavender', name: 'Lavanda Especialidades', desc: 'Violeta clínico con acento amatista' },
  { id: 'coral', name: 'Terracota Pediátrica', desc: 'Terracota sobrio con acento coral' },
];

export interface MedicoPrefill {
  med_nombre: string;
  med_cedula: string;
  med_universidad: string;
  med_caracter: string;
  med_sello: string;
  med_estab: string;
  med_dom: string;
  habitus: string;
  plan: string;
  pronostico: string;
  pronostico_fund: string;
  estudios: string;
}

export interface MedicoCatalogItem {
  id: string;
  nombre: string;
  cedula: string;
  universidad?: string;
  caracter: string;
  activo?: boolean;
  createdAt?: string;
}

const SUGGESTED_NOM004_PREFILL: MedicoPrefill = {
  med_nombre: '',
  med_cedula: '',
  med_universidad: '',
  med_caracter: '',
  med_sello: '',
  med_estab: '',
  med_dom: '',
  habitus: 'Edad aparente igual a cronológica, marcha normal, actitud libre, cooperador, orientado en tiempo, persona y espacio. Estado general bueno.',
  plan: 'Medidas generales, vigilancia clínica estrecha y revaloración según evolución.',
  pronostico: 'Bueno para la vida y la función.',
  pronostico_fund: 'Según hallazgos clínicos y evolución observada al momento de la valoración actual.',
  estudios: 'Ninguno por el momento',
};

const getNom004Key = (tenantId?: string) => {
  const id = normalizeInstitutionId(tenantId || tenantService.getActiveTenant().id);
  return `hc_nom004_defaults:${id}`;
};

const getMedicosCatalogKey = (tenantId?: string) => {
  const id = normalizeInstitutionId(tenantId || tenantService.getActiveTenant().id);
  return `hc_medicos_catalog_v1:${id}`;
};

const loadNom004Defaults = (tenantId?: string): MedicoPrefill => {
  const activeTenant = tenantService.getActiveTenant();
  const id = normalizeInstitutionId(tenantId || activeTenant.id);
  const storage = createTenantStorage(id);
  try {
    const parsed =
      storage.getJSON<Partial<MedicoPrefill>>('nom004_defaults') ||
      (() => {
        const raw = localStorage.getItem(getNom004Key(id));
        return raw ? (JSON.parse(raw) as Partial<MedicoPrefill>) : null;
      })();
    if (parsed && typeof parsed === 'object') {
      return {
        med_nombre: parsed.med_nombre || '',
        med_cedula: parsed.med_cedula || '',
        med_universidad: parsed.med_universidad || '',
        med_caracter: parsed.med_caracter || '',
        med_sello: parsed.med_sello || '',
        med_estab: parsed.med_estab || activeTenant.name || '',
        med_dom: parsed.med_dom || activeTenant.address || '',
        habitus: parsed.habitus || SUGGESTED_NOM004_PREFILL.habitus,
        plan: parsed.plan || SUGGESTED_NOM004_PREFILL.plan,
        pronostico: parsed.pronostico || SUGGESTED_NOM004_PREFILL.pronostico,
        pronostico_fund: parsed.pronostico_fund || SUGGESTED_NOM004_PREFILL.pronostico_fund,
        estudios: parsed.estudios || SUGGESTED_NOM004_PREFILL.estudios,
      };
    }
  } catch {
    /* ignore malformed nom004 defaults */
  }
  return {
    ...SUGGESTED_NOM004_PREFILL,
    med_estab: activeTenant.name || '',
    med_dom: activeTenant.address || '',
  };
};

const loadMedicosCatalog = (tenantId?: string): MedicoCatalogItem[] => {
  const id = normalizeInstitutionId(tenantId || tenantService.getActiveTenant().id);
  const storage = createTenantStorage(id);
  try {
    const unified = storage.getJSON<MedicoCatalogItem[]>('doctors_catalog');
    if (Array.isArray(unified)) return unified;
    const legacyScoped = storage.getJSON<MedicoCatalogItem[]>('medicos_catalog');
    if (Array.isArray(legacyScoped)) {
      storage.setJSON('doctors_catalog', legacyScoped);
      return legacyScoped;
    }
    const raw = localStorage.getItem(getMedicosCatalogKey(id));
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        storage.setJSON('doctors_catalog', list);
        return list;
      }
    }
  } catch {
    /* ignore malformed medicos catalog */
  }
  return [];
};

type SettingsTab =
  | 'identidad'
  | 'medico'
  | 'formatos'
  | 'camas'
  | 'apariencia'
  | 'auditoria'
  | 'nube';

interface Props {
  theme: Theme;
  onNotify: (msg: string, type: 'success' | 'error' | 'warning') => void;
  isAdmin?: boolean;
  isSuperAdmin?: boolean;
  initialTab?: SettingsTab | 'avisos' | 'catalogos';
  onOpenUsers?: () => void;
}

export function GeneralSettingsView({
  theme,
  onNotify,
  isAdmin,
  isSuperAdmin = false,
  initialTab = 'identidad',
  onOpenUsers,
}: Props) {
  const { config: globalConfig, loading, error } = useAppConfig();
  const { mode: themeMode, setThemeMode } = useTheme();
  const [activeTenantId, setActiveTenantId] = useState<string>(() => tenantService.getActiveTenant().id);
  const [local, setLocal] = useState<AppConfig>(globalConfig);
  const [saving, setSaving] = useState(false);

  // Mapeo seguro de pestaña inicial (soporta navegación directa desde Centro de Formato o enlaces legados)
  const [currentTab, setCurrentTab] = useState<SettingsTab>(() => {
    try {
      const requested = sessionStorage.getItem('mediswift_settings_initial_tab') as string | null;
      if (requested) {
        sessionStorage.removeItem('mediswift_settings_initial_tab');
        if (requested === 'catalogos') return 'camas';
        if (['identidad', 'medico', 'formatos', 'camas', 'apariencia', 'auditoria', 'nube'].includes(requested)) {
          return requested as SettingsTab;
        }
      }
    } catch {
      /* ignore sessionStorage error */
    }
    if (initialTab === 'avisos') return 'identidad';
    if (initialTab === 'catalogos') return 'camas';
    return (initialTab as SettingsTab) || 'identidad';
  });

  useEffect(() => {
    const onNav = (e: Event) => {
      const ce = e as CustomEvent<{ settingsTab?: string }>;
      let tab = ce.detail?.settingsTab;
      if (tab === 'catalogos') tab = 'camas';
      if (tab && ['identidad', 'medico', 'formatos', 'camas', 'apariencia', 'auditoria', 'nube'].includes(tab)) {
        setCurrentTab(tab as SettingsTab);
      }
    };
    window.addEventListener('mediswift:navigate', onNav);
    return () => window.removeEventListener('mediswift:navigate', onNav);
  }, []);

  // Estados de médico y prefill clínico (AcheSwift NOM-004)
  const [medicoDefaults, setMedicoDefaults] = useState<MedicoPrefill>(() => loadNom004Defaults(activeTenantId));
  const [medicosCatalog, setMedicosCatalog] = useState<MedicoCatalogItem[]>(() => loadMedicosCatalog(activeTenantId));
  const [showAddDoctorForm, setShowAddDoctorForm] = useState(false);
  const [newDoctor, setNewDoctor] = useState({
    nombre: '',
    cedula: '',
    universidad: '',
    caracter: '',
  });

  // Estados de Censo y Camas
  const [isAddBedModalOpen, setIsAddBedModalOpen] = useState(false);
  const [bedAreaFilter, setBedAreaFilter] = useState<string>('all');
  const { beds, addBed, deleteBed } = useBedContext();

  // Estados de Respaldo y Recuperación
  const [isExportingBackup, setIsExportingBackup] = useState(false);
  const [isRestoringBackup, setIsRestoringBackup] = useState(false);
  const [restoreConfirmData, setRestoreConfirmData] = useState<{
    patients: Array<Record<string, unknown>>;
    defaultData?: Partial<MedicoPrefill>;
    medicos?: MedicoCatalogItem[];
  } | null>(null);

  // Estados de AcheSwift
  const [isReconciling, setIsReconciling] = useState(false);
  const [reconcileStats, setReconcileStats] = useState<{
    imported: number;
    updated: number;
    skipped: number;
    total: number;
  } | null>(null);

  const isSavingRef = useRef(false);
  const hasLoadedRef = useRef(false);
  const activeTenantIdRef = useRef<string>(activeTenantId);
  const [customDomainMs, setCustomDomainMs] = useState<string>(() => {
    const active = tenantService.getActiveTenant();
    return active.hosting?.customDomainMediSwift || '';
  });
  const [checkingDns, setCheckingDns] = useState(false);
  const [dnsFeedback, setDnsFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [hostingRevision, setHostingRevision] = useState(0);

  useEffect(() => {
    if (!loading && !saving && !isSavingRef.current && !hasLoadedRef.current) {
      hasLoadedRef.current = true;
      setLocal(globalConfig);
    }
  }, [globalConfig, loading, saving]);

  // Mantener `local` sincronizado si el Diseñador de Formatos actualiza membrete/identidad
  useEffect(() => {
    const onPrintCfgChanged = (e: Event) => {
      if (isSavingRef.current) return;
      const detail = (e as CustomEvent<{
        tenantId?: string;
        institutionName?: string;
        subtitle?: string;
        address?: string;
        phone?: string;
        clues?: string;
        logoUrl?: string;
      }>).detail;
      if (!detail) return;
      if (
        detail.tenantId &&
        normalizeInstitutionId(detail.tenantId) !== normalizeInstitutionId(activeTenantIdRef.current)
      ) {
        return;
      }
      setLocal((prev) => ({
        ...prev,
        ...(detail.institutionName !== undefined ? { hospitalDisplayName: detail.institutionName } : {}),
        ...(detail.subtitle !== undefined ? { hospitalTagline: detail.subtitle } : {}),
        ...(detail.address !== undefined ? { hospitalAddress: detail.address } : {}),
        ...(detail.phone !== undefined ? { hospitalPhone: detail.phone } : {}),
        ...(detail.clues !== undefined ? { hospitalClues: detail.clues } : {}),
        ...(detail.logoUrl !== undefined ? { hospitalLogoUrl: detail.logoUrl } : {}),
      }));
    };
    window.addEventListener('mediswift_print_config_changed', onPrintCfgChanged);
    return () => window.removeEventListener('mediswift_print_config_changed', onPrintCfgChanged);
  }, []);

  useEffect(() => {
    const syncTenant = () => {
      if (isSavingRef.current) return;
      const current = tenantService.getActiveTenant();
      if (normalizeInstitutionId(current.id) === normalizeInstitutionId(activeTenantIdRef.current)) {
        return;
      }
      activeTenantIdRef.current = current.id;
      hasLoadedRef.current = false;
      setActiveTenantId(current.id);
      setLocal(loadCachedConfig(current.id));
      setMedicoDefaults(loadNom004Defaults(current.id));
      setMedicosCatalog(loadMedicosCatalog(current.id));
      setCustomDomainMs(current.hosting?.customDomainMediSwift || '');
      setDnsFeedback(null);
    };
    const unsub = tenantService.subscribe(syncTenant);
    window.addEventListener('mediswift_tenant_changed', syncTenant);
    return () => {
      unsub();
      window.removeEventListener('mediswift_tenant_changed', syncTenant);
    };
  }, []);

  // Cargar catálogo de médicos y prellenado NOM-004 desde IndexedDB particionado y /institutions/{id}/config/{catalogs,operations}
  useEffect(() => {
    const instId = normalizeInstitutionId(activeTenantId);
    const scopedStorage = createTenantStorage(instId);

    // 1. Rehidratar desde IndexedDB particionado (`mediswift_tenant_storage_v2`) si localStorage fue borrado
    void scopedStorage.idbGet<MedicoCatalogItem[]>('doctors_catalog').then((idbList) => {
      if (Array.isArray(idbList) && idbList.length > 0 && !scopedStorage.getJSON('doctors_catalog')) {
        setMedicosCatalog(idbList);
        scopedStorage.setJSON('doctors_catalog', idbList);
      }
    });
    void scopedStorage.idbGet<MedicoPrefill>('nom004_defaults').then((idbNom) => {
      if (idbNom && typeof idbNom === 'object' && !scopedStorage.getJSON('nom004_defaults')) {
        const merged = { ...loadNom004Defaults(activeTenantId), ...idbNom };
        setMedicoDefaults(merged);
        scopedStorage.setJSON('nom004_defaults', merged);
      }
    });

    // 2. Sincronizar desde Firestore canónico (`/institutions/{id}/config/catalogs` y `config/operations`)
    const fetchFirestoreDoctorSettings = async () => {
      if (!auth.currentUser || auth.currentUser.isAnonymous) return;
      try {
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
        const catalogsPath = tenantDatabaseBridge.getInstitutionConfigDocPath('catalogs', instId);
        const docMed = await getDoc(doc(targetDb, catalogsPath));
        if (docMed.exists()) {
          const data = docMed.data();
          const list = Array.isArray(data.doctors)
            ? (data.doctors as MedicoCatalogItem[])
            : Array.isArray(data.list)
              ? (data.list as MedicoCatalogItem[])
              : null;
          if (Array.isArray(list)) {
            setMedicosCatalog(list);
            scopedStorage.setJSON('doctors_catalog', list);
            void scopedStorage.idbSet('doctors_catalog', list);
          }
        }

        const opsPath = tenantDatabaseBridge.getInstitutionConfigDocPath('operations', instId);
        const docOps = await getDoc(doc(targetDb, opsPath));
        if (docOps.exists()) {
          const rawOps = docOps.data() as Record<string, unknown>;
          const data = (
            rawOps.nom004Defaults && typeof rawOps.nom004Defaults === 'object'
              ? rawOps.nom004Defaults
              : rawOps
          ) as Partial<MedicoPrefill>;
          if (data && typeof data === 'object') {
            const baseDefaults = loadNom004Defaults(activeTenantId);
            const merged: MedicoPrefill = {
              ...baseDefaults,
              med_nombre: data.med_nombre ?? baseDefaults.med_nombre,
              med_cedula: data.med_cedula ?? baseDefaults.med_cedula,
              med_universidad: data.med_universidad ?? baseDefaults.med_universidad,
              med_caracter: data.med_caracter ?? baseDefaults.med_caracter,
              med_sello: data.med_sello ?? baseDefaults.med_sello,
              med_estab: data.med_estab || baseDefaults.med_estab,
              med_dom: data.med_dom ?? baseDefaults.med_dom,
              habitus: data.habitus || SUGGESTED_NOM004_PREFILL.habitus,
              plan: data.plan || SUGGESTED_NOM004_PREFILL.plan,
              pronostico: data.pronostico || SUGGESTED_NOM004_PREFILL.pronostico,
              pronostico_fund: data.pronostico_fund || SUGGESTED_NOM004_PREFILL.pronostico_fund,
              estudios: data.estudios || SUGGESTED_NOM004_PREFILL.estudios,
            };
            setMedicoDefaults(merged);
            scopedStorage.setJSON('nom004_defaults', merged);
            void scopedStorage.idbSet('nom004_defaults', merged);
          }
        }
      } catch (err) {
        console.warn('Lectura de catálogo/prefill médico en Firestore no disponible:', err);
      }
    };
    void fetchFirestoreDoctorSettings();
  }, [activeTenantId]);

  // Vista previa en vivo cuando se cambia apariencia
  useEffect(() => {
    if (currentTab === 'apariencia') {
      applyAppConfigToDom(local);
      window.dispatchEvent(
        new CustomEvent('mediswift_sidebar_preview', {
          detail: { widthPx: local.sidebarWidthPx, logoHeightPx: local.sidebarLogoHeightPx },
        }),
      );
      return () => {
        applyAppConfigToDom(globalConfig);
        window.dispatchEvent(new CustomEvent('mediswift_sidebar_preview', { detail: null }));
      };
    }
  }, [local, globalConfig, currentTab]);

  const patch = (partial: Partial<AppConfig>) => setLocal((p) => ({ ...p, ...partial }));
  const patchMedico = (partial: Partial<MedicoPrefill>) =>
    setMedicoDefaults((p) => ({ ...p, ...partial }));

  const sectionsForRole = (role: UserRole): AppSection[] =>
    local.roleModules[role] ?? defaultConfigurableSections(role);

  const toggleRoleModule = (role: UserRole, section: AppSection) => {
    const current = sectionsForRole(role);
    const next = current.includes(section)
      ? current.filter((item) => item !== section)
      : [...current, section];
    patch({ roleModules: { ...local.roleModules, [role]: next } });
  };

  // Guardado centralizado unificado (escritura única vía `saveAppConfig` + `saveHospitalPrintConfig`, sin triple escritura)
  const handleSave = async () => {
    isSavingRef.current = true;
    setSaving(true);
    const currentTenant = tenantService.getActiveTenant();
    const targetTenantId = normalizeInstitutionId(currentTenant.id);
    const isFlagship = targetTenantId === 'mediswift-flagship';
    const cleanedLocal = cleanFirestoreData(local);
    const cleanedDomain = customDomainMs.trim() ? normalizeDomainInput(customDomainMs) : '';
    if (cleanedDomain && !isValidHostname(cleanedDomain)) {
      onNotify('Ingresa un dominio válido (ej. portal.mihospital.com) sin https:// ni rutas.', 'error');
      setSaving(false);
      isSavingRef.current = false;
      return;
    }

    try {
      const scopedStorage = createTenantStorage(targetTenantId);
      const prefKey = getTenantPreferencesKey(targetTenantId);
      const presetPalette = THEME_PRESET_PALETTES[cleanedLocal.themePreset] || THEME_PRESET_PALETTES.clinical;
      const displayName =
        cleanedLocal.hospitalDisplayName !== undefined
          ? cleanedLocal.hospitalDisplayName.trim()
          : currentTenant.name;
      const effectiveName =
        displayName || currentTenant.name || (isFlagship ? 'MediSwift Clinical Platform' : targetTenantId);
      const effectiveShortName =
        displayName && displayName !== currentTenant.name
          ? displayName.replace(/^Hospital\s+/i, '').trim() || displayName
          : currentTenant.shortName;
      // Borrado explícito de logo: respetar `""` con `!== undefined` (nunca `||`)
      const effectiveLogoUrl: string =
        cleanedLocal.hospitalLogoUrl !== undefined
          ? cleanedLocal.hospitalLogoUrl
          : (currentTenant.logoUrl ?? '');

      const resolvedPrimary = cleanedLocal.shellPrimary || currentTenant.theme.primary || presetPalette.primary;
      const resolvedNavy = cleanedLocal.shellNavy || currentTenant.theme.navy || presetPalette.navy;
      const resolvedAccent = cleanedLocal.shellAccent || currentTenant.theme.accent || presetPalette.accent;
      const resolvedBgLight = cleanedLocal.useCustomShellSurfaces
        ? (cleanedLocal.shellBgLight || currentTenant.theme.bgLight || presetPalette.bgLight)
        : presetPalette.bgLight;
      const resolvedBgDark = cleanedLocal.useCustomShellSurfaces
        ? (cleanedLocal.shellBgDark || currentTenant.theme.bgDark || presetPalette.bgDark)
        : presetPalette.bgDark;
      const resolvedSurfaceLight = cleanedLocal.useCustomShellSurfaces
        ? (cleanedLocal.shellSurfaceLight || currentTenant.theme.surfaceLight || presetPalette.surfaceLight)
        : presetPalette.surfaceLight;
      const resolvedSurfaceDark = cleanedLocal.useCustomShellSurfaces
        ? (cleanedLocal.shellSurfaceDark || currentTenant.theme.surfaceDark || presetPalette.surfaceDark)
        : presetPalette.surfaceDark;

      const normalizedConfigToSave: AppConfig = cleanFirestoreData({
        ...cleanedLocal,
        hospitalDisplayName: effectiveName,
        hospitalLogoUrl: effectiveLogoUrl,
        shellPrimary: resolvedPrimary,
        shellNavy: resolvedNavy,
        shellAccent: resolvedAccent,
        shellBgLight: resolvedBgLight,
        shellBgDark: resolvedBgDark,
        shellSurfaceLight: resolvedSurfaceLight,
        shellSurfaceDark: resolvedSurfaceDark,
      });

      const nextDefaults = cleanFirestoreData({
        ...medicoDefaults,
        med_estab: displayName || medicoDefaults.med_estab,
        med_dom: cleanedLocal.hospitalAddress ?? medicoDefaults.med_dom,
      });
      setMedicoDefaults(nextDefaults);

      // 1. Guardar defaults NOM-004 en storage particionado + IDB v2
      scopedStorage.setJSON('nom004_defaults', nextDefaults);
      void scopedStorage.idbSet('nom004_defaults', nextDefaults);
      try {
        localStorage.setItem(prefKey, JSON.stringify(normalizedConfigToSave));
      } catch {
        /* ignore localStorage quota */
      }

      const nextHosting = cleanedDomain
        ? buildDefaultHostingConfig(targetTenantId, {
            ...currentTenant.hosting,
            enabled: true,
            customDomainMediSwift: cleanedDomain,
            status: currentTenant.hosting?.status === 'active' ? 'active' : 'pending_dns',
          })
        : currentTenant.hosting
          ? buildDefaultHostingConfig(targetTenantId, {
              ...currentTenant.hosting,
              customDomainMediSwift: undefined,
            })
          : undefined;

      // 2. Servicio único de persistencia (`saveAppConfig`): escribe 1 sola vez en config/design, config/operations, /institutions/{id}, IDB v2 y BroadcastChannel
      await saveAppConfig(normalizedConfigToSave, targetTenantId, {
        shortName: effectiveShortName,
        ...(nextHosting ? { hosting: nextHosting as unknown as Record<string, unknown> } : {}),
        nom004Defaults: nextDefaults as unknown as Record<string, unknown>,
      });

      if (cleanedDomain) {
        try {
          const updatedTenantForRoute = {
            ...currentTenant,
            name: effectiveName,
            shortName: effectiveShortName,
            logoUrl: effectiveLogoUrl,
            ...(nextHosting ? { hosting: nextHosting } : {}),
          };
          const routePayload = buildDomainRoutePayload(cleanedDomain, updatedTenantForRoute, {
            appTarget: 'mediswift',
            status: nextHosting?.status === 'active' ? 'active' : 'pending_dns',
          });
          const routesDb = tenantDatabaseBridge.getGlobalPlatformFirestore('domain_routes');
          await setDoc(doc(routesDb, 'domain_routes', cleanedDomain), cleanFirestoreData(routePayload), { merge: true });
        } catch {
          /* ignore domain_routes write for non-SuperAdmin or offline */
        }
      }

      // 3. Sincronizar congruencia con `config/print` e institución clínica local (sin relanzar escritura duplicada a `tenantService`/`config/design`)
      try {
        const currentPrintCfg = getHospitalPrintConfig(targetTenantId);
        saveHospitalPrintConfig(targetTenantId, {
          ...currentPrintCfg,
          tenantId: targetTenantId,
          institutionName: effectiveName,
          subtitle: cleanedLocal.hospitalTagline ?? '',
          address: cleanedLocal.hospitalAddress ?? '',
          phone: cleanedLocal.hospitalPhone ?? '',
          clues: cleanedLocal.hospitalClues ?? '',
          sanitaryRegistry: cleanedLocal.hospitalOid ?? '',
          licenciaSanitaria: cleanedLocal.hospitalLicenciaSanitaria ?? '',
          responsableSanitario: cleanedLocal.hospitalResponsableSanitario ?? '',
          cedulaResponsable: cleanedLocal.hospitalCedulaResponsable ?? '',
          rfc: cleanedLocal.hospitalRfc ?? '',
          oid: cleanedLocal.hospitalOid ?? '',
          logoUrl: effectiveLogoUrl,
        });
        clinicalInstitutionService.saveInstitution({
          id: targetTenantId === 'mediswift-flagship' ? 'mediswift-general' : targetTenantId,
          name: effectiveName,
          logoUrl: effectiveLogoUrl,
          address: cleanedLocal.hospitalAddress ?? '',
          phone: cleanedLocal.hospitalPhone ?? '',
          tagline: cleanedLocal.hospitalTagline ?? '',
          clues: cleanedLocal.hospitalClues ?? '',
          oid: cleanedLocal.hospitalOid ?? '',
          licenciaSanitaria: cleanedLocal.hospitalLicenciaSanitaria ?? '',
          responsableSanitario: cleanedLocal.hospitalResponsableSanitario ?? '',
          cedulaResponsable: cleanedLocal.hospitalCedulaResponsable ?? '',
          rfc: cleanedLocal.hospitalRfc ?? '',
          emailContacto: cleanedLocal.hospitalEmail ?? '',
          primaryColor: resolvedPrimary,
          skipTenantSync: true,
          skipCloudWrite: true,
        });
      } catch (syncErr) {
        console.warn('Error sincronizando formato de impresión:', syncErr);
      }

      void logClinicalEvent('ceo_config_change', 'admin', activeTenantId, {
        action: 'save_general_settings',
        displayName: displayName || effectiveName,
      });

      onNotify(
        `Configuración de "${displayName || effectiveName}" guardada exitosamente y protegida de sobreescritura.`,
        'success',
      );
    } catch (e) {
      console.warn('Error en guardado general:', e);
      onNotify(
        `Preferencias de "${local.hospitalDisplayName || currentTenant.name}" respaldadas en este dispositivo (IndexedDB).`,
        'warning',
      );
    } finally {
      setSaving(false);
      setTimeout(() => {
        isSavingRef.current = false;
      }, 600);
    }
  };

  // Agregar médico al catálogo institucional (unificado en `doctors_catalog` + `config/catalogs` + BroadcastChannel particionado)
  const handleAddDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDoctor.nombre.trim() || !newDoctor.cedula.trim()) {
      onNotify('El nombre y la cédula son obligatorios.', 'error');
      return;
    }
    const item: MedicoCatalogItem = {
      id: 'med_' + Date.now().toString(36),
      nombre: newDoctor.nombre.trim(),
      cedula: newDoctor.cedula.trim(),
      universidad: newDoctor.universidad.trim(),
      caracter: newDoctor.caracter.trim(),
      activo: true,
      createdAt: new Date().toISOString(),
    };
    const nextList = cleanFirestoreData([...medicosCatalog, item]);
    setMedicosCatalog(nextList);
    const instId = normalizeInstitutionId(activeTenantId);
    const scopedStorage = createTenantStorage(instId);
    try {
      scopedStorage.setJSON('doctors_catalog', nextList);
      void scopedStorage.idbSet('doctors_catalog', nextList);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const catalogsPath = tenantDatabaseBridge.getInstitutionConfigDocPath('catalogs', instId);
      await setDoc(
        doc(targetDb, catalogsPath),
        { doctors: nextList, list: nextList, tenantId: instId, institutionId: instId, updatedAt: new Date().toISOString() },
        { merge: true },
      );
      const ch = scopedStorage.createChannel('mediswift_doctors_sync');
      ch.postMessage({ type: 'DOCTORS_UPDATED', institutionId: instId, tenantId: instId, timestamp: Date.now() });
      ch.close();
    } catch {
      /* ignore offline catalog sync */
    }
    setNewDoctor({ nombre: '', cedula: '', universidad: '', caracter: '' });
    setShowAddDoctorForm(false);
    onNotify(`Dr(a). ${item.nombre} agregado al catálogo de firmantes.`, 'success');
  };

  // Activar médico en esta terminal (persiste en `/institutions/{id}/config/operations`, nunca en `settings/*`)
  const handleActivateDoctor = (docItem: MedicoCatalogItem) => {
    const updated: MedicoPrefill = cleanFirestoreData({
      ...medicoDefaults,
      med_nombre: docItem.nombre.startsWith('Dr') ? docItem.nombre : `Dr(a). ${docItem.nombre}`,
      med_cedula: docItem.cedula,
      med_universidad: docItem.universidad || '',
      med_caracter: docItem.caracter || '',
    });
    setMedicoDefaults(updated);
    const instId = normalizeInstitutionId(activeTenantId);
    const scopedStorage = createTenantStorage(instId);
    scopedStorage.setJSON('nom004_defaults', updated);
    void scopedStorage.idbSet('nom004_defaults', updated);
    if (auth.currentUser && !auth.currentUser.isAnonymous) {
      try {
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
        const opsPath = tenantDatabaseBridge.getInstitutionConfigDocPath('operations', instId);
        void setDoc(
          doc(targetDb, opsPath),
          cleanFirestoreData({
            institutionId: instId,
            nom004Defaults: updated,
            updatedAt: new Date().toISOString(),
          }),
          { merge: true },
        ).catch(() => {});
      } catch {
        /* ignore offline */
      }
    }
    onNotify(`Médico activo actualizado: ${docItem.nombre} (${docItem.cedula}).`, 'success');
  };

  // Eliminar médico del catálogo (unificado en `doctors_catalog` + `config/catalogs` + BroadcastChannel particionado)
  const handleDeleteDoctor = async (id: string, nombre: string) => {
    if (!confirm(`¿Eliminar al Dr(a). ${nombre} del catálogo institucional?`)) return;
    const nextList = cleanFirestoreData(medicosCatalog.filter((m) => m.id !== id));
    setMedicosCatalog(nextList);
    const instId = normalizeInstitutionId(activeTenantId);
    const scopedStorage = createTenantStorage(instId);
    try {
      scopedStorage.setJSON('doctors_catalog', nextList);
      void scopedStorage.idbSet('doctors_catalog', nextList);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const catalogsPath = tenantDatabaseBridge.getInstitutionConfigDocPath('catalogs', instId);
      await setDoc(
        doc(targetDb, catalogsPath),
        { doctors: nextList, list: nextList, tenantId: instId, institutionId: instId, updatedAt: new Date().toISOString() },
        { merge: true },
      );
      const ch = scopedStorage.createChannel('mediswift_doctors_sync');
      ch.postMessage({ type: 'DOCTORS_UPDATED', institutionId: instId, tenantId: instId, timestamp: Date.now() });
      ch.close();
    } catch {
      /* ignore offline catalog sync */
    }
    onNotify(`Dr(a). ${nombre} removido del catálogo.`, 'success');
  };

  // Exportar respaldo JSON completo (aislado por institución, solo administradores)
  const handleExportBackup = async () => {
    if (!isAdmin) {
      onNotify('Solo el personal administrador puede exportar respaldos institucionales.', 'error');
      return;
    }
    try {
      setIsExportingBackup(true);
      onNotify('Generando archivo de respaldo institucional...', 'warning');
      const instId = normalizeInstitutionId(activeTenantId);
      const patientsCol = tenantDatabaseBridge.getCollectionNamespace('patients', instId);
      let patients: Array<Record<string, unknown>> = [];
      if (auth.currentUser && !auth.currentUser.isAnonymous) {
        try {
          const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
          const snap = await getDocs(collection(targetDb, patientsCol));
          patients = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        } catch {
          /* ignore remote backup read error */
        }
      }
      if (patients.length === 0) {
        try {
          const cached = createTenantStorage(instId).getJSON<Array<Record<string, unknown>>>('patients_cache');
          if (Array.isArray(cached)) patients = cached;
        } catch {
          /* ignore cache read error */
        }
      }

      const backupPayload = {
        metadata: {
          app: 'MediSwift HIS',
          schema: '2.0-nom004-nom024',
          institutionId: instId,
          tenantId: instId,
          hospital: local.hospitalDisplayName,
          clues: local.hospitalClues || '',
          oid: local.hospitalOid || '',
          exportedAt: new Date().toISOString(),
          totalPatients: patients.length,
          totalBeds: beds.length,
        },
        patients,
        medicoDefaults,
        medicosCatalog,
        beds,
        config: local,
      };

      const blob = new Blob([JSON.stringify(backupPayload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `MediSwift_Respaldo_Clinico_${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify(`Respaldo generado con éxito (${patients.length} pacientes exportados).`, 'success');
    } catch (err) {
      console.error('Error al exportar respaldo:', err);
      onNotify('Error al generar el respaldo de la base de datos.', 'error');
    } finally {
      setIsExportingBackup(false);
    }
  };

  // Manejo de archivo JSON de respaldo seleccionado (aislamiento estricto por institutionId)
  const handleFileRestoreSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) {
      onNotify('Solo el personal administrador puede restaurar respaldos institucionales.', 'error');
      e.target.value = '';
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text) as {
          metadata?: { institutionId?: string; tenantId?: string; hospital?: string };
          patients?: Array<Record<string, unknown>>;
          pacientes?: Array<Record<string, unknown>>;
          medicoDefaults?: Partial<MedicoPrefill>;
          defaults?: { data?: Partial<MedicoPrefill> };
          medicosCatalog?: MedicoCatalogItem[];
          medicos?: MedicoCatalogItem[];
        };

        const activeInstId = normalizeInstitutionId(activeTenantId);
        const rawBackupInst = parsed?.metadata?.institutionId || parsed?.metadata?.tenantId || '';
        if (!rawBackupInst) {
          throw new Error(
            'Respaldo rechazado por seguridad multi-tenant: el archivo JSON no incluye metadata.institutionId.',
          );
        }
        const backupInstId = normalizeInstitutionId(String(rawBackupInst));
        if (backupInstId !== activeInstId) {
          throw new Error(
            `Aislamiento multi-tenant: este respaldo pertenece a "${backupInstId}" y no puede restaurarse en "${activeInstId}".`,
          );
        }

        let patientsList: Array<Record<string, unknown>> = [];
        if (Array.isArray(parsed)) {
          patientsList = parsed as Array<Record<string, unknown>>;
        } else if (Array.isArray(parsed.patients)) {
          patientsList = parsed.patients;
        } else if (Array.isArray(parsed.pacientes)) {
          patientsList = parsed.pacientes;
        }

        const foreignPatient = patientsList.find((p) => {
          const itemInst = p?.institutionId || p?.tenantId || p?.clinicId;
          return itemInst && normalizeInstitutionId(String(itemInst)) !== activeInstId;
        });
        if (foreignPatient) {
          const foreignId = normalizeInstitutionId(
            String(foreignPatient.institutionId || foreignPatient.tenantId || foreignPatient.clinicId),
          );
          throw new Error(
            `Aislamiento multi-tenant: se detectó un expediente perteneciente a "${foreignId}" dentro del respaldo.`,
          );
        } else {
          throw new Error('Estructura de respaldo no válida. No se encontró la lista de pacientes.');
        }

        if (patientsList.length === 0) {
          onNotify('El archivo de respaldo no contiene pacientes registrados.', 'warning');
          return;
        }

        setRestoreConfirmData({
          patients: patientsList,
          defaultData: parsed.medicoDefaults || parsed.defaults?.data,
          medicos: parsed.medicosCatalog || parsed.medicos,
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Archivo inválido';
        onNotify(`Error al leer archivo JSON: ${msg}`, 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Ejecución de la restauración
  const handleExecuteRestore = async () => {
    if (!isAdmin) {
      onNotify('Solo el personal administrador puede ejecutar restauraciones.', 'error');
      return;
    }
    if (!restoreConfirmData) return;
    setIsRestoringBackup(true);
    onNotify(`Restaurando ${restoreConfirmData.patients.length} pacientes en Firestore...`, 'warning');
    let imported = 0;
    try {
      const instId = normalizeInstitutionId(activeTenantId);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const patientsCol = tenantDatabaseBridge.getCollectionNamespace('patients', instId);
      for (const p of restoreConfirmData.patients) {
        const id = String(p.id || p.folio || '').trim();
        if (!id) continue;
        await setDoc(doc(targetDb, patientsCol, id), cleanFirestoreData({ ...p, institutionId: instId, tenantId: instId, clinicId: instId }), { merge: true });
        imported++;
      }
      if (restoreConfirmData.defaultData) {
        const cleanedDefault = cleanFirestoreData(restoreConfirmData.defaultData);
        const mergedDefault = { ...loadNom004Defaults(activeTenantId), ...cleanedDefault };
        const nomKey = getNom004Key(activeTenantId);
        createTenantStorage(instId).setJSON('nom004_defaults', mergedDefault);
        localStorage.setItem(nomKey, JSON.stringify(mergedDefault));
        void idbSetSetting(nomKey, mergedDefault);
        setMedicoDefaults(mergedDefault);
        const opsPath = tenantDatabaseBridge.getInstitutionConfigDocPath('operations', instId);
        await setDoc(
          doc(targetDb, opsPath),
          { ...cleanedDefault, tenantId: instId, institutionId: instId, updatedAt: new Date().toISOString() },
          { merge: true },
        );
      }
      if (restoreConfirmData.medicos && Array.isArray(restoreConfirmData.medicos)) {
        const cleanedMedicos = cleanFirestoreData(restoreConfirmData.medicos);
        const scopedStorage = createTenantStorage(instId);
        scopedStorage.setJSON('doctors_catalog', cleanedMedicos);
        void scopedStorage.idbSet('doctors_catalog', cleanedMedicos);
        setMedicosCatalog(cleanedMedicos);
        const catalogsPath = tenantDatabaseBridge.getInstitutionConfigDocPath('catalogs', instId);
        await setDoc(
          doc(targetDb, catalogsPath),
          { list: cleanedMedicos, doctors: cleanedMedicos, tenantId: instId, institutionId: instId, updatedAt: new Date().toISOString() },
          { merge: true },
        );
        const ch = scopedStorage.createChannel('mediswift_doctors_sync');
        ch.postMessage({ type: 'DOCTORS_UPDATED', institutionId: instId, tenantId: instId, timestamp: Date.now() });
        ch.close();
      }
      void logClinicalEvent('ceo_config_change', 'admin', instId, {
        action: 'restore_backup_json',
        importedPatients: imported,
      });
      onNotify(`Restauración exitosa: ${imported} registros integrados en la base de datos.`, 'success');
      setRestoreConfirmData(null);
    } catch (err) {
      console.error('Error restaurando pacientes:', err);
      onNotify('Ocurrió un error al restaurar algunos pacientes en la base de datos.', 'error');
    } finally {
      setIsRestoringBackup(false);
    }
  };

  // Reconciliación con Ache-Swift
  const handleReconcileAcheSwift = async () => {
    setIsReconciling(true);
    onNotify('Iniciando reconciliación cruzada con AcheSwift...', 'warning');
    try {
      const { AcheSwiftSyncService } = await import('../services/acheSwiftSyncService');
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(activeTenantId);
      const res = await AcheSwiftSyncService.reconcileAllAcheSwiftPatients(targetDb);
      setReconcileStats(res);
      onNotify(
        `AcheSwift: ${res.imported} nuevos, ${res.updated} actualizados, ${res.skipped} sin cambio.`,
        'success',
      );
    } catch (err) {
      console.error(err);
      onNotify('Error al reconciliar expedientes con AcheSwift.', 'error');
    } finally {
      setIsReconciling(false);
    }
  };

  // Limpieza de memoria caché (resguardando configuraciones en IndexedDB antes de recargar)
  const handleClearCache = async () => {
    if (
      !confirm(
        '¿Desea limpiar la memoria caché de la aplicación y recargar? Sus configuraciones de marca, formatos y datos clínicos están protegidos en IndexedDB y Firestore.',
      )
    )
      return;
    try {
      const prefKey = getTenantPreferencesKey(activeTenantId);
      const nomKey = getNom004Key(activeTenantId);
      const medKey = getMedicosCatalogKey(activeTenantId);
      await Promise.all([
        idbSetSetting(prefKey, cleanFirestoreData(local)),
        idbSetSetting(nomKey, cleanFirestoreData(medicoDefaults)),
        idbSetSetting(medKey, cleanFirestoreData(medicosCatalog)),
      ]);
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map((name) => caches.delete(name)));
      }
      localStorage.removeItem('mediswift_pending_sync');
      onNotify('Caché de archivos purgada correctamente. Configuraciones resguardadas. Recargando...', 'success');
      setTimeout(() => window.location.reload(), 800);
    } catch {
      onNotify('No se pudo limpiar la caché automáticamente.', 'error');
    }
  };

  // Bloqueo instantáneo de pantalla (NOM-024)
  const handleLockScreen = () => {
    localStorage.setItem('mediswift_station_locked', 'true');
    window.dispatchEvent(new Event('mediswift_lock_station'));
    onNotify('Estación asegurada con éxito.', 'success');
  };

  // Métricas de camas
  const bedStats = useMemo(() => {
    const total = beds.length;
    const ocupadas = beds.filter((b) => b.status === 'ocupada').length;
    const disponibles = beds.filter((b) => b.status === 'disponible').length;
    const mantenimiento = total - (ocupadas + disponibles);
    const porcentaje = total > 0 ? Math.round((ocupadas / total) * 100) : 0;
    return { total, ocupadas, disponibles, mantenimiento, porcentaje };
  }, [beds]);

  const filteredBeds = useMemo(() => {
    if (bedAreaFilter === 'all') return beds;
    return beds.filter((b) => b.areaId === bedAreaFilter);
  }, [beds, bedAreaFilter]);

  if (loading) {
    return <p className={`p-8 text-sm ${theme.muted}`}>Cargando configuración institucional…</p>;
  }

  return (
    <div className={`${isAdmin ? 'max-w-5xl' : 'max-w-4xl'} mx-auto pb-12 space-y-6`}>
      {/* Encabezado Principal */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className={`text-xl font-bold uppercase tracking-wide flex items-center gap-2 ${theme.text}`}>
            <Settings2 className="w-5 h-5 text-mdc-blue" strokeWidth={1.75} />
            Configuración y Gobernanza Hospitalaria
          </h2>
          <p className={`mt-1 text-xs sm:text-sm ${theme.muted}`}>
            Control central de identidad, médicos firmantes, censos, respaldos y ergonomía clínica.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLockScreen}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 text-xs font-semibold flex items-center gap-1.5 shadow-xs"
            title="Asegurar pantalla de la estación clínica de inmediato"
          >
            <Lock className="w-3.5 h-3.5 text-amber-600" />
            <span>Bloquear Terminal</span>
          </button>
        </div>
      </div>

      {error && (
        <p className="text-xs text-amber-700 bg-amber-50 dark:bg-amber-900/30 border border-amber-300 rounded-lg px-3.5 py-2.5">
          Aviso del sistema: {error}
        </p>
      )}

      {/* Selector de Pestañas de Configuración Reorganizado y Accesible (1 a 7) */}
      <div className={`flex flex-wrap gap-1.5 p-1.5 rounded-2xl border ${theme.panel} ${theme.border}`}>
        <button
          type="button"
          onClick={() => setCurrentTab('identidad')}
          className={`flex-1 min-w-[130px] py-2 px-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
            currentTab === 'identidad'
              ? 'bg-mdc-teal text-white shadow-sm'
              : `${theme.muted} hover:${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>1. Identidad y Membrete</span>
        </button>

        <button
          type="button"
          onClick={() => setCurrentTab('medico')}
          className={`flex-1 min-w-[130px] py-2 px-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
            currentTab === 'medico'
              ? 'bg-mdc-teal text-white shadow-sm'
              : `${theme.muted} hover:${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`
          }`}
        >
          <Stethoscope className="w-4 h-4" />
          <span>2. Médicos y Personal</span>
        </button>

        <button
          type="button"
          onClick={() => setCurrentTab('formatos')}
          className={`flex-1 min-w-[130px] py-2 px-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
            currentTab === 'formatos'
              ? 'bg-mdc-teal text-white shadow-sm'
              : `${theme.muted} hover:${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`
          }`}
        >
          <Printer className="w-4 h-4" />
          <span>3. Formatos y Seguros</span>
        </button>

        <button
          type="button"
          onClick={() => setCurrentTab('camas')}
          className={`flex-1 min-w-[130px] py-2 px-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
            currentTab === 'camas'
              ? 'bg-mdc-teal text-white shadow-sm'
              : `${theme.muted} hover:${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`
          }`}
        >
          <Bed className="w-4 h-4" />
          <span>4. Camas y Censo</span>
        </button>

        <button
          type="button"
          onClick={() => setCurrentTab('apariencia')}
          className={`flex-1 min-w-[130px] py-2 px-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
            currentTab === 'apariencia'
              ? 'bg-mdc-teal text-white shadow-sm'
              : `${theme.muted} hover:${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`
          }`}
        >
          <Palette className="w-4 h-4" />
          <span>5. Apariencia y Ergonomía</span>
        </button>

        <button
          type="button"
          onClick={() => setCurrentTab('auditoria')}
          className={`flex-1 min-w-[130px] py-2 px-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
            currentTab === 'auditoria'
              ? 'bg-mdc-teal text-white shadow-sm'
              : `${theme.muted} hover:${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>6. Permisos y Auditoría</span>
        </button>

        <button
          type="button"
          onClick={() => setCurrentTab('nube')}
          className={`flex-1 min-w-[130px] py-2 px-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
            currentTab === 'nube'
              ? 'bg-mdc-teal text-white shadow-sm'
              : `${theme.muted} hover:${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`
          }`}
        >
          <RefreshCw className="w-4 h-4" />
          <span>7. Nube y Respaldo</span>
        </button>
      </div>

      {/* =========================================================================
          PESTAÑA 1: IDENTIDAD Y MEMBRETE CLÍNICO
         ========================================================================= */}
      {currentTab === 'identidad' && (
        <div className="space-y-6">
          <section className={`rounded-xl border overflow-hidden ${theme.panel} space-y-4`}>
            <header className={`px-4 py-3 border-b flex items-center gap-2 ${theme.border}`}>
              <Building2 className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
              <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Datos Oficiales y Membretes Institucionales</h3>
            </header>
            <div className="p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block">
                  <span className={`text-xs font-bold uppercase ${theme.muted}`}>Nombre Oficial de la Institución</span>
                  <input
                    type="text"
                    value={local.hospitalDisplayName}
                    onChange={(e) => patch({ hospitalDisplayName: e.target.value })}
                    className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
                    placeholder=""
                  />
                </label>
                <label className="block">
                  <span className={`text-xs font-bold uppercase ${theme.muted}`}>Lema / Eslogan Institucional</span>
                  <input
                    type="text"
                    value={local.hospitalTagline}
                    onChange={(e) => patch({ hospitalTagline: e.target.value })}
                    className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
                    placeholder=""
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block">
                  <span className={`text-xs font-bold uppercase ${theme.muted}`}>Dirección Física del Establecimiento</span>
                  <input
                    type="text"
                    value={local.hospitalAddress}
                    onChange={(e) => patch({ hospitalAddress: e.target.value })}
                    className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
                    placeholder=""
                  />
                </label>
                <label className="block">
                  <span className={`text-xs font-bold uppercase ${theme.muted}`}>Ciudad / Entidad Federativa</span>
                  <input
                    type="text"
                    value={local.hospitalLocation}
                    onChange={(e) => patch({ hospitalLocation: e.target.value })}
                    className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
                    placeholder=""
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <label className="block">
                  <span className={`text-xs font-bold uppercase ${theme.muted}`}>Teléfono de Contacto y Conmutador</span>
                  <input
                    type="text"
                    value={local.hospitalPhone}
                    onChange={(e) => patch({ hospitalPhone: e.target.value })}
                    className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
                    placeholder=""
                  />
                </label>
                <label className="block">
                  <span className={`text-xs font-bold uppercase ${theme.muted}`}>Teléfono de Urgencias 24h</span>
                  <input
                    type="text"
                    value={local.hospitalEmergencyPhone || ''}
                    onChange={(e) => patch({ hospitalEmergencyPhone: e.target.value })}
                    className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
                    placeholder=""
                  />
                </label>
                <label className="block">
                  <span className={`text-xs font-bold uppercase ${theme.muted}`}>Correo Electrónico Institucional</span>
                  <input
                    type="email"
                    value={local.hospitalEmail || ''}
                    onChange={(e) => patch({ hospitalEmail: e.target.value })}
                    className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
                    placeholder=""
                  />
                </label>
              </div>
                <div className="md:col-span-2 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className={`text-xs font-bold uppercase ${theme.muted}`}>
                        Logotipo e Identidad Institucional
                      </span>
                      <p className={`text-[11px] ${theme.muted} mt-0.5`}>
                        Admite vector SVG de máxima nitidez o imagen PNG/JPG. Se estampa en el login, encabezados y membretes oficiales.
                      </p>
                    </div>
                    {local.hospitalLogoUrl ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        <CheckCircle2 className="w-3 h-3" /> Logotipo Personalizado Activo
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                        Logotipo Clínico Predeterminado (Vector Universal)
                      </span>
                    )}
                  </div>

                  {/* Previsualización en Vivo */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {/* Fondo Claro (Documentos impresos / Recetas) */}
                    <div className="p-3 rounded-lg border border-slate-200 bg-white text-center flex flex-col items-center justify-center min-h-[90px] shadow-2xs">
                      <span className="text-[10px] uppercase font-bold text-slate-400 mb-1">Vista Previa: Documentos Oficiales (Fondo Blanco)</span>
                      {local.hospitalLogoUrl ? (
                        <img
                          src={local.hospitalLogoUrl}
                          alt="Logotipo del hospital"
                          className="h-12 max-w-[200px] object-contain"
                        />
                      ) : (
                        <BrandLogo className="h-12 max-w-[200px]" plain />
                      )}
                    </div>
                    {/* Fondo Oscuro (Pantalla de Login / Tema Marino) */}
                    <div className="p-3 rounded-lg border border-slate-800 bg-[#0B2F64] text-center flex flex-col items-center justify-center min-h-[90px] shadow-2xs">
                      <span className="text-[10px] uppercase font-bold text-slate-300/80 mb-1">Vista Previa: Pantalla de Acceso (Fondo Oscuro)</span>
                      {local.hospitalLogoUrl ? (
                        <img
                          src={local.hospitalLogoUrl}
                          alt="Logotipo del hospital"
                          className="h-12 max-w-[200px] object-contain drop-shadow-md"
                        />
                      ) : (
                        <BrandLogo className="h-12 max-w-[200px]" onDark />
                      )}
                    </div>
                  </div>

                  {/* Carga a Firebase Storage (/institutions/{id}/branding/*) con sanitización SVG y cero Base64 pesado */}
                  <InstitutionImageSlotPicker
                    theme={theme}
                    institutionId={activeTenantId}
                    slot="logo"
                    title="Logotipo Principal Institucional"
                    description="Se sube de forma segura a Storage (PNG, SVG sanitizado, JPG o WebP) para encabezado, login y documentos impresos."
                    value={local.hospitalLogoUrl || ''}
                    hospitalName={local.hospitalDisplayName || tenantService.getActiveTenant().shortName}
                    onChange={(res) => patch({ hospitalLogoUrl: res.url })}
                    onClear={() => {
                      patch({ hospitalLogoUrl: '' });
                      onNotify('Logotipo restablecido. Haz clic en "Guardar Configuración" para confirmar.', 'warning');
                    }}
                    onNotify={onNotify}
                  />

                  {/* Icono de Pestaña Superior Web e Icono de Escritorio / Celular (Web App) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <InstitutionImageSlotPicker
                      theme={theme}
                      institutionId={activeTenantId}
                      slot="favicon"
                      title="Icono de Pestaña Superior Web (Favicon)"
                      description="Se muestra arriba en la pestaña del navegador al navegar por la web y dentro de la app."
                      value={local.hospitalFaviconUrl || ''}
                      fallbackPreview={local.hospitalAppIconUrl || local.hospitalLogoUrl}
                      hospitalName={local.hospitalDisplayName || tenantService.getActiveTenant().shortName}
                      onChange={(res) => patch({ hospitalFaviconUrl: res.url })}
                      onClear={() => patch({ hospitalFaviconUrl: '' })}
                      onNotify={onNotify}
                    />
                    <InstitutionImageSlotPicker
                      theme={theme}
                      institutionId={activeTenantId}
                      slot="appIcon"
                      title="Icono de Escritorio PC / Menú y Celulares"
                      description="Imagen que se usa como icono al descargar esta página como Web App en PC, Android o iPhone/iPad."
                      value={local.hospitalAppIconUrl || ''}
                      fallbackPreview={local.hospitalFaviconUrl || local.hospitalLogoUrl}
                      hospitalName={local.hospitalDisplayName || tenantService.getActiveTenant().shortName}
                      onChange={(res) =>
                        patch({
                          hospitalAppIconUrl: res.url,
                          hospitalAppIcon192Url: res.icon192Url || '',
                          hospitalAppIcon512Url: res.icon512Url || '',
                          hospitalAppleTouchIconUrl: res.appleTouchIconUrl || '',
                        })
                      }
                      onClear={() =>
                        patch({
                          hospitalAppIconUrl: '',
                          hospitalAppIcon192Url: '',
                          hospitalAppIcon512Url: '',
                          hospitalAppleTouchIconUrl: '',
                        })
                      }
                      onNotify={onNotify}
                    />
                  </div>
                </div>

              {/* Página Independiente y Dominio Propio del Hospital */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className={`text-xs font-bold uppercase tracking-wider ${theme.text}`}>
                      Página Web Independiente y Dominio Propio
                    </h4>
                    <p className={`text-[11px] ${theme.muted} mt-0.5`}>
                      URLs dedicadas de esta institución para evitar cualquier cruce de datos o marcas con otros hospitales.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const exclusive = getInstitutionExclusiveUrls(
                        activeTenantId,
                        {
                          ...tenantService.getActiveTenant().hosting,
                          customDomainMediSwift: customDomainMs.trim() ? normalizeDomainInput(customDomainMs) : undefined,
                        },
                        getAgentsEdgeBaseDomain(),
                      );
                      if (navigator.clipboard?.writeText) {
                        void navigator.clipboard.writeText(exclusive.mediSwiftUrl);
                        onNotify(`URL exclusiva activa copiada: ${exclusive.mediSwiftUrl}`, 'success');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-xs font-bold cursor-pointer"
                  >
                    <LinkIcon className="w-3.5 h-3.5" />
                    <span>Copiar URL Exclusiva</span>
                  </button>
                </div>

                {(() => {
                  void hostingRevision;
                  const activeTenant = tenantService.getActiveTenant();
                  const exclusive = getInstitutionExclusiveUrls(
                    activeTenantId,
                    {
                      ...activeTenant.hosting,
                      customDomainMediSwift: customDomainMs.trim() ? normalizeDomainInput(customDomainMs) : undefined,
                    },
                    getAgentsEdgeBaseDomain(),
                  );
                  return (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
                        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
                          <span className={`block text-[10px] font-sans font-bold uppercase ${theme.muted}`}>MediSwift Exclusivo (Activo)</span>
                          <a href={exclusive.mediSwiftUrl} target="_blank" rel="noreferrer" className="font-bold break-all text-sky-600 dark:text-sky-400 hover:underline">
                            {exclusive.mediSwiftUrl}
                          </a>
                        </div>
                        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
                          <span className={`block text-[10px] font-sans font-bold uppercase ${theme.muted}`}>Ache-Swift Exclusivo (Activo)</span>
                          <a href={exclusive.acheSwiftUrl} target="_blank" rel="noreferrer" className="font-bold break-all text-sky-600 dark:text-sky-400 hover:underline">
                            {exclusive.acheSwiftUrl}
                          </a>
                        </div>
                      </div>
                      <p className={`text-[11px] ${theme.muted}`}>
                        Estado de ruteo: <strong className="text-emerald-600 dark:text-emerald-400">{exclusive.customDomainLabel}</strong>. Esta URL bloquea la sesión exclusivamente a esta institución.
                      </p>
                    </div>
                  );
                })()}

                <div className="block space-y-1">
                  <label htmlFor="ms-custom-domain-input" className={`block text-xs font-bold uppercase ${theme.muted}`}>
                    Dominio Propio Asignado (opcional)
                  </label>
                  <span className="ms-field-hint block">
                    Formato: portal.tuhospital.com (sin https:// ni barras). Déjalo vacío para usar solo tu subdominio Cloudflare activo.
                  </span>
                  <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                    <input
                      id="ms-custom-domain-input"
                      type="text"
                      autoComplete="off"
                      pattern="^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)+$"
                      value={customDomainMs}
                      onChange={(e) => {
                        setCustomDomainMs(e.target.value);
                        setDnsFeedback(null);
                      }}
                      className={`ms-validated-input flex-1 px-3 py-2 border rounded-lg text-xs font-mono ${theme.input}`}
                      placeholder="portal.tuhospital.com"
                    />
                    <button
                      type="button"
                      disabled={checkingDns || !customDomainMs.trim()}
                      onClick={async () => {
                        const cleaned = normalizeDomainInput(customDomainMs);
                        setCheckingDns(true);
                        setDnsFeedback(null);
                        try {
                          const fns = getFunctions(app, 'us-central1');
                          const verifyFn = httpsCallable<
                            { institutionId: string; hostname: string; appTarget: 'mediswift' | 'ache-swift' },
                            { ok: boolean; verified: boolean; hostname: string; message: string }
                          >(fns, 'verifyAndBindCustomDomain');
                          const result = await verifyFn({
                            institutionId: activeTenantId,
                            hostname: cleaned,
                            appTarget: 'mediswift',
                          });
                          const data = result.data;
                          setDnsFeedback({ ok: Boolean(data.ok), text: data.message });
                          if (data.ok) {
                            const currentTenant = tenantService.getActiveTenant();
                            const nextHosting = buildDefaultHostingConfig(currentTenant.id, {
                              ...currentTenant.hosting,
                              enabled: true,
                              customDomainMediSwift: cleaned,
                              status: 'active',
                              provisionedAt: currentTenant.hosting?.provisionedAt || new Date().toISOString(),
                            });
                            await tenantService.saveTenant(cleanFirestoreData({ ...currentTenant, hosting: nextHosting }));
                            setHostingRevision((r) => r + 1);
                            onNotify(data.message, 'success');
                          } else {
                            onNotify(data.message, 'warning');
                          }
                        } catch (dnsErr: unknown) {
                          const errMsg =
                            dnsErr instanceof Error && dnsErr.message
                              ? dnsErr.message
                              : 'No se pudo completar la verificación DNS desde el servidor. Solicite al SuperAdmin la vinculación del dominio.';
                          setDnsFeedback({ ok: false, text: errMsg });
                          onNotify(errMsg, 'error');
                        } finally {
                          setCheckingDns(false);
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${checkingDns ? 'animate-spin' : ''}`} />
                      <span>{checkingDns ? 'Verificando...' : 'Verificar DNS'}</span>
                    </button>
                  </div>
                  {dnsFeedback && (
                    <p
                      className={`text-[11px] font-medium mt-1 ${
                        dnsFeedback.ok
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {dnsFeedback.text}
                    </p>
                  )}
                </div>
              </div>

              {/* Certificaciones Oficiales y Registro Sanitario */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <h4 className={`text-xs font-bold uppercase tracking-wider ${theme.text}`}>
                    Registro Sanitario Oficial
                  </h4>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block">
                    <span className={`text-xs font-bold uppercase ${theme.muted}`}>
                      Clave Única de Establecimientos de Salud (CLUES)
                    </span>
                    <input
                      type="text"
                      value={local.hospitalClues || ''}
                      onChange={(e) => patch({ hospitalClues: e.target.value })}
                      className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm font-mono tracking-wider ${theme.input}`}
                      placeholder=""
                    />
                  </label>
                  <label className="block">
                    <span className={`text-xs font-bold uppercase ${theme.muted}`}>
                      Licencia Sanitaria
                    </span>
                    <input
                      type="text"
                      value={local.hospitalLicenciaSanitaria || ''}
                      onChange={(e) => patch({ hospitalLicenciaSanitaria: e.target.value })}
                      className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm font-mono tracking-wider ${theme.input}`}
                      placeholder=""
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block">
                    <span className={`text-xs font-bold uppercase ${theme.muted}`}>
                      Médico Responsable Sanitario
                    </span>
                    <input
                      type="text"
                      value={local.hospitalResponsableSanitario || ''}
                      onChange={(e) => patch({ hospitalResponsableSanitario: e.target.value })}
                      className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
                      placeholder=""
                    />
                  </label>
                  <label className="block">
                    <span className={`text-xs font-bold uppercase ${theme.muted}`}>
                      Cédula Profesional del Responsable Sanitario
                    </span>
                    <input
                      type="text"
                      value={local.hospitalCedulaResponsable || ''}
                      onChange={(e) => patch({ hospitalCedulaResponsable: e.target.value })}
                      className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm font-mono tracking-wider ${theme.input}`}
                      placeholder=""
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block">
                    <span className={`text-xs font-bold uppercase ${theme.muted}`}>
                      Identificador Institucional (OID)
                    </span>
                    <input
                      type="text"
                      value={local.hospitalOid || ''}
                      onChange={(e) => patch({ hospitalOid: e.target.value })}
                      className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm font-mono tracking-wider ${theme.input}`}
                      placeholder=""
                    />
                  </label>
                  <label className="block">
                    <span className={`text-xs font-bold uppercase ${theme.muted}`}>
                      RFC Institucional / Establecimiento
                    </span>
                    <input
                      type="text"
                      value={local.hospitalRfc || ''}
                      onChange={(e) => patch({ hospitalRfc: e.target.value.toUpperCase() })}
                      className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm font-mono tracking-wider ${theme.input}`}
                      placeholder=""
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block">
                    <span className={`text-xs font-bold uppercase ${theme.muted}`}>
                      Razón Social (Facturación y Representación Legal)
                    </span>
                    <input
                      type="text"
                      value={local.hospitalRazonSocial || ''}
                      onChange={(e) => patch({ hospitalRazonSocial: e.target.value })}
                      className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
                      placeholder=""
                    />
                  </label>
                  <label className="block">
                    <span className={`text-xs font-bold uppercase ${theme.muted}`}>
                      Prefijo de Folio para Recetas y Consultas
                    </span>
                    <input
                      type="text"
                      value={local.recipeFolioPrefix || ''}
                      onChange={(e) => patch({ recipeFolioPrefix: e.target.value.toUpperCase() })}
                      className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm font-mono tracking-wider ${theme.input}`}
                      placeholder=""
                    />
                  </label>
                </div>

                {/* Interruptor de Foliado Automático de Pacientes */}
                <div className={`p-4 rounded-xl border ${theme.border} bg-[var(--ms-bg-canvas)] space-y-3`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className={`text-xs font-bold uppercase ${theme.text}`}>
                        Foliado Automático de Pacientes y Expedientes
                      </span>
                      <p className={`text-xs ${theme.muted} mt-0.5`}>
                        Por defecto apagado: los pacientes nuevos se registran sin folio ni expediente automático. Actívelo para generar el consecutivo con su prefijo.
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(local.autoFolioEnabled)}
                        onChange={(e) => {
                          const enabled = e.target.checked;
                          patch({ autoFolioEnabled: enabled });
                          try {
                            const key = `ms:v2:${activeTenantId}:auto_folio_cfg`;
                            localStorage.setItem(
                              key,
                              JSON.stringify({ enabled, prefix: (local.autoFolioPrefix || '').trim().toUpperCase() }),
                            );
                          } catch {
                            /* ignore storage errors */
                          }
                        }}
                        className="w-4 h-4 accent-sky-600 cursor-pointer"
                      />
                      <span className={`text-xs font-bold ${local.autoFolioEnabled ? 'text-emerald-600 dark:text-emerald-400' : theme.muted}`}>
                        {local.autoFolioEnabled ? 'Activado' : 'Desactivado (Manual)'}
                      </span>
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                    <label className="block">
                      <span className={`text-xs font-bold uppercase ${theme.muted}`}>
                        Prefijo de Folio / Expediente
                      </span>
                      <input
                        type="text"
                        value={local.autoFolioPrefix || ''}
                        onChange={(e) => {
                          const pref = e.target.value.toUpperCase().replace(/\s+/g, '');
                          patch({ autoFolioPrefix: pref });
                          try {
                            const key = `ms:v2:${activeTenantId}:auto_folio_cfg`;
                            localStorage.setItem(
                              key,
                              JSON.stringify({ enabled: Boolean(local.autoFolioEnabled), prefix: pref }),
                            );
                          } catch {
                            /* ignore storage errors */
                          }
                        }}
                        className={`mt-1 w-full px-3 py-2 border rounded-lg text-sm font-mono tracking-wider ${theme.input}`}
                        placeholder="Ej. EXP-, CLI, MDC"
                      />
                    </label>
                    <div className={`text-xs font-mono px-3 py-2 rounded-lg border ${theme.border} ${theme.muted}`}>
                      {local.autoFolioEnabled
                        ? `Vista previa: ${(local.autoFolioPrefix || 'MDCXLA')}0001`
                        : 'Sin asignación automática al agregar pacientes'}
                    </div>
                  </div>
                </div>

                {/* Tarjeta de Gobernanza de Renta SaaS */}
                <div className="p-4 rounded-xl border border-teal-500/30 bg-teal-500/5 dark:bg-teal-950/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                      <span className="font-bold text-xs uppercase text-teal-900 dark:text-teal-200">
                        Estado de Suscripción y Renta de la Clínica
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-300">
                      Licencia Activa
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Los datos registrados en esta sección se muestran en el encabezado y pie de las notas médicas, recetas e informes.
                  </p>
                  <label className="block pt-1">
                    <span className="text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                      Leyenda de Operación / Aviso de Renta
                    </span>
                    <textarea
                      rows={2}
                      value={local.hospitalRentNotice || ''}
                      onChange={(e) => patch({ hospitalRentNotice: e.target.value })}
                      className={`mt-1.5 w-full px-3 py-2 border rounded-lg text-xs ${theme.input}`}
                      placeholder=""
                    />
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 block">
                      Aviso legal al pie de recetas e informes cuando las instalaciones o consultorios operan bajo arrendamiento.
                    </span>
                  </label>
                </div>
              </div>
            </div>
          </section>

          {/* Políticas de Inicio y Pantallas */}
          <section className={`rounded-xl border overflow-hidden ${theme.panel}`}>
            <header className={`px-4 py-3 border-b flex items-center gap-2 ${theme.border}`}>
              <LayoutDashboard className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
              <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Políticas de Inicio y Ergonomía de Sesión</h3>
            </header>
            <div className="p-4 space-y-4">
              <div>
                <span className={`text-xs font-bold uppercase ${theme.muted}`}>Pantalla de aterrizaje al iniciar sesión</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'inicio' as DefaultLanding, label: 'Panel Inicio General' },
                      { id: 'urgencias' as DefaultLanding, label: 'Urgencias (Cola de Pacientes)' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patch({ defaultLanding: opt.id })}
                      className={`px-3.5 py-2 rounded-lg border text-xs font-bold transition-colors ${
                        local.defaultLanding === opt.id
                          ? 'bg-mdc-teal text-white border-mdc-teal shadow-xs'
                          : `${theme.border} ${theme.text} hover:bg-slate-50 dark:hover:bg-slate-800`
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <label className="flex items-start gap-3 cursor-pointer p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <input
                    type="checkbox"
                    className="mt-0.5 accent-[var(--mdc-teal)]"
                    checked={local.showPatientCounter}
                    onChange={(e) => patch({ showPatientCounter: e.target.checked })}
                  />
                  <span>
                    <span className={`block font-semibold text-xs ${theme.text}`}>Contador de pacientes en cabecera</span>
                    <span className={`block text-[11px] ${theme.muted}`}>Muestra en tiempo real los registros activos en sala.</span>
                  </span>
                </label>

                <label className="flex items-start gap-3 cursor-pointer p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <input
                    type="checkbox"
                    className="mt-0.5 accent-[var(--mdc-teal)]"
                    checked={local.compactHeader}
                    onChange={(e) => patch({ compactHeader: e.target.checked })}
                  />
                  <span>
                    <span className={`block font-semibold text-xs ${theme.text}`}>Cabecera compacta</span>
                    <span className={`block text-[11px] ${theme.muted}`}>Maximiza el área de lectura reduciendo márgenes superiores.</span>
                  </span>
                </label>

                <label className="flex items-start gap-3 cursor-pointer p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <input
                    type="checkbox"
                    className="mt-0.5 accent-[var(--mdc-teal)]"
                    checked={local.soundNotifications}
                    onChange={(e) => patch({ soundNotifications: e.target.checked })}
                  />
                  <span>
                    <span className={`block font-semibold text-xs ${theme.text}`}>Alertas sonoras de urgencias</span>
                    <span className={`block text-[11px] ${theme.muted}`}>Avisos sonoros ante nuevos ingresos y triage de alta prioridad.</span>
                  </span>
                </label>

                <label className="flex items-start gap-3 cursor-pointer p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <input
                    type="checkbox"
                    className="mt-0.5 accent-[var(--mdc-teal)]"
                    checked={local.autoLockReminders}
                    onChange={(e) => patch({ autoLockReminders: e.target.checked })}
                  />
                  <span>
                    <span className={`block font-semibold text-xs ${theme.text}`}>Recordatorios de bloqueo</span>
                    <span className={`block text-[11px] ${theme.muted}`}>Avisa oportunamente si la estación queda desatendida.</span>
                  </span>
                </label>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* =========================================================================
          PESTAÑA 2: MÉDICO FIRMANTE Y PREFILL CLÍNICO (ACHESWIFT)
         ========================================================================= */}
      {currentTab === 'medico' && (
        <div className="space-y-6">
          {/* Tarjeta del Médico Activo en la Terminal */}
          <section className={`rounded-xl border overflow-hidden ${theme.panel} space-y-4`}>
            <header className={`px-4 py-3 border-b flex items-center justify-between ${theme.border}`}>
              <div className="flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
                <h3 className={`font-bold text-sm uppercase ${theme.text}`}>
                  Médico Responsable y Firmante en esta Estación
                </h3>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                Autocompletado Clínico
              </span>
            </header>

            <div className="p-4 space-y-4">
              <p className={`text-xs ${theme.muted}`}>
                Datos predeterminados del médico firmante para nuevos documentos en esta estación.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                <label className="block">
                  <span className={`text-xs font-bold uppercase ${theme.muted}`}>Nombre Completo del Médico</span>
                  <input
                    type="text"
                    value={medicoDefaults.med_nombre}
                    onChange={(e) => patchMedico({ med_nombre: e.target.value })}
                    className={`mt-1 w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                    placeholder=""
                  />
                </label>

                <label className="block">
                  <span className={`text-xs font-bold uppercase ${theme.muted}`}>Cédula Profesional</span>
                  <input
                    type="text"
                    value={medicoDefaults.med_cedula}
                    onChange={(e) => patchMedico({ med_cedula: e.target.value })}
                    className={`mt-1 w-full px-3 py-2 border rounded-lg text-sm font-mono ${theme.input}`}
                    placeholder=""
                  />
                </label>

                <label className="block">
                  <span className={`text-xs font-bold uppercase ${theme.muted}`}>Universidad de Egreso</span>
                  <input
                    type="text"
                    value={medicoDefaults.med_universidad}
                    onChange={(e) => patchMedico({ med_universidad: e.target.value })}
                    className={`mt-1 w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                    placeholder=""
                  />
                </label>

                <label className="block">
                  <span className={`text-xs font-bold uppercase ${theme.muted}`}>Carácter / Especialidad</span>
                  <input
                    type="text"
                    value={medicoDefaults.med_caracter}
                    onChange={(e) => patchMedico({ med_caracter: e.target.value })}
                    className={`mt-1 w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                    placeholder=""
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className={`text-xs font-bold uppercase ${theme.muted}`}>Leyenda Institucional de Firma / Sello</span>
                  <input
                    type="text"
                    value={medicoDefaults.med_sello}
                    onChange={(e) => patchMedico({ med_sello: e.target.value })}
                    className={`mt-1 w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                    placeholder=""
                  />
                </label>
              </div>
            </div>
          </section>

          {/* Plantillas de Texto Predeterminado NOM-004 */}
          <section className={`rounded-xl border overflow-hidden ${theme.panel} space-y-4`}>
            <header className={`px-4 py-3 border-b flex items-center justify-between ${theme.border}`}>
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
                <h3 className={`font-bold text-sm uppercase ${theme.text}`}>
                  Plantillas de Texto Predeterminado (Prefill Clínico)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMedicoDefaults((prev) => ({
                    ...prev,
                    habitus: SUGGESTED_NOM004_PREFILL.habitus,
                    plan: SUGGESTED_NOM004_PREFILL.plan,
                    pronostico: SUGGESTED_NOM004_PREFILL.pronostico,
                    pronostico_fund: SUGGESTED_NOM004_PREFILL.pronostico_fund,
                    estudios: SUGGESTED_NOM004_PREFILL.estudios,
                  }));
                  onNotify('Plantillas estándar sugeridas cargadas.', 'success');
                }}
                className="text-xs font-bold text-mdc-blue hover:underline flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restaurar textos estándar</span>
              </button>
            </header>

            <div className="p-4 space-y-4">
              <label className="block">
                <span className={`text-xs font-bold uppercase ${theme.muted}`}>Habitus Exterior Predeterminado</span>
                <textarea
                  rows={2}
                  value={medicoDefaults.habitus}
                  onChange={(e) => patchMedico({ habitus: e.target.value })}
                  className={`mt-1 w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                  placeholder=""
                />
              </label>

              <label className="block">
                <span className={`text-xs font-bold uppercase ${theme.muted}`}>Plan de Tratamiento Predeterminado</span>
                <textarea
                  rows={2}
                  value={medicoDefaults.plan}
                  onChange={(e) => patchMedico({ plan: e.target.value })}
                  className={`mt-1 w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                  placeholder=""
                />
              </label>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block">
                  <span className={`text-xs font-bold uppercase ${theme.muted}`}>Pronóstico Predeterminado</span>
                  <input
                    type="text"
                    value={medicoDefaults.pronostico}
                    onChange={(e) => patchMedico({ pronostico: e.target.value })}
                    className={`mt-1 w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                    placeholder=""
                  />
                </label>

                <label className="block">
                  <span className={`text-xs font-bold uppercase ${theme.muted}`}>Estudios de Laboratorio Iniciales</span>
                  <input
                    type="text"
                    value={medicoDefaults.estudios}
                    onChange={(e) => patchMedico({ estudios: e.target.value })}
                    className={`mt-1 w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                    placeholder=""
                  />
                </label>
              </div>

              <label className="block">
                <span className={`text-xs font-bold uppercase ${theme.muted}`}>Fundamentación del Pronóstico</span>
                <input
                  type="text"
                  value={medicoDefaults.pronostico_fund}
                  onChange={(e) => patchMedico({ pronostico_fund: e.target.value })}
                  className={`mt-1 w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                  placeholder=""
                />
              </label>
            </div>
          </section>

          {/* Catálogo de Médicos Firmantes Institucionales */}
          <section className={`rounded-xl border overflow-hidden ${theme.panel} space-y-4`}>
            <header className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${theme.border}`}>
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
                <h3 className={`font-bold text-sm uppercase ${theme.text}`}>
                  Catálogo de Médicos Firmantes del Hospital ({medicosCatalog.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddDoctorForm((p) => !p)}
                className="his-btn-primary text-xs font-bold px-3 py-1.5 flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddDoctorForm ? 'Cancelar' : 'Registrar Nuevo Médico'}</span>
              </button>
            </header>

            <div className="p-4 space-y-4">
              {showAddDoctorForm && (
                <form
                  onSubmit={handleAddDoctor}
                  className="p-4 rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50/50 dark:bg-teal-950/20 space-y-3"
                >
                  <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                    Dar de alta nuevo médico firmante
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <label className="block">
                      <span className="text-[11px] font-bold uppercase text-slate-600 dark:text-slate-300 block mb-1">Nombre completo *</span>
                      <input
                        type="text"
                        required
                        placeholder=""
                        value={newDoctor.nombre}
                        onChange={(e) => setNewDoctor({ ...newDoctor, nombre: e.target.value })}
                        className="w-full px-3 py-1.5 border rounded-lg text-xs bg-white dark:bg-slate-800"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-bold uppercase text-slate-600 dark:text-slate-300 block mb-1">Cédula profesional *</span>
                      <input
                        type="text"
                        required
                        placeholder=""
                        value={newDoctor.cedula}
                        onChange={(e) => setNewDoctor({ ...newDoctor, cedula: e.target.value })}
                        className="w-full px-3 py-1.5 border rounded-lg text-xs font-mono bg-white dark:bg-slate-800"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-bold uppercase text-slate-600 dark:text-slate-300 block mb-1">Universidad de egreso</span>
                      <input
                        type="text"
                        placeholder=""
                        value={newDoctor.universidad}
                        onChange={(e) => setNewDoctor({ ...newDoctor, universidad: e.target.value })}
                        className="w-full px-3 py-1.5 border rounded-lg text-xs bg-white dark:bg-slate-800"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-bold uppercase text-slate-600 dark:text-slate-300 block mb-1">Especialidad / Carácter</span>
                      <input
                        type="text"
                        placeholder=""
                        value={newDoctor.caracter}
                        onChange={(e) => setNewDoctor({ ...newDoctor, caracter: e.target.value })}
                        className="w-full px-3 py-1.5 border rounded-lg text-xs bg-white dark:bg-slate-800"
                      />
                    </label>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAddDoctorForm(false)}
                      className="his-btn-secondary text-xs px-3 py-1.5"
                    >
                      Cancelar
                    </button>
                    <button type="submit" className="his-btn-primary text-xs px-4 py-1.5">
                      Guardar Médico
                    </button>
                  </div>
                </form>
              )}

              {medicosCatalog.length === 0 ? (
                <p className={`text-xs italic py-4 text-center ${theme.muted}`}>
                  No hay médicos registrados en el catálogo institucional. Puede registrar al personal para permitir que firmen con un solo clic.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {medicosCatalog.map((m) => {
                    const isCurrent =
                      medicoDefaults.med_cedula === m.cedula ||
                      medicoDefaults.med_nombre.toLowerCase().includes(m.nombre.toLowerCase());
                    return (
                      <div
                        key={m.id}
                        className={`p-3 rounded-xl border transition flex flex-col justify-between gap-2.5 ${
                          isCurrent
                            ? 'border-mdc-blue ring-2 ring-mdc-blue/20 bg-blue-50/30 dark:bg-blue-950/20'
                            : `${theme.border} bg-white dark:bg-slate-800`
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-1">
                            <span className="font-bold text-xs text-slate-900 dark:text-white line-clamp-1">
                              {m.nombre}
                            </span>
                            {isCurrent && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                Activo
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                            Cédula: {m.cedula}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                            {m.caracter} {m.universidad ? `· ${m.universidad}` : ''}
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleActivateDoctor(m)}
                            disabled={isCurrent}
                            className={`text-xs font-bold px-2.5 py-1 rounded transition ${
                              isCurrent
                                ? 'text-slate-400 cursor-default'
                                : 'bg-mdc-teal text-white hover:opacity-90'
                            }`}
                          >
                            {isCurrent ? 'Firmante en uso' : 'Activar aquí'}
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteDoctor(m.id, m.nombre)}
                              className="text-slate-400 hover:text-rose-600 p-1 rounded transition"
                              title="Eliminar médico del catálogo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* =========================================================================
          PESTAÑA 3: FORMATOS MÉDICOS, ASEGURADORAS Y ESPECIALIDADES
         ========================================================================= */}
      {currentTab === 'formatos' && (
        <div className="space-y-6">
          <HospitalPrintFormatDesigner theme={theme} isSuperAdmin={isSuperAdmin} onNotify={onNotify} />
          <EspecialidadesAdminPanel theme={theme} onNotify={onNotify} />
          {isAdmin && (
            <section id="plantillas-aseguradoras" className="space-y-3">
              <header className={`rounded-xl border px-4 py-3 flex items-center gap-2 ${theme.panel}`}>
                <Shield className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
                <div>
                  <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Plantillas de Aseguradoras y Convenios</h3>
                  <p className={`text-xs ${theme.muted}`}>
                    Mapeo a la historia clínica y formatos oficiales de aseguradoras.
                  </p>
                </div>
              </header>
              <AseguradorasAdminView
                theme={theme}
                onNotify={(msg, type) => onNotify(msg, type ?? 'success')}
              />
            </section>
          )}
        </div>
      )}

      {/* =========================================================================
          PESTAÑA 4: CAMAS Y CENSO HOSPITALARIO
         ========================================================================= */}
      {currentTab === 'camas' && (
        <div className="space-y-6">
          {/* Censo y Camas Hospitalarias con Métricas en Vivo */}
          <section id="gestion-camas" className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} space-y-4 shadow-xs`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-500/15 text-blue-600 dark:text-teal-400">
                  <Bed className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`font-bold text-base ${theme.text}`}>Censo y Capacidad Hospitalaria</h3>
                  <p className={`text-xs ${theme.muted}`}>
                    Monitoreo en tiempo real de camas, áreas de choque, observación y hospitalización.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddBedModalOpen(true)}
                className="his-btn-primary text-xs font-bold px-4 py-2 flex items-center gap-2 shadow-xs cursor-pointer"
                title="Registrar nueva cama hospitalaria"
              >
                <Plus className="w-4 h-4" />
                <span>Agregar Cama</span>
              </button>
            </div>

            {/* Tarjetas de Métricas de Camas */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total de Camas</span>
                <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">{bedStats.total}</p>
              </div>
              <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Disponibles</span>
                <p className="text-xl font-bold text-emerald-600 dark:text-emerald-300 mt-1">{bedStats.disponibles}</p>
              </div>
              <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">Ocupadas</span>
                <p className="text-xl font-bold text-rose-600 dark:text-rose-300 mt-1">{bedStats.ocupadas}</p>
              </div>
              <div className="p-3 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">Tasa Ocupación</span>
                <p className="text-xl font-bold text-blue-600 dark:text-blue-300 mt-1">{bedStats.porcentaje}%</p>
              </div>
            </div>

            {/* Barra de progreso visual de ocupación */}
            <div>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-colors ${
                    bedStats.porcentaje > 85 ? 'bg-rose-500' : bedStats.porcentaje > 65 ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, bedStats.porcentaje)}%` }}
                />
              </div>
            </div>

            {/* Filtros rápidos por área clínica */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {[
                { id: 'all', label: 'Todas las áreas' },
                { id: 'urgencias', label: 'Urgencias' },
                { id: 'choque', label: 'Choque' },
                { id: 'obs_adultos', label: 'Obs. Adultos' },
                { id: 'obs_pediatria', label: 'Obs. Pediatría' },
                { id: 'piso', label: 'Hospitalización' },
                { id: 'uci', label: 'UCI' },
              ].map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setBedAreaFilter(filter.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                    bedAreaFilter === filter.id
                      ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            {/* Parrilla de Camas */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 max-h-72 overflow-y-auto p-1">
              {filteredBeds.map((b) => (
                <div
                  key={b.id}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex flex-col justify-between text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono font-bold text-slate-900 dark:text-white truncate">{b.code}</span>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${
                        b.status === 'disponible'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : b.status === 'ocupada'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {b.label} ({b.room})
                  </div>
                  {b.patientNombre && (
                    <div className="text-[10px] text-slate-700 dark:text-slate-300 font-semibold truncate">
                      {b.patientNombre}
                    </div>
                  )}
                  {isAdmin && (
                    <div className="pt-1 border-t border-slate-100 dark:border-slate-700 flex justify-end">
                      <button
                        type="button"
                        onClick={async () => {
                          if (confirm(`¿Eliminar la cama ${b.code} (${b.label})?`)) {
                            await deleteBed(b.id);
                            onNotify(`Cama ${b.code} eliminada.`, 'success');
                          }
                        }}
                        className="text-slate-400 hover:text-red-600 p-0.5 rounded transition"
                        title={`Eliminar cama ${b.code}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* =========================================================================
          PESTAÑA 4: RESPALDO, RECUPERACIÓN Y NUBE (ACHESWIFT & FIRESTORE)
         ========================================================================= */}
      {currentTab === 'nube' && (
        <div className="space-y-6">
          {/* Diagnóstico de Conexión en Tiempo Real */}
          <section className={`p-5 rounded-2xl border ${theme.panel} ${theme.border} space-y-3`}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`font-bold text-sm uppercase ${theme.text}`}>
                    Estado de Conexión a la Nube (Google Firestore)
                  </h3>
                  <p className={`text-xs ${theme.muted}`}>
                    Colección oficial: <code className="font-mono font-bold">patients</code> · Puente: <code className="font-mono font-bold">hc_pacientes_global</code>
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 border border-emerald-500/30 inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" /> En Línea y Conectado
              </span>
            </div>
          </section>

          {/* Respaldo y Recuperación (Disaster Recovery JSON) */}
          <section className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} space-y-5 shadow-xs`}>
            <div className="border-b pb-3 border-slate-200 dark:border-slate-800">
              <h3 className={`font-bold text-base ${theme.text}`}>
                Respaldo Completo y Recuperación de Base de Datos (Disaster Recovery)
              </h3>
              <p className={`text-xs mt-1 ${theme.muted}`}>
                Garantiza la continuidad operativa y el resguardo de expedientes clínicos ante contingencias o migraciones.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Tarjeta de Exportación */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/50 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center gap-2 text-mdc-blue font-bold text-sm">
                    <Download className="w-4 h-4" />
                    <span>Exportar Respaldo Clínico (.JSON)</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                    Descarga en un único archivo JSON todos los pacientes registrados en Firestore, notas clínicas, prefill médico y catálogos hospitalarios.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isExportingBackup || !isAdmin}
                  onClick={handleExportBackup}
                  className="his-btn-primary text-xs font-bold py-2.5 px-4 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Download className="w-4 h-4" />
                  <span>{isExportingBackup ? 'Generando archivo…' : 'Descargar Respaldo Ahora'}</span>
                </button>
              </div>

              {/* Tarjeta de Importación / Restauración */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/50 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center gap-2 text-teal-600 dark:text-teal-400 font-bold text-sm">
                    <Upload className="w-4 h-4" />
                    <span>Restaurar Base de Datos desde Respaldo (.JSON)</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                    Carga un archivo de respaldo generado previamente en MediSwift o AcheSwift para reintegrar pacientes y notas a la nube.
                  </p>
                </div>

                <div>
                  <label
                    className={`his-btn-secondary text-xs font-bold py-2.5 px-4 flex items-center justify-center gap-2 w-full text-center ${
                      isAdmin ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <Upload className="w-4 h-4" />
                    <span>Seleccionar Archivo de Respaldo</span>
                    <input
                      type="file"
                      accept=".json"
                      disabled={!isAdmin}
                      onChange={handleFileRestoreSelected}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Modal de confirmación de restauración */}
            {restoreConfirmData && (
              <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 space-y-3">
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold text-sm">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Confirmación de Recuperación de Datos</span>
                </div>
                <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  Se detectaron <strong className="font-bold">{restoreConfirmData.patients.length} pacientes</strong> en el archivo de respaldo. ¿Desea proceder a integrarlos en la base de datos Firestore?
                </p>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isRestoringBackup}
                    onClick={() => setRestoreConfirmData(null)}
                    className="his-btn-secondary text-xs px-3 py-1.5"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isRestoringBackup}
                    onClick={handleExecuteRestore}
                    className="his-btn-primary text-xs px-4 py-1.5"
                  >
                    {isRestoringBackup ? 'Restaurando pacientes…' : 'Confirmar e Integrar en Firestore'}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Sincronización y Reconciliación Ache-Swift */}
          <section className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} space-y-4 shadow-xs`}>
            <div className="flex items-center justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
                  <RefreshCw className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`font-bold text-base ${theme.text}`}>Puente Ache-Swift - MediSwift</h3>
                  <p className={`text-xs ${theme.muted}`}>
                    Sincronización de expedientes entre este equipo y la nube.
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 border border-emerald-500/30 inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" /> Puente Activo
              </span>
            </div>

            <p className={`text-xs leading-relaxed ${theme.muted}`}>
              Trae a MediSwift las historias clínicas de AcheSwift (nube, navegador y memoria local). Empareja por folio o por nombre para evitar duplicidades.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isReconciling}
                onClick={handleReconcileAcheSwift}
                className="his-btn-primary text-xs font-bold px-4 py-2.5 flex items-center gap-2 shadow-xs"
              >
                <RefreshCw className={`w-4 h-4 ${isReconciling ? 'animate-spin' : ''}`} />
                <span>{isReconciling ? 'Reconciliando expedientes…' : 'Traer expedientes de AcheSwift'}</span>
              </button>

              {reconcileStats && (
                <div className="text-xs font-mono px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300">
                  Resultado: {reconcileStats.imported} nuevos · {reconcileStats.updated} actualizados · {reconcileStats.skipped} sin cambio
                </div>
              )}
            </div>
          </section>

          {/* Mantenimiento del Sistema y Caché */}
          <section className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} space-y-4 shadow-xs`}>
            <header className="border-b pb-3 border-slate-200 dark:border-slate-800">
              <h3 className={`font-bold text-base ${theme.text}`}>Mantenimiento y Rendimiento de la Estación</h3>
              <p className={`text-xs mt-1 ${theme.muted}`}>
                Herramientas para resolver inconsistencias visuales o recargar los recursos del Service Worker.
              </p>
            </header>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleClearCache}
                className="his-btn-secondary text-xs font-bold px-4 py-2.5 flex items-center gap-2"
                title="Vaciar almacenamiento temporal del navegador"
              >
                <RotateCcw className="w-4 h-4 text-slate-500" />
                <span>Purgar Caché Local y Recargar App</span>
              </button>

              <button
                type="button"
                onClick={handleLockScreen}
                className="his-btn-secondary text-xs font-bold px-4 py-2.5 flex items-center gap-2"
              >
                <Lock className="w-4 h-4 text-amber-600" />
                <span>Bloquear Pantalla de Estación</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* =========================================================================
          PESTAÑA 6: PERMISOS Y AUDITORÍA DE EXPEDIENTE / RBAC
         ========================================================================= */}
      {currentTab === 'auditoria' && (
        <div className="space-y-6">
          <Nom024AuditViewer theme={theme} onNotify={onNotify} />

          {/* Vistas por Rol y Matriz RBAC */}
          {isAdmin && (
            <section className={`p-6 rounded-2xl border space-y-4 ${theme.panel} ${theme.border}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className={`font-bold text-base ${theme.text}`}>Vistas y Módulos por Rol</h3>
                  <p className={`text-xs mt-1 ${theme.muted}`}>
                    Personalice qué secciones son visibles para cada perfil operativo del hospital.
                  </p>
                </div>
                {onOpenUsers && (
                  <button type="button" onClick={onOpenUsers} className="his-btn-secondary min-h-10 px-3.5 text-xs">
                    Gestionar Usuarios del Hospital
                  </button>
                )}
              </div>
              <div className="space-y-4">
                {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                  <fieldset key={role} className="border border-slate-200 dark:border-slate-700 rounded-xl p-3">
                    <legend className={`px-1 text-xs font-bold uppercase ${theme.text}`}>{ROLE_LABELS[role]}</legend>
                    <div className="flex flex-wrap gap-2">
                      {CONFIGURABLE_SECTIONS.map((section) => {
                        const label = APP_SECTIONS.find((item) => item.id === section)?.shortLabel || section;
                        const checked = sectionsForRole(role).includes(section);
                        return (
                          <label
                            key={section}
                            className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${theme.border} hover:bg-slate-50 dark:hover:bg-slate-800`}
                          >
                            <input
                              type="checkbox"
                              className="h-4 w-4 accent-[var(--mdc-teal)]"
                              checked={checked}
                              onChange={() => toggleRoleModule(role, section)}
                            />
                            {label}
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>
            </section>
          )}

          {/* Matriz RBAC */}
          <section className={`p-6 rounded-2xl border space-y-4 ${theme.panel} ${theme.border} shadow-xs`}>
            <div className="border-b pb-3 border-slate-200 dark:border-slate-800">
              <h3 className={`font-bold text-base ${theme.text}`}>Matriz de Permisos y Control de Acceso (RBAC)</h3>
              <p className={`text-xs mt-1 ${theme.muted}`}>
                Auditoría detallada de capacidades operativas y permisos específicos por rol institucional.
              </p>
            </div>
            <RoleAccessMatrix theme={theme} />
          </section>
        </div>
      )}

      {/* =========================================================================
          PESTAÑA 5: APARIENCIA, TEMA Y ERGONOMÍA VISUAL
         ========================================================================= */}
      {currentTab === 'apariencia' && (
        <div className="space-y-6">
          {/* Modo de Visualización Independiente por Hospital (Claro / Oscuro / Sistema) */}
          <section className={`rounded-xl border overflow-hidden ${theme.panel}`}>
            <header className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${theme.border}`}>
              <div className="flex items-center gap-2">
                <Sun className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
                <h3 className={`font-bold text-sm uppercase ${theme.text}`}>
                  Modo de Visualización de {local.hospitalDisplayName || 'esta institución'}
                </h3>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-mdc-teal/15 text-mdc-teal">
                Independiente por Hospital
              </span>
            </header>
            <div className="p-4 space-y-3">
              <p className={`text-xs ${theme.muted}`}>
                Elige si esta institución se observa en modo claro, oscuro o automático. Esta preferencia queda guardada de forma independiente para <strong>{local.hospitalDisplayName || 'esta institución'}</strong> sin afectar a otros hospitales registrados.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(
                  [
                    {
                      id: 'light' as const,
                      label: 'Modo Claro',
                      desc: 'Iluminación diurna de alto contraste para consultorios y oficinas.',
                      icon: Sun,
                    },
                    {
                      id: 'dark' as const,
                      label: 'Modo Oscuro',
                      desc: 'Descanso visual para guardias nocturnas, áreas de choque y monitoreo.',
                      icon: Moon,
                    },
                    {
                      id: 'system' as const,
                      label: 'Automático (Sistema)',
                      desc: 'Se adapta automáticamente al horario o configuración del equipo.',
                      icon: Monitor,
                    },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = themeMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setThemeMode(opt.id)}
                      className={`p-3.5 rounded-xl border text-left transition flex items-start gap-3 cursor-pointer ${
                        active
                          ? 'border-mdc-blue ring-2 ring-mdc-blue/30 bg-mdc-blue/10'
                          : `${theme.border} hover:border-mdc-teal`
                      }`}
                    >
                      <div
                        className={`p-2 rounded-lg shrink-0 ${
                          active ? 'bg-mdc-blue text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <span className={`block font-bold text-xs ${theme.text}`}>{opt.label}</span>
                        <span className={`block text-[11px] mt-0.5 ${theme.muted}`}>{opt.desc}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Temas Hospitalarios Predefinidos */}
          <section className={`rounded-xl border overflow-hidden ${theme.panel}`}>
            <header className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${theme.border}`}>
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
                <h3 className={`font-semibold text-sm ${theme.text}`}>Paletas Institucionales Predefinidas</h3>
              </div>
              <span className={`text-[11px] ${theme.muted}`}>
                Superficies neutras limpias · diferencia en botón y acento primario
              </span>
            </header>
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {THEME_OPTIONS.map((t) => {
                const selected = local.themePreset === t.id;
                const presetColors = THEME_PRESET_PALETTES[t.id];
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      patch({
                        themePreset: t.id,
                        shellPrimary: presetColors.primary,
                        shellNavy: presetColors.navy,
                        shellAccent: presetColors.accent,
                        ...(local.useCustomShellSurfaces
                          ? {}
                          : {
                              shellBgLight: presetColors.bgLight,
                              shellBgDark: presetColors.bgDark,
                              shellSurfaceLight: presetColors.surfaceLight,
                              shellSurfaceDark: presetColors.surfaceDark,
                            }),
                      })
                    }
                    className={`w-full flex items-center gap-3 p-3 border rounded-xl text-left transition cursor-pointer ${
                      selected
                        ? 'border-mdc-blue ring-2 ring-mdc-blue/30 bg-mdc-blue/5'
                        : `${theme.border} hover:border-mdc-teal`
                    }`}
                  >
                    <span
                      className="shrink-0 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1.5"
                      aria-hidden="true"
                    >
                      <span className="flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-1.5 py-1">
                        <span
                          className="h-3 w-5 rounded-[4px]"
                          style={{ backgroundColor: presetColors.primary }}
                        />
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: presetColors.accent }}
                        />
                      </span>
                    </span>
                    <div className="min-w-0">
                      <span className={`block font-semibold text-xs ${theme.text}`}>{t.name}</span>
                      <span className={`block text-[11px] ${theme.muted}`}>{t.desc}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Personalización Completa de Colores del Tema (Primarios, Secundarios, Cabecera y Superficies Opt-In) */}
          <section className={`rounded-xl border p-5 space-y-5 ${theme.panel} ${theme.border}`}>
            <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3 border-slate-200 dark:border-slate-800">
              <div>
                <h3 className={`font-semibold text-sm ${theme.text}`}>
                  Colores del Tema
                </h3>
                <p className={`text-xs mt-1 ${theme.muted}`}>
                  Configura los colores exclusivos de <strong>{local.hospitalDisplayName || 'esta institución'}</strong>.
                </p>
              </div>
              <button
                type="button"
                className="text-xs font-semibold text-mdc-blue hover:underline flex items-center gap-1 cursor-pointer"
                onClick={() => {
                  const defaults = getDefaultConfigForTenant(activeTenantId);
                  const preset = THEME_PRESET_PALETTES[local.themePreset] || THEME_PRESET_PALETTES.clinical;
                  patch({
                    shellPrimary: defaults.shellPrimary || preset.primary,
                    shellNavy: defaults.shellNavy || preset.navy,
                    shellAccent: defaults.shellAccent || preset.accent,
                    shellBgLight: preset.bgLight,
                    shellBgDark: preset.bgDark,
                    shellSurfaceLight: preset.surfaceLight,
                    shellSurfaceDark: preset.surfaceDark,
                    useCustomShellSurfaces: false,
                    hospitalContrast: 'standard',
                  });
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restablecer paleta original</span>
              </button>
            </div>

            {/* Fila 1: Elementos Primarios, Secundarios y Barra Superior */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {(
                [
                  [
                    'shellPrimary',
                    'Color Primario (Botones y Elementos Principales)',
                    THEME_PRESET_PALETTES[local.themePreset]?.primary || '#0B1F3A',
                  ],
                  [
                    'shellAccent',
                    'Color Secundario / Acento (Énfasis e Indicadores)',
                    THEME_PRESET_PALETTES[local.themePreset]?.accent || '#0284c7',
                  ],
                  [
                    'shellNavy',
                    'Color de Barra Superior (Cabecera Institucional)',
                    THEME_PRESET_PALETTES[local.themePreset]?.navy || '#071527',
                  ],
                ] as const
              ).map(([key, label, fallback]) => {
                const currentHex = local[key] || fallback;
                return (
                  <div key={key} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <label className={`block text-xs font-medium ${theme.text}`}>{label}</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        aria-label={label}
                        className="h-9 w-11 cursor-pointer rounded-lg border border-slate-300 dark:border-slate-700 bg-white p-0.5 shrink-0"
                        value={currentHex}
                        onChange={(event) => patch({ [key]: event.target.value })}
                      />
                      <input
                        type="text"
                        value={currentHex}
                        onChange={(event) => patch({ [key]: event.target.value })}
                        className={`w-full px-2.5 py-1.5 border rounded-lg text-xs font-mono ${theme.input}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Política Híbrida: Interruptor explícito para personalizar superficies manualmente */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <label className="flex items-start justify-between gap-3 cursor-pointer p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.09] bg-[var(--ms-surface-alt)]">
                <span>
                  <span className={`block font-semibold text-xs ${theme.text}`}>
                    Personalizar superficies manualmente
                  </span>
                  <span className={`block text-[11px] mt-0.5 ${theme.muted}`}>
                    Por defecto la interfaz usa superficies neutras limpias (#F8FAFC / #FFFFFF en claro y #090D16 / #111827 Obsidian en oscuro). Actívalo solo si deseas fondos personalizados.
                  </span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  aria-label="Personalizar superficies manualmente"
                  className="mt-0.5 h-4 w-4 accent-[var(--mdc-teal)] shrink-0 cursor-pointer"
                  checked={Boolean(local.useCustomShellSurfaces)}
                  onChange={(event) => patch({ useCustomShellSurfaces: event.target.checked })}
                />
              </label>

              {local.useCustomShellSurfaces && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
                  {(
                    [
                      [
                        'shellBgLight',
                        'Fondo de la App (Modo Claro)',
                        THEME_PRESET_PALETTES[local.themePreset]?.bgLight || '#F8FAFC',
                      ],
                      [
                        'shellSurfaceLight',
                        'Fondo de Paneles / Tarjetas (Claro)',
                        THEME_PRESET_PALETTES[local.themePreset]?.surfaceLight || '#FFFFFF',
                      ],
                      [
                        'shellBgDark',
                        'Fondo de la App (Modo Oscuro)',
                        THEME_PRESET_PALETTES[local.themePreset]?.bgDark || '#090D16',
                      ],
                      [
                        'shellSurfaceDark',
                        'Fondo de Paneles / Tarjetas (Oscuro)',
                        THEME_PRESET_PALETTES[local.themePreset]?.surfaceDark || '#111827',
                      ],
                    ] as const
                  ).map(([key, label, fallback]) => {
                    const currentHex = local[key] || fallback;
                    return (
                      <div key={key} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                        <label className={`block text-xs font-medium ${theme.text}`}>{label}</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            aria-label={label}
                            className="h-9 w-11 cursor-pointer rounded-lg border border-slate-300 dark:border-slate-700 bg-white p-0.5 shrink-0"
                            value={currentHex}
                            onChange={(event) => patch({ [key]: event.target.value })}
                          />
                          <input
                            type="text"
                            value={currentHex}
                            onChange={(event) => patch({ [key]: event.target.value })}
                            className={`w-full px-2.5 py-1.5 border rounded-lg text-xs font-mono ${theme.input}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[var(--mdc-teal)]"
                  checked={local.hospitalContrast === 'high'}
                  onChange={(event) => patch({ hospitalContrast: event.target.checked ? 'high' : 'standard' })}
                />
                Modo Alto Contraste en el marco exterior
              </label>
              <span className={`text-[11px] ${theme.muted}`}>
                Los cambios se previsualizan en tiempo real. Pulsa &ldquo;Guardar Configuración&rdquo; para fijarlos en este hospital.
              </span>
            </div>
          </section>

          {/* Ergonomía y Accesibilidad */}
          <section className={`rounded-xl border overflow-hidden ${theme.panel}`}>
            <header className={`px-4 py-3 border-b flex items-center gap-2 ${theme.border}`}>
              <Maximize className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
              <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Accesibilidad y Escala de Interfaz</h3>
            </header>
            <div className="p-4 space-y-4">
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <span className={`font-semibold text-xs ${theme.text}`}>Escala de la interfaz (Zoom de pantalla)</span>
                  <span className="text-xs font-bold text-[var(--ms-primary-ink)]">{Math.round(local.uiScale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.85}
                  max={1.3}
                  step={0.05}
                  value={local.uiScale}
                  onChange={(e) => patch({ uiScale: parseFloat(e.target.value) })}
                  className="w-full accent-[var(--ms-primary-ink)]"
                />
                <p className={`text-[11px] mt-1 ${theme.muted}`}>
                  Ideal para pantallas táctiles de pasillo o monitores médicos de alta resolución.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <span className={`font-semibold text-xs ${theme.text}`}>Ancho de barra lateral izquierda</span>
                    <span className="text-xs font-bold text-[var(--ms-primary-ink)]">{local.sidebarWidthPx} px</span>
                  </div>
                  <input
                    type="range"
                    min={220}
                    max={380}
                    step={4}
                    value={local.sidebarWidthPx}
                    onChange={(e) => patch({ sidebarWidthPx: parseInt(e.target.value, 10) })}
                    className="w-full accent-[var(--ms-primary-ink)]"
                  />
                  <div className={`flex justify-between text-[10px] mt-0.5 ${theme.muted}`}>
                    <span>220 px</span>
                    <span>268 px (Recomendado)</span>
                    <span>380 px</span>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <span className={`font-semibold text-xs ${theme.text}`}>Tamaño del logo institucional en barra</span>
                    <span className="text-xs font-bold text-[var(--ms-primary-ink)]">{local.sidebarLogoHeightPx} px</span>
                  </div>
                  <input
                    type="range"
                    min={32}
                    max={96}
                    step={2}
                    value={local.sidebarLogoHeightPx}
                    onChange={(e) => patch({ sidebarLogoHeightPx: parseInt(e.target.value, 10) })}
                    className="w-full accent-[var(--ms-primary-ink)]"
                  />
                  <div className={`flex justify-between text-[10px] mt-0.5 ${theme.muted}`}>
                    <span>32 px</span>
                    <span>52 px (Recomendado)</span>
                    <span>96 px</span>
                  </div>
                </div>
              </div>

              <label className="flex items-start gap-3 cursor-pointer pt-2">
                <input
                  type="checkbox"
                  className="mt-0.5 accent-[var(--ms-accent-ink)]"
                  checked={local.animationsEnabled}
                  onChange={(e) => patch({ animationsEnabled: e.target.checked })}
                />
                <span>
                  <span className={`block font-semibold text-xs ${theme.text}`}>Animaciones fluidas</span>
                  <span className={`block text-[11px] ${theme.muted}`}>
                    Desactive para optimizar la velocidad en equipos ligeros o terminales compartidas.
                  </span>
                </span>
              </label>
            </div>
          </section>

          {/* Vista Previa en Vivo */}
          <section className={`rounded-xl border border-dashed border-[var(--ms-primary-ink)] p-4 ${theme.panelAlt}`}>
            <h4 className="text-xs font-bold uppercase tracking-wide text-[var(--ms-primary-ink)] mb-2.5">Vista previa de controles</h4>
            <div className="flex flex-wrap gap-2.5 items-center">
              <button type="button" className="his-btn-primary text-xs px-3 py-1.5">
                Elemento Primario
              </button>
              <button
                type="button"
                className="text-xs font-bold px-3 py-1.5 rounded-lg shadow-xs transition"
                style={{ backgroundColor: 'var(--mdc-teal)', color: 'var(--mdc-accent-fg, #ffffff)' }}
              >
                Elemento Secundario / Acento
              </button>
              <button type="button" className="his-btn-secondary text-xs px-3 py-1.5">
                 Superficie Secundaria
              </button>
              <span className="px-2.5 py-1 rounded-lg bg-[var(--ms-brand-soft)] text-[var(--ms-accent-ink)] text-xs font-semibold">
                Insignia de Acento Clínico
              </span>
              <Activity className="w-5 h-5 text-[var(--ms-accent-ink)]" />
            </div>
          </section>
        </div>
      )}

      {/* Barra Inferior Flotante de Acciones */}
      <div className={`sticky bottom-4 flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border backdrop-blur shadow-md ${theme.panel}`}>
        <button
          type="button"
          className="his-btn-secondary text-xs px-3.5 py-2 flex items-center gap-1.5"
          disabled={saving}
          onClick={() => {
            const tenantDefaults = getDefaultConfigForTenant(activeTenantId);
            setLocal({
              ...tenantDefaults,
              roleModules: local.roleModules,
            });
            onNotify('Valores por defecto del hospital restablecidos en el formulario.', 'warning');
          }}
        >
          <Undo className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Restablecer Valores</span>
        </button>

        <button
          type="button"
          className="his-btn-primary text-xs font-bold px-5 py-2.5 flex items-center gap-2"
          disabled={saving}
          onClick={handleSave}
        >
          {saving ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Guardando…</span>
            </>
          ) : (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Guardar Configuración</span>
            </>
          )}
        </button>
      </div>

      {/* Modal para Agregar Cama */}
      {isAddBedModalOpen && (
        <BedFormModal
          theme={theme}
          onClose={() => setIsAddBedModalOpen(false)}
          onSave={async (bedData) => {
            await addBed(bedData);
            setIsAddBedModalOpen(false);
            onNotify(`Cama ${bedData.code} (${bedData.label}) registrada exitosamente.`, 'success');
          }}
        />
      )}
    </div>
  );
}

export default GeneralSettingsView;
