import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  deleteDoc,
  serverTimestamp,
  onSnapshot,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../hooks/useAuth';
import { tenantService } from '../services/tenantService';
import { normalizeInstitutionId } from '../services/tenantStorage';
import type { Theme } from '../types';
import type {
  TenantDesignConfig,
  TenantHostingConfig,
  TenantModuleMatrix,
  TenantOperationalConfig,
  TenantProfile,
} from '../types/tenant';
import {
  buildDefaultHostingConfig,
  buildDomainRoutePayload,
  buildProvisionCommand,
  getInstitutionExclusiveUrls,
  isValidHostname,
  normalizeDomainInput,
  normalizeHostingSlug,
} from '../utils/hospitalHosting';
import { isOriginLockedToSingleTenant } from '../utils/bootBrandingSync';
import { InstitutionImageSlotPicker } from '../components/settings/InstitutionImageSlotPicker';
import {
  clinicAgentClient,
  getAgentsEdgeBaseDomain,
  getAgentsEdgeHost,
  setAgentsEdgeBaseDomain,
  setAgentsEdgeHost,
} from '../services/clinicAgentClient';
import {
  ShieldCheck,
  Building2,
  Globe,
  Database,
  FileText,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Plus,
  Trash2,
  ArrowRight,
  ShieldAlert,
  Cpu,
  Layers,
  Search,
  Server,
  Copy,
  Pencil,
  ExternalLink,
  X,
} from 'lucide-react';

interface Props {
  theme: Theme;
  isSuperAdmin?: boolean;
  onNotify?: (text: string, type?: 'success' | 'error' | 'warning') => void;
}

type SuperAdminTab = 'instituciones' | 'dominios' | 'formatos' | 'migracion';

interface DomainRouteItem {
  hostname: string;
  institutionId: string;
  status: 'active' | 'disabled' | 'pending_dns';
  updatedAt?: any;
}

interface FormatMasterSchemaItem {
  id: string;
  version: string;
  title: string;
  description: string;
  category: string;
  schemaJson?: string;
  createdAt?: any;
  createdBy?: string;
}

interface MigrationSummary {
  patientsCount: number;
  staffCount: number;
  employeesCount: number;
  medsCount: number;
  catalogsSynced: boolean;
  servicePricesSynced: boolean;
  completed: boolean;
  timestamp?: string;
}

const DEFAULT_MASTER_FORMATS: Omit<FormatMasterSchemaItem, 'createdAt'>[] = [
  {
    id: 'nota_urgencias',
    version: 'v1',
    title: 'Nota de Urgencias Inicial Oficial',
    description: 'Formato estándar de admisión y valoración clínica de urgencias.',
    category: 'urgencias',
    schemaJson: JSON.stringify({ type: 'clinical_note', subtype: 'urgencias_ingreso', fields: ['motivo', 'padecimiento_actual', 'exploracion', 'diagnosticos', 'plan'] }),
  },
  {
    id: 'historia_clinica',
    version: 'v1',
    title: 'Historia Clínica General AcheSwift',
    description: 'Expediente clínico unificado con antecedentes hereditarios, patológicos y exploración.',
    category: 'historia_clinica',
    schemaJson: JSON.stringify({ type: 'clinical_history', subtype: 'completa', fields: ['heredofamiliares', 'personales_patologicos', 'personales_no_patologicos', 'aparatos_sistemas'] }),
  },
  {
    id: 'nota_evolucion',
    version: 'v1',
    title: 'Nota Médica de Evolución',
    description: 'Seguimiento diario de pacientes hospitalizados o en observación.',
    category: 'evolucion',
    schemaJson: JSON.stringify({ type: 'clinical_note', subtype: 'evolucion', fields: ['subjetivo', 'objetivo', 'analisis', 'plan', 'pronostico'] }),
  },
  {
    id: 'consentimiento_informado',
    version: 'v1',
    title: 'Carta de Consentimiento Informado',
    description: 'Documento legal de autorización para procedimientos quirúrgicos e invasivos.',
    category: 'legal',
    schemaJson: JSON.stringify({ type: 'consent', subtype: 'quirurgico', fields: ['procedimiento', 'riesgos', 'beneficios', 'testigos'] }),
  },
  {
    id: 'receta_medica',
    version: 'v1',
    title: 'Receta Médica Oficial con Código de Verificación',
    description: 'Prescripción de medicamentos con sello de cédula profesional y validez legal.',
    category: 'recetas',
    schemaJson: JSON.stringify({ type: 'prescription', subtype: 'oficial', fields: ['medicamentos', 'indicaciones', 'duracion', 'cedula'] }),
  },
];

export function SuperAdminConsoleView({ theme, isSuperAdmin: propIsSuperAdmin, onNotify }: Props) {
  const { user, isSuperAdmin: authIsSuperAdmin } = useAuth();
  const effectiveIsSuperAdmin = propIsSuperAdmin ?? authIsSuperAdmin;

  const [activeTab, setActiveTab] = useState<SuperAdminTab>('instituciones');

  // Estado Pestaña 1: Instituciones + Edición aislada / Página Independiente
  const [institutions, setInstitutions] = useState<Array<{ id: string; name: string; hosting?: TenantHostingConfig; logoUrl?: string; tagline?: string }>>([]);
  const [loadingInst, setLoadingInst] = useState(false);
  const [newInstId, setNewInstId] = useState('');
  const [newInstName, setNewInstName] = useState('');
  const [newInstTagline, setNewInstTagline] = useState('');
  const [newInstPrimaryColor, setNewInstPrimaryColor] = useState('#0284c7');
  const [newInstAccentColor, setNewInstAccentColor] = useState('#0d9488');
  const [newInstLogoUrl, setNewInstLogoUrl] = useState('');
  const [newInstFaviconUrl, setNewInstFaviconUrl] = useState('');
  const [newInstAppIconUrl, setNewInstAppIconUrl] = useState('');
  const [newInstAppIcon192Url, setNewInstAppIcon192Url] = useState('');
  const [newInstAppIcon512Url, setNewInstAppIcon512Url] = useState('');
  const [newInstAppleTouchIconUrl, setNewInstAppleTouchIconUrl] = useState('');
  const [newInstIndependentSite, setNewInstIndependentSite] = useState(true);
  const [newInstCustomDomainMs, setNewInstCustomDomainMs] = useState('');
  const [newInstCustomDomainAs, setNewInstCustomDomainAs] = useState('');
  const [creatingInst, setCreatingInst] = useState(false);

  // Modales por institución existente (Control Remoto en Vivo / Enlaces Exclusivos)
  const [editingTenant, setEditingTenant] = useState<TenantProfile | null>(null);
  const [editModalTab, setEditModalTab] = useState<'identidad' | 'operacion' | 'modulos'>('identidad');
  const [editForm, setEditForm] = useState<{
    name: string;
    shortName: string;
    tagline: string;
    logoUrl: string;
    faviconUrl: string;
    appIconUrl: string;
    appIcon192Url: string;
    appIcon512Url: string;
    appleTouchIconUrl: string;
    primary: string;
    accent: string;
    fontFamily: string;
    mode: 'system' | 'light' | 'dark';
    address: string;
    phone: string;
    emergencyPhone: string;
    emailContacto: string;
    clues: string;
    licenciaSanitaria: string;
    responsableSanitario: string;
    cedulaResponsable: string;
    rfc: string;
    razonSocial: string;
    folioPrefix: string;
    modules: TenantModuleMatrix;
  }>({
    name: '',
    shortName: '',
    tagline: '',
    logoUrl: '',
    faviconUrl: '',
    appIconUrl: '',
    appIcon192Url: '',
    appIcon512Url: '',
    appleTouchIconUrl: '',
    primary: '#0B2F64',
    accent: '#0284c7',
    fontFamily: 'plus-jakarta',
    mode: 'system',
    address: '',
    phone: '',
    emergencyPhone: '',
    emailContacto: '',
    clues: '',
    licenciaSanitaria: '',
    responsableSanitario: '',
    cedulaResponsable: '',
    rfc: '',
    razonSocial: '',
    folioPrefix: '',
    modules: {
      urgencias: true,
      hospitalizacion: true,
      farmacia: true,
      laboratorio: true,
      imagenologia: true,
      aseguradoras: true,
      censo: true,
      reportes: true,
      portalPacientes: false,
      quirofano: true,
    },
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Configuración del Edge Router & Cloudflare Agents SDK
  const [edgeHostInput, setEdgeHostInput] = useState<string>(() => getAgentsEdgeHost());
  const [edgeDomainInput, setEdgeDomainInput] = useState<string>(() => getAgentsEdgeBaseDomain());
  const [edgeStatusMsg, setEdgeStatusMsg] = useState<string>('');
  const [checkingEdge, setCheckingEdge] = useState(false);

  const [hostingTenant, setHostingTenant] = useState<TenantProfile | null>(null);
  const [hostingForm, setHostingForm] = useState<TenantHostingConfig>(() => buildDefaultHostingConfig('mediswift-flagship'));
  const [savingHosting, setSavingHosting] = useState(false);

  // Estado Pestaña 2: Ruteo de Dominios
  const [domainRoutes, setDomainRoutes] = useState<DomainRouteItem[]>([]);
  const [loadingRoutes, setLoadingRoutes] = useState(false);
  const [newHostname, setNewHostname] = useState('');
  const [newRouteInstId, setNewRouteInstId] = useState('');
  const [savingRoute, setSavingRoute] = useState(false);
  const [triggeringBackup, setTriggeringBackup] = useState(false);
  const [backupInstId, setBackupInstId] = useState('');
  const [lastBackupResult, setLastBackupResult] = useState<string>('');

  // Estado Pestaña 3: Formatos Madre
  const [masterSchemas, setMasterSchemas] = useState<FormatMasterSchemaItem[]>([]);
  const [loadingSchemas, setLoadingSchemas] = useState(false);
  const [publishingSchema, setPublishingSchema] = useState(false);

  // Estado Pestaña 4: Migración no destructiva
  const [migTargetInst, setMigTargetInst] = useState('medicaciudad');
  const [isMigrating, setIsMigrating] = useState(false);
  const [migrationLogs, setMigrationLogs] = useState<string[]>([]);
  const [migrationSummary, setMigrationSummary] = useState<MigrationSummary | null>(null);

  const notify = useCallback(
    (text: string, type: 'success' | 'error' | 'warning' = 'success') => {
      onNotify?.(text, type);
    },
    [onNotify],
  );

  // Carga de instituciones
  const loadInstitutions = useCallback(async () => {
    setLoadingInst(true);
    try {
      const snap = await getDocs(collection(db, 'institutions'));
      const list: Array<{ id: string; name: string; hosting?: TenantHostingConfig; logoUrl?: string; tagline?: string }> = [];
      snap.forEach((d) => {
        const data = d.data();
        list.push({
          id: d.id,
          name: data.name || d.id,
          hosting: data.hosting,
          logoUrl: data.logoUrl,
          tagline: data.tagline,
        });
      });

      // Incluir las del registro local en memoria si faltan
      const reg = tenantService.getRegistry();
      for (const r of reg) {
        const idx = list.findIndex((item) => normalizeInstitutionId(item.id) === normalizeInstitutionId(r.id));
        if (idx < 0) {
          list.push({ id: r.id, name: r.name, hosting: r.hosting, logoUrl: r.logoUrl, tagline: r.tagline });
        } else {
          list[idx] = {
            ...list[idx],
            name: list[idx].name || r.name,
            hosting: list[idx].hosting || r.hosting,
            logoUrl: list[idx].logoUrl || r.logoUrl,
            tagline: list[idx].tagline || r.tagline,
          };
        }
      }

      setInstitutions(list.sort((a, b) => a.name.localeCompare(b.name, 'es')));
    } catch (err) {
      console.warn('[SuperAdminConsoleView] Error loading institutions:', err);
      setInstitutions(
        tenantService.getRegistry().map((r) => ({ id: r.id, name: r.name, hosting: r.hosting, logoUrl: r.logoUrl, tagline: r.tagline })),
      );
    } finally {
      setLoadingInst(false);
    }
  }, []);

  // Carga de domain routes
  const loadDomainRoutes = useCallback(async () => {
    setLoadingRoutes(true);
    try {
      const snap = await getDocs(collection(db, 'domain_routes'));
      const list: DomainRouteItem[] = [];
      snap.forEach((d) => {
        const data = d.data();
        list.push({
          hostname: d.id,
          institutionId: data.institutionId || '',
          status: data.status || 'active',
          updatedAt: data.updatedAt,
        });
      });
      setDomainRoutes(list.sort((a, b) => a.hostname.localeCompare(b.hostname)));
    } catch (err) {
      console.warn('[SuperAdminConsoleView] Error loading domain routes:', err);
    } finally {
      setLoadingRoutes(false);
    }
  }, []);

  // Carga de formatos madre
  const loadMasterSchemas = useCallback(async () => {
    setLoadingSchemas(true);
    try {
      const snap = await getDocs(collection(db, 'format_master_schemas'));
      const list: FormatMasterSchemaItem[] = [];
      snap.forEach((d) => {
        const data = d.data() as FormatMasterSchemaItem;
        list.push({ ...data, id: d.id });
      });
      setMasterSchemas(list);
    } catch (err) {
      console.warn('[SuperAdminConsoleView] Error loading master schemas:', err);
    } finally {
      setLoadingSchemas(false);
    }
  }, []);

  useEffect(() => {
    if (effectiveIsSuperAdmin) {
      void loadInstitutions();
      void loadDomainRoutes();
      void loadMasterSchemas();
    }
  }, [effectiveIsSuperAdmin, loadInstitutions, loadDomainRoutes, loadMasterSchemas]);

  // Manejo de creación de nueva institución con sus 4 documentos canónicos
  const handleCreateInstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = normalizeInstitutionId(newInstId);
    if (!cleanId) {
      notify('El identificador de la institución es inválido', 'error');
      return;
    }
    if (!newInstName.trim()) {
      notify('El nombre de la institución es obligatorio', 'error');
      return;
    }

    const domainMs = newInstCustomDomainMs.trim() ? normalizeDomainInput(newInstCustomDomainMs) : '';
    const domainAs = newInstCustomDomainAs.trim() ? normalizeDomainInput(newInstCustomDomainAs) : '';
    if (domainMs && !isValidHostname(domainMs)) {
      notify('El dominio personalizado para MediSwift no es válido (ej. portal.mihospital.com)', 'error');
      return;
    }
    if (domainAs && !isValidHostname(domainAs)) {
      notify('El dominio personalizado para Ache-Swift no es válido (ej. expediente.mihospital.com)', 'error');
      return;
    }

    setCreatingInst(true);
    try {
      const now = serverTimestamp();
      const nowIso = new Date().toISOString();
      const hostingCfg: TenantHostingConfig | undefined = newInstIndependentSite
        ? buildDefaultHostingConfig(cleanId, {
            enabled: true,
            customDomainMediSwift: domainMs || undefined,
            customDomainAcheSwift: domainAs || undefined,
            status: domainMs || domainAs ? 'pending_dns' : 'not_provisioned',
          })
        : undefined;

      // 1. Doc raíz /institutions/{id}
      await setDoc(
        doc(db, 'institutions', cleanId),
        {
          id: cleanId,
          name: newInstName.trim(),
          tagline: newInstTagline.trim() || '',
          logoUrl: newInstLogoUrl.trim() || '',
          ...(newInstFaviconUrl.trim() ? { faviconUrl: newInstFaviconUrl.trim() } : {}),
          ...(newInstAppIconUrl.trim() ? { appIconUrl: newInstAppIconUrl.trim() } : {}),
          ...(newInstAppIcon192Url.trim() ? { appIcon192Url: newInstAppIcon192Url.trim() } : {}),
          ...(newInstAppIcon512Url.trim() ? { appIcon512Url: newInstAppIcon512Url.trim() } : {}),
          ...(newInstAppleTouchIconUrl.trim() ? { appleTouchIconUrl: newInstAppleTouchIconUrl.trim() } : {}),
          ...(hostingCfg ? { hosting: hostingCfg } : {}),
          status: 'active',
          createdAt: now,
          updatedAt: nowIso,
        },
        { merge: true },
      );

      // 2. Doc de diseño /institutions/{id}/config/design
      const designConfig: Partial<TenantDesignConfig> & Record<string, unknown> = {
        institutionId: cleanId,
        displayName: newInstName.trim(),
        shortName: newInstName.trim().slice(0, 30),
        tagline: newInstTagline.trim() || undefined,
        primary: newInstPrimaryColor,
        navy: '#071527',
        accent: newInstAccentColor,
        bgLight: '#F1F5F9',
        bgDark: '#060E18',
        surfaceLight: '#FFFFFF',
        surfaceDark: '#0B1F3A',
        fontFamily: 'plus-jakarta',
        mode: 'system',
        contrast: 'standard',
        logoUrl: newInstLogoUrl.trim() || undefined,
        ...(newInstFaviconUrl.trim() ? { faviconUrl: newInstFaviconUrl.trim() } : {}),
        ...(newInstAppIconUrl.trim() ? { appIconUrl: newInstAppIconUrl.trim() } : {}),
        ...(newInstAppIcon192Url.trim() ? { appIcon192Url: newInstAppIcon192Url.trim() } : {}),
        ...(newInstAppIcon512Url.trim() ? { appIcon512Url: newInstAppIcon512Url.trim() } : {}),
        ...(newInstAppleTouchIconUrl.trim() ? { appleTouchIconUrl: newInstAppleTouchIconUrl.trim() } : {}),
        updatedAt: nowIso,
      };
      await setDoc(
        doc(db, 'institutions', cleanId, 'config', 'design'),
        designConfig,
        { merge: true },
      );

      // 3. Doc de operaciones /institutions/{id}/config/operations
      const opsConfig: Partial<TenantOperationalConfig> & Record<string, unknown> = {
        institutionId: cleanId,
        ...(hostingCfg ? { hosting: hostingCfg } : {}),
        modules: {
          urgencias: true,
          hospitalizacion: true,
          farmacia: true,
          laboratorio: true,
          imagenologia: true,
          aseguradoras: true,
          censo: true,
          reportes: true,
          portalPacientes: false,
          quirofano: true,
        },
        updatedAt: nowIso,
      };
      await setDoc(
        doc(db, 'institutions', cleanId, 'config', 'operations'),
        opsConfig,
        { merge: true },
      );

      // 4. Doc de precios /institutions/{id}/config/service_prices
      await setDoc(
        doc(db, 'institutions', cleanId, 'config', 'service_prices'),
        { items: [], updatedAt: now },
        { merge: true },
      );

      // 5. Doc de catálogos /institutions/{id}/config/catalogs
      await setDoc(
        doc(db, 'institutions', cleanId, 'config', 'catalogs'),
        { doctors: [], list: [], updatedAt: now },
        { merge: true },
      );

      // 6. Registrar en registro local sin cambiar el hospital activo actual
      const createdProfile: TenantProfile = {
        id: cleanId,
        name: newInstName.trim(),
        shortName: newInstName.trim().slice(0, 30),
        tagline: newInstTagline.trim(),
        address: '',
        phone: '',
        location: '',
        logoUrl: newInstLogoUrl.trim(),
        faviconUrl: newInstFaviconUrl.trim() || undefined,
        appIconUrl: newInstAppIconUrl.trim() || undefined,
        appIcon192Url: newInstAppIcon192Url.trim() || undefined,
        appIcon512Url: newInstAppIcon512Url.trim() || undefined,
        appleTouchIconUrl: newInstAppleTouchIconUrl.trim() || undefined,
        isNeutral: false,
        theme: {
          primary: newInstPrimaryColor,
          accent: newInstAccentColor,
          navy: '#071527',
          bgLight: '#F1F5F9',
          bgDark: '#060E18',
          surfaceLight: '#FFFFFF',
          surfaceDark: '#0B1F3A',
          fontFamily: 'plus-jakarta',
          mode: 'system',
          contrast: 'standard',
        },
        database: { mode: 'isolated', firestorePrefix: `/institutions/${cleanId}` },
        modules: opsConfig.modules as TenantProfile['modules'],
        versionControl: { channel: 'trunk_latest', allowCoreUpdates: true },
        ...(hostingCfg ? { hosting: hostingCfg } : {}),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await tenantService.saveTenant(createdProfile);

      // 7. Activar instantáneamente en Cloudflare Agents SDK RegistryAgent + ClinicAgent si está configurado
      void clinicAgentClient.registerInstitutionOnEdge({
        institutionId: cleanId,
        name: createdProfile.name,
        shortName: createdProfile.shortName,
        tagline: createdProfile.tagline,
        logoUrl: createdProfile.logoUrl,
        primary: createdProfile.theme.primary,
        accent: createdProfile.theme.accent,
        hosting: hostingCfg,
      });
      void clinicAgentClient.pushRemoteInstitutionConfig(cleanId, designConfig, opsConfig);

      // 8. Si habilitó dominio propio, registrar /domain_routes con esquema completo
      if (domainMs) {
        const routeMs = buildDomainRoutePayload(domainMs, createdProfile, {
          appTarget: 'mediswift',
          status: 'pending_dns',
          updatedBy: user?.uid,
        });
        await setDoc(doc(db, 'domain_routes', domainMs), routeMs, { merge: true });
      }
      if (domainAs) {
        const routeAs = buildDomainRoutePayload(domainAs, createdProfile, {
          appTarget: 'ache-swift',
          status: 'pending_dns',
          updatedBy: user?.uid,
        });
        await setDoc(doc(db, 'domain_routes', domainAs), routeAs, { merge: true });
      }

      const exclusiveUrls = getInstitutionExclusiveUrls(cleanId, hostingCfg, edgeDomainInput);
      notify(`Institución "${newInstName}" creada. Link exclusivo activo: ${exclusiveUrls.mediSwiftUrl}`);
      setNewInstId('');
      setNewInstName('');
      setNewInstTagline('');
      setNewInstLogoUrl('');
      setNewInstFaviconUrl('');
      setNewInstAppIconUrl('');
      setNewInstAppIcon192Url('');
      setNewInstAppIcon512Url('');
      setNewInstAppleTouchIconUrl('');
      setNewInstCustomDomainMs('');
      setNewInstCustomDomainAs('');
      await Promise.all([loadInstitutions(), loadDomainRoutes()]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al crear la institución';
      notify(msg, 'error');
    } finally {
      setCreatingInst(false);
    }
  };

  // Abrir panel de Control Remoto en Tiempo Real para un hospital específico (sin contaminar de otras clínicas ni cambiar la sesión)
  const handleOpenEditIdentity = async (instId: string) => {
    const cleanId = normalizeInstitutionId(instId);
    const defaultModules: TenantModuleMatrix = {
      urgencias: true,
      hospitalizacion: true,
      farmacia: true,
      laboratorio: true,
      imagenologia: true,
      aseguradoras: true,
      censo: true,
      reportes: true,
      portalPacientes: false,
      quirofano: true,
    };
    const fromReg = tenantService.getRegistry().find((t) => normalizeInstitutionId(t.id) === cleanId);
    const instSummary = institutions.find((x) => normalizeInstitutionId(x.id) === cleanId);
    let base: TenantProfile = fromReg || {
      id: cleanId,
      name: instSummary?.name || cleanId,
      shortName: instSummary?.name?.slice(0, 30) || cleanId,
      tagline: instSummary?.tagline || '',
      address: '',
      phone: '',
      location: '',
      logoUrl: instSummary?.logoUrl || '',
      isNeutral: cleanId === 'mediswift-flagship',
      theme: {
        primary: '#0B2F64',
        accent: '#0284c7',
        navy: '#071527',
        bgLight: '#F1F5F9',
        bgDark: '#060E18',
        surfaceLight: '#FFFFFF',
        surfaceDark: '#0B1F3A',
        fontFamily: 'plus-jakarta',
        mode: 'system',
        contrast: 'standard',
      },
      database: { mode: 'isolated', firestorePrefix: `/institutions/${cleanId}` },
      modules: defaultModules,
      versionControl: { channel: 'trunk_latest', allowCoreUpdates: true },
      hosting: instSummary?.hosting,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    try {
      const [dSnap, oSnap] = await Promise.all([
        getDoc(doc(db, 'institutions', cleanId, 'config', 'design')),
        getDoc(doc(db, 'institutions', cleanId, 'config', 'operations')),
      ]);
      if (dSnap.exists()) {
        const d = dSnap.data() as Partial<TenantDesignConfig>;
        base = {
          ...base,
          name: d.displayName || base.name,
          shortName: d.shortName || base.shortName,
          tagline: d.tagline ?? base.tagline,
          logoUrl: d.logoUrl ?? base.logoUrl,
          faviconUrl: d.faviconUrl ?? base.faviconUrl,
          appIconUrl: d.appIconUrl ?? base.appIconUrl,
          appIcon192Url: d.appIcon192Url ?? base.appIcon192Url,
          appIcon512Url: d.appIcon512Url ?? base.appIcon512Url,
          appleTouchIconUrl: d.appleTouchIconUrl ?? base.appleTouchIconUrl,
          theme: {
            ...base.theme,
            primary: d.primary || base.theme.primary,
            accent: d.accent || base.theme.accent,
            fontFamily: d.fontFamily || base.theme.fontFamily,
            mode: d.mode || base.theme.mode,
          },
        };
      }
      if (oSnap.exists()) {
        const o = oSnap.data() as Partial<TenantOperationalConfig>;
        base = {
          ...base,
          address: o.address ?? base.address,
          phone: o.phone ?? base.phone,
          emergencyPhone: o.emergencyPhone ?? base.emergencyPhone,
          emailContacto: o.emailContacto ?? base.emailContacto,
          clues: o.clues ?? base.clues,
          licenciaSanitaria: o.licenciaSanitaria ?? base.licenciaSanitaria,
          responsableSanitario: o.responsableSanitario ?? base.responsableSanitario,
          cedulaResponsable: o.cedulaResponsable ?? base.cedulaResponsable,
          rfc: o.rfc ?? base.rfc,
          razonSocial: o.razonSocial ?? base.razonSocial,
          folioPrefix: o.folioPrefix ?? base.folioPrefix,
          hosting: o.hosting ?? base.hosting,
          modules: { ...defaultModules, ...(base.modules || {}), ...(o.modules || {}) },
        };
      }
    } catch {}
    setEditModalTab('identidad');
    setEditingTenant(base);
    setEditForm({
      name: base.name || '',
      shortName: base.shortName || '',
      tagline: base.tagline || '',
      logoUrl: base.logoUrl || '',
      faviconUrl: base.faviconUrl || '',
      appIconUrl: base.appIconUrl || '',
      appIcon192Url: base.appIcon192Url || '',
      appIcon512Url: base.appIcon512Url || '',
      appleTouchIconUrl: base.appleTouchIconUrl || '',
      primary: base.theme?.primary || '#0B2F64',
      accent: base.theme?.accent || '#0284c7',
      fontFamily: base.theme?.fontFamily || 'plus-jakarta',
      mode: base.theme?.mode || 'system',
      address: base.address || '',
      phone: base.phone || '',
      emergencyPhone: base.emergencyPhone || '',
      emailContacto: base.emailContacto || '',
      clues: base.clues || '',
      licenciaSanitaria: base.licenciaSanitaria || '',
      responsableSanitario: base.responsableSanitario || '',
      cedulaResponsable: base.cedulaResponsable || '',
      rfc: base.rfc || '',
      razonSocial: base.razonSocial || '',
      folioPrefix: base.folioPrefix || '',
      modules: { ...defaultModules, ...(base.modules || {}) },
    });
  };

  const handleSaveEditIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTenant || !editForm.name.trim()) {
      notify('El nombre del hospital es obligatorio', 'error');
      return;
    }
    setSavingEdit(true);
    try {
      const updated = await tenantService.saveRemoteInstitution(
        editingTenant.id,
        {
          displayName: editForm.name.trim(),
          shortName: editForm.shortName.trim() || editForm.name.trim().slice(0, 30),
          tagline: editForm.tagline.trim(),
          logoUrl: editForm.logoUrl.trim(),
          faviconUrl: editForm.faviconUrl.trim(),
          appIconUrl: editForm.appIconUrl.trim(),
          appIcon192Url: editForm.appIcon192Url.trim(),
          appIcon512Url: editForm.appIcon512Url.trim(),
          appleTouchIconUrl: editForm.appleTouchIconUrl.trim(),
          primary: editForm.primary || editingTenant.theme.primary,
          accent: editForm.accent || editingTenant.theme.accent,
          fontFamily: editForm.fontFamily || editingTenant.theme.fontFamily,
          mode: editForm.mode,
        },
        {
          address: editForm.address.trim(),
          phone: editForm.phone.trim(),
          emergencyPhone: editForm.emergencyPhone.trim(),
          emailContacto: editForm.emailContacto.trim(),
          clues: editForm.clues.trim(),
          licenciaSanitaria: editForm.licenciaSanitaria.trim(),
          responsableSanitario: editForm.responsableSanitario.trim(),
          cedulaResponsable: editForm.cedulaResponsable.trim(),
          rfc: editForm.rfc.trim().toUpperCase(),
          razonSocial: editForm.razonSocial.trim(),
          folioPrefix: editForm.folioPrefix.trim().toUpperCase(),
          modules: editForm.modules,
        },
      );
      notify(`Cambios enviados en tiempo real a las páginas exclusivas de "${updated.name}"`);
      setEditingTenant(null);
      await loadInstitutions();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Error al guardar cambios remotos del hospital', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  // Abrir gestor de Página Independiente para un hospital existente
  const handleOpenHostingModal = async (instId: string) => {
    const cleanId = normalizeInstitutionId(instId);
    const fromReg = tenantService.getRegistry().find((t) => normalizeInstitutionId(t.id) === cleanId);
    let base: TenantProfile = fromReg || {
      ...tenantService.getActiveTenant(),
      id: cleanId,
      name: institutions.find((x) => normalizeInstitutionId(x.id) === cleanId)?.name || cleanId,
      shortName: cleanId,
      tagline: '',
      logoUrl: '',
      isNeutral: cleanId === 'mediswift-flagship',
    };
    try {
      const opsSnap = await getDoc(doc(db, 'institutions', cleanId, 'config', 'operations'));
      if (opsSnap.exists()) {
        const ops = opsSnap.data() as Partial<TenantOperationalConfig>;
        if (ops.hosting) base = { ...base, hosting: ops.hosting };
      }
    } catch {}
    setHostingTenant(base);
    setHostingForm(buildDefaultHostingConfig(cleanId, base.hosting));
  };

  const handleSaveHostingConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hostingTenant) return;
    const msHost = hostingForm.customDomainMediSwift ? normalizeDomainInput(hostingForm.customDomainMediSwift) : '';
    const asHost = hostingForm.customDomainAcheSwift ? normalizeDomainInput(hostingForm.customDomainAcheSwift) : '';
    if (msHost && !isValidHostname(msHost)) {
      notify('Dominio de MediSwift inválido (ej. portal.tuhospital.com)', 'error');
      return;
    }
    if (asHost && !isValidHostname(asHost)) {
      notify('Dominio de Ache-Swift inválido (ej. expediente.tuhospital.com)', 'error');
      return;
    }

    setSavingHosting(true);
    try {
      const nextHosting: TenantHostingConfig = buildDefaultHostingConfig(hostingTenant.id, {
        ...hostingForm,
        enabled: true,
        customDomainMediSwift: msHost || undefined,
        customDomainAcheSwift: asHost || undefined,
        status: msHost || asHost ? (hostingForm.status === 'active' ? 'active' : 'pending_dns') : 'active',
        provisionedAt: hostingForm.provisionedAt || new Date().toISOString(),
      });
      const updatedTenant = await tenantService.saveRemoteInstitution(
        hostingTenant.id,
        {},
        { hosting: nextHosting },
      );

      // Registrar únicamente dominios propios reales en /domain_routes (sin ensuciar con subdominios .web.app no aprovisionados)
      await Promise.all([
        ...(msHost
          ? [
              setDoc(
                doc(db, 'domain_routes', msHost),
                buildDomainRoutePayload(msHost, updatedTenant, {
                  appTarget: 'mediswift',
                  status: nextHosting.status === 'active' ? 'active' : 'pending_dns',
                  updatedBy: user?.uid,
                }),
                { merge: true },
              ),
            ]
          : []),
        ...(asHost
          ? [
              setDoc(
                doc(db, 'domain_routes', asHost),
                buildDomainRoutePayload(asHost, updatedTenant, {
                  appTarget: 'ache-swift',
                  status: nextHosting.status === 'active' ? 'active' : 'pending_dns',
                  updatedBy: user?.uid,
                }),
                { merge: true },
              ),
            ]
          : []),
      ]);

      setHostingTenant(updatedTenant);
      setHostingForm(nextHosting);
      notify(`Página independiente configurada para "${updatedTenant.name}"`);
      await Promise.all([loadInstitutions(), loadDomainRoutes()]);
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Error guardando página independiente', 'error');
    } finally {
      setSavingHosting(false);
    }
  };

  // Manejo de mapeo de ruta de dominio
  const handleSaveDomainRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanHost = normalizeDomainInput(newHostname);
    const cleanInst = normalizeInstitutionId(newRouteInstId);

    if (!cleanHost || !isValidHostname(cleanHost)) {
      notify('Ingrese un nombre de dominio válido (ej. portal.mihospital.com)', 'error');
      return;
    }
    if (!cleanInst) {
      notify('Seleccione la institución de destino', 'error');
      return;
    }

    setSavingRoute(true);
    try {
      const targetTenant = tenantService.getRegistry().find((t) => normalizeInstitutionId(t.id) === cleanInst);
      const routePayload = targetTenant
        ? buildDomainRoutePayload(cleanHost, targetTenant, { status: 'active', updatedBy: user?.uid })
        : {
            hostname: cleanHost,
            institutionId: cleanInst,
            tenantId: cleanInst,
            status: 'active' as const,
            updatedAt: serverTimestamp(),
          };
      await setDoc(doc(db, 'domain_routes', cleanHost), routePayload, { merge: true });
      notify(`Ruta configurada: ${cleanHost} ➔ /institutions/${cleanInst}`);
      setNewHostname('');
      setNewRouteInstId('');
      await loadDomainRoutes();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al registrar la ruta de dominio';
      notify(msg, 'error');
    } finally {
      setSavingRoute(false);
    }
  };

  // Eliminar ruta de dominio
  const handleDeleteDomainRoute = async (hostname: string) => {
    try {
      await deleteDoc(doc(db, 'domain_routes', hostname));
      notify(`Ruta eliminada: ${hostname}`);
      await loadDomainRoutes();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al eliminar la ruta';
      notify(msg, 'error');
    }
  };

  // Disparar Respaldo Aislado en Cloudflare R2 Vault
  const handleTriggerManualBackup = async () => {
    const cleanInst = normalizeInstitutionId(backupInstId);
    if (!cleanInst) {
      notify('Seleccione una institución para generar el respaldo R2', 'error');
      return;
    }
    setTriggeringBackup(true);
    setLastBackupResult('');
    try {
      const res = await clinicAgentClient.triggerManualR2Backup(cleanInst);
      if (res.ok && res.key) {
        setLastBackupResult(`Respaldo generado en R2: ${res.key}`);
        notify(`Respaldo R2 generado con éxito (${cleanInst})`, 'success');
      } else {
        notify(res.error || 'No se pudo generar el respaldo en R2', 'error');
      }
    } catch (e: unknown) {
      notify(e instanceof Error ? e.message : 'Error al respaldar en R2', 'error');
    } finally {
      setTriggeringBackup(false);
    }
  };

  // Publicar formato madre base
  const handlePublishDefaultSchemas = async () => {
    setPublishingSchema(true);
    try {
      let published = 0;
      for (const item of DEFAULT_MASTER_FORMATS) {
        const fullDocId = `${item.id}@${item.version}`;
        const ref = doc(db, 'format_master_schemas', fullDocId);
        const existing = await getDoc(ref);
        if (!existing.exists()) {
          await setDoc(ref, {
            ...item,
            createdAt: serverTimestamp(),
            createdBy: user?.uid || 'superadmin',
          });
          published++;
        }
      }
      notify(`Formatos base publicados: ${published} nuevos esquemas sellados`);
      await loadMasterSchemas();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al publicar esquemas madre';
      notify(msg, 'error');
    } finally {
      setPublishingSchema(false);
    }
  };

  // Utilidad de Migración 1:1 No Destructiva
  const runNonDestructiveMigration = async () => {
    const targetInst = normalizeInstitutionId(migTargetInst);
    setIsMigrating(true);
    setMigrationLogs([]);
    const logs: string[] = [];

    const addLog = (msg: string) => {
      const timestamp = new Date().toLocaleTimeString('es-MX');
      const entry = `[${timestamp}] ${msg}`;
      logs.push(entry);
      setMigrationLogs([...logs]);
    };

    try {
      addLog(`Iniciando migración no destructiva hacia /institutions/${targetInst}...`);
      addLog('Principio de seguridad: Copia verificada sin borrado de colecciones origen.');

      // 1. Pacientes raíz -> /institutions/{targetInst}/patients
      addLog('Fase 1/6: Leyendo colección raíz "patients"...');
      const patientsSnap = await getDocs(collection(db, 'patients'));
      let copiedPatients = 0;
      for (const pDoc of patientsSnap.docs) {
        const pData = pDoc.data();
        await setDoc(
          doc(db, 'institutions', targetInst, 'patients', pDoc.id),
          {
            ...pData,
            institutionId: targetInst,
            migratedFrom: 'root_patients',
            migratedAt: serverTimestamp(),
          },
          { merge: true },
        );
        copiedPatients++;
      }
      addLog(`✓ Pacientes copiados a /institutions/${targetInst}/patients: ${copiedPatients} registros.`);

      // 2. Personal raíz -> /institutions/{targetInst}/staff
      addLog('Fase 2/6: Leyendo colección raíz "staff"...');
      let copiedStaff = 0;
      try {
        const staffSnap = await getDocs(collection(db, 'staff'));
        for (const sDoc of staffSnap.docs) {
          const sData = sDoc.data();
          await setDoc(
            doc(db, 'institutions', targetInst, 'staff', sDoc.id),
            {
              ...sData,
              institutionId: targetInst,
              migratedFrom: 'root_staff',
              migratedAt: serverTimestamp(),
            },
            { merge: true },
          );
          copiedStaff++;
        }
      } catch (err) {
        addLog(`Nota sobre staff: ${err instanceof Error ? err.message : 'Sin staff previo'}`);
      }
      addLog(`✓ Personal médico copiado a /institutions/${targetInst}/staff: ${copiedStaff} registros.`);

      // 3. Empleados raíz -> /institutions/{targetInst}/employees
      addLog('Fase 3/6: Leyendo colección raíz "users"...');
      let copiedEmployees = 0;
      try {
        const usersSnap = await getDocs(collection(db, 'users'));
        for (const uDoc of usersSnap.docs) {
          const uData = uDoc.data();
          await setDoc(
            doc(db, 'institutions', targetInst, 'employees', uDoc.id),
            {
              ...uData,
              institutionId: targetInst,
              migratedFrom: 'root_users',
              migratedAt: serverTimestamp(),
            },
            { merge: true },
          );
          copiedEmployees++;
        }
      } catch (err) {
        addLog(`Nota sobre usuarios: ${err instanceof Error ? err.message : 'Sin users previo'}`);
      }
      addLog(`✓ Empleados copiados a /institutions/${targetInst}/employees: ${copiedEmployees} registros.`);

      // 4. Farmacia raíz -> /institutions/{targetInst}/med_stock
      addLog('Fase 4/6: Leyendo colección raíz "meds"...');
      let copiedMeds = 0;
      try {
        const medsSnap = await getDocs(collection(db, 'meds'));
        for (const mDoc of medsSnap.docs) {
          const mData = mDoc.data();
          await setDoc(
            doc(db, 'institutions', targetInst, 'med_stock', mDoc.id),
            {
              ...mData,
              institutionId: targetInst,
              migratedFrom: 'root_meds',
              migratedAt: serverTimestamp(),
            },
            { merge: true },
          );
          copiedMeds++;
        }
      } catch (err) {
        addLog(`Nota sobre meds: ${err instanceof Error ? err.message : 'Sin meds previo'}`);
      }
      addLog(`✓ Medicamentos copiados a /institutions/${targetInst}/med_stock: ${copiedMeds} registros.`);

      // 5. Catálogo de Médicos -> /institutions/{targetInst}/config/catalogs
      addLog('Fase 5/6: Copiando catálogo de médicos desde settings/hc_medicos_catalog...');
      let catalogsSynced = false;
      try {
        const docSnap = await getDoc(doc(db, 'settings', 'hc_medicos_catalog'));
        if (docSnap.exists()) {
          const list = docSnap.data().list || [];
          await setDoc(
            doc(db, 'institutions', targetInst, 'config', 'catalogs'),
            {
              doctors: list,
              list: list,
              migratedFrom: 'settings/hc_medicos_catalog',
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          );
          catalogsSynced = true;
          addLog(`✓ Catálogo de médicos copiado a /institutions/${targetInst}/config/catalogs.`);
        } else {
          addLog('Catálogo settings/hc_medicos_catalog no encontrado (omitido).');
        }
      } catch (err) {
        addLog(`Nota sobre catálogos: ${err instanceof Error ? err.message : 'Omitido'}`);
      }

      // 6. Tarifario de Servicios -> /institutions/{targetInst}/config/service_prices
      addLog('Fase 6/6: Copiando tarifario de servicios...');
      let servicePricesSynced = false;
      try {
        const pricesSnap = await getDoc(doc(db, 'settings', 'service_prices'));
        if (pricesSnap.exists()) {
          const items = pricesSnap.data().items || [];
          await setDoc(
            doc(db, 'institutions', targetInst, 'config', 'service_prices'),
            {
              items,
              migratedFrom: 'settings/service_prices',
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          );
          servicePricesSynced = true;
          addLog(`✓ Tarifario copiado a /institutions/${targetInst}/config/service_prices.`);
        }
      } catch (err) {
        addLog(`Nota sobre tarifario: ${err instanceof Error ? err.message : 'Omitido'}`);
      }

      addLog('====================================================');
      addLog('MIGRACIÓN 1:1 NO DESTRUCTIVA FINALIZADA CON ÉXITO.');
      addLog('Los datos originales permanecen intactos en las colecciones raíz.');

      setMigrationSummary({
        patientsCount: copiedPatients,
        staffCount: copiedStaff,
        employeesCount: copiedEmployees,
        medsCount: copiedMeds,
        catalogsSynced,
        servicePricesSynced,
        completed: true,
        timestamp: new Date().toISOString(),
      });

      notify('Migración completada exitosamente sin borrado de origen', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error durante la migración';
      addLog(`ERROR CRÍTICO: ${msg}`);
      notify(`Fallo en la migración: ${msg}`, 'error');
    } finally {
      setIsMigrating(false);
    }
  };

  // Si se abre en una URL exclusiva de institución (/c/{slug} o dominio bloqueado), el Hub Central nunca se expone
  if (isOriginLockedToSingleTenant()) {
    return (
      <div className={`p-8 text-center max-w-lg mx-auto my-12 rounded-2xl border shadow-xl ${theme.panel}`}>
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-sky-100 dark:bg-sky-950/60 flex items-center justify-center text-sky-600">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900 dark:text-white">URL Exclusiva de Institución</h2>
        <p className={`text-sm mt-2 ${theme.muted}`}>
          Esta página pertenece de forma exclusiva a una única institución. Para administrar el directorio global de hospitales en tiempo real, ingresa desde el Hub Central de MediSwift.
        </p>
      </div>
    );
  }

  // Si no es Super Administrador, pantalla de bloqueo
  if (!effectiveIsSuperAdmin) {
    return (
      <div className={`p-8 text-center max-w-lg mx-auto my-12 rounded-2xl border shadow-xl ${theme.panel}`}>
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-950/60 flex items-center justify-center text-red-600">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900 dark:text-white">Acceso Restringido</h2>
        <p className={`text-sm mt-2 ${theme.muted}`}>
          Esta consola está reservada exclusivamente para Super Administradores de la Plataforma
          (Custom Claim <code className="font-mono font-bold">superadmin: true</code> o registro maestro en <code className="font-mono font-bold">/platform_admins</code>).
        </p>
        <div className="mt-6 p-4 rounded-xl bg-slate-100 dark:bg-slate-800/60 text-left text-xs font-mono space-y-1">
          <div><span className="text-slate-500">UID Actual:</span> {user?.uid || 'No autenticado'}</div>
          <div><span className="text-slate-500">Email:</span> {user?.email || 'N/A'}</div>
          <div><span className="text-slate-500">Estado de Privilegio:</span> Inautorizado</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Encabezado Maestro */}
      <div className={`p-6 rounded-2xl border shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 ${theme.panel}`}>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-sky-600 flex items-center justify-center text-white shadow-lg shadow-sky-600/30">
            <Cpu className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-slate-900 dark:text-white">
                Consola Central de Super Administrador
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border border-sky-300 dark:border-sky-800 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                Root Authority
              </span>
            </div>
            <p className={`text-xs mt-0.5 ${theme.muted}`}>
              Control soberano multi-inquilino, ruteo por dominios, formatos inmutables y migración no destructiva.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void loadInstitutions();
              void loadDomainRoutes();
              void loadMasterSchemas();
              notify('Datos de plataforma sincronizados');
            }}
            className="his-btn-secondary text-xs flex items-center gap-1.5 min-h-[40px] px-3 cursor-pointer"
            title="Recargar estado de la plataforma"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sincronizar
          </button>
        </div>
      </div>

      {/* Selector de Pestañas */}
      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('instituciones')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'instituciones'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          <Building2 className="w-4 h-4" />
          Instituciones (/institutions)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('dominios')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'dominios'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          <Globe className="w-4 h-4" />
          Ruteo de Dominios (/domain_routes)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('formatos')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'formatos'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          <FileText className="w-4 h-4" />
          Formatos Madre (/format_master_schemas)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('migracion')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'migracion'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          <Database className="w-4 h-4" />
          Migrador 1:1 No Destructivo
        </button>
      </div>

      {/* PESTAÑA 1: GESTIÓN DE INSTITUCIONES */}
      {activeTab === 'instituciones' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Formulario de Alta */}
          <div className={`p-6 rounded-2xl border shadow-sm ${theme.panel} lg:col-span-1`}>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
              <Plus className="w-4 h-4 text-sky-600" />
              Alta de Nueva Institución
            </h3>
            <p className={`text-xs mb-4 ${theme.muted}`}>
              Inicializa automáticamente el documento raíz y sus 4 subdocumentos canónicos (<code className="text-[11px]">/design</code>, <code className="text-[11px]">/operations</code>, <code className="text-[11px]">/service_prices</code>, <code className="text-[11px]">/catalogs</code>).
            </p>

            <form onSubmit={handleCreateInstitution} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                  Identificador único de sede (minúsculas y guiones)
                </label>
                <input
                  required
                  placeholder="Clave corta sin espacios ni acentos"
                  value={newInstId}
                  onChange={(e) => setNewInstId(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                  className={`w-full px-3 py-2 border rounded-lg text-xs font-mono font-bold ${theme.input}`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                  Nombre Oficial
                </label>
                <input
                  required
                  placeholder="Nombre oficial de la institución"
                  value={newInstName}
                  onChange={(e) => setNewInstName(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-xs font-semibold ${theme.input}`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                  Lema o Subtítulo
                </label>
                <input
                  placeholder="Lema o subtítulo institucional (opcional)"
                  value={newInstTagline}
                  onChange={(e) => setNewInstTagline(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-xs ${theme.input}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                    Primario
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={newInstPrimaryColor}
                      onChange={(e) => setNewInstPrimaryColor(e.target.value)}
                      className="w-8 h-8 rounded border p-0 cursor-pointer"
                    />
                    <span className="text-xs font-mono">{newInstPrimaryColor}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                    Acento
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={newInstAccentColor}
                      onChange={(e) => setNewInstAccentColor(e.target.value)}
                      className="w-8 h-8 rounded border p-0 cursor-pointer"
                    />
                    <span className="text-xs font-mono">{newInstAccentColor}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <InstitutionImageSlotPicker
                  theme={theme}
                  institutionId={newInstId || newInstName || 'nueva-institucion'}
                  slot="logo"
                  title="1. Logotipo Principal (App y Membrete)"
                  description="Se muestra en encabezado, acceso y documentos clínicos oficiales."
                  value={newInstLogoUrl}
                  hospitalName={newInstName}
                  compact
                  onChange={(res) => setNewInstLogoUrl(res.url)}
                  onClear={() => setNewInstLogoUrl('')}
                  onNotify={notify}
                />
                <InstitutionImageSlotPicker
                  theme={theme}
                  institutionId={newInstId || newInstName || 'nueva-institucion'}
                  slot="favicon"
                  title="2. Icono de Pestaña Superior Web (Favicon)"
                  description="Se muestra en las pestañas del navegador al navegar por la web y dentro de la app."
                  value={newInstFaviconUrl}
                  fallbackPreview={newInstAppIconUrl || newInstLogoUrl}
                  hospitalName={newInstName}
                  compact
                  onChange={(res) => setNewInstFaviconUrl(res.url)}
                  onClear={() => setNewInstFaviconUrl('')}
                  onNotify={notify}
                />
                <InstitutionImageSlotPicker
                  theme={theme}
                  institutionId={newInstId || newInstName || 'nueva-institucion'}
                  slot="appIcon"
                  title="3. Icono de Escritorio PC / Menú y Celulares"
                  description="Se usa al descargar esta subpágina como Web App en PC, Android e iOS."
                  value={newInstAppIconUrl}
                  fallbackPreview={newInstFaviconUrl || newInstLogoUrl}
                  hospitalName={newInstName}
                  compact
                  onChange={(res) => {
                    setNewInstAppIconUrl(res.url);
                    setNewInstAppIcon192Url(res.icon192Url || '');
                    setNewInstAppIcon512Url(res.icon512Url || '');
                    setNewInstAppleTouchIconUrl(res.appleTouchIconUrl || '');
                  }}
                  onClear={() => {
                    setNewInstAppIconUrl('');
                    setNewInstAppIcon192Url('');
                    setNewInstAppIcon512Url('');
                    setNewInstAppleTouchIconUrl('');
                  }}
                  onNotify={notify}
                />
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-2.5">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newInstIndependentSite}
                    onChange={(e) => setNewInstIndependentSite(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Activar Enlaces Exclusivos por Institución</span>
                </label>
                {newInstIndependentSite && (() => {
                  const previewUrls = getInstitutionExclusiveUrls(
                    newInstId || newInstName || 'clinica',
                    {
                      customDomainMediSwift: newInstCustomDomainMs || undefined,
                      customDomainAcheSwift: newInstCustomDomainAs || undefined,
                      status: newInstCustomDomainMs || newInstCustomDomainAs ? 'pending_dns' : 'not_provisioned',
                    },
                    edgeDomainInput,
                  );
                  return (
                    <div className="space-y-2 pt-1">
                      <div className="p-2.5 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-[11px] font-mono text-slate-700 dark:text-slate-200 space-y-1">
                        <div className="font-sans font-bold text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          Se activan en 0 segundos al registrar (exclusivos de este hospital)
                        </div>
                        <div className="break-all">MediSwift: {previewUrls.mediSwiftUrl}</div>
                        <div className="break-all">Ache-Swift: {previewUrls.acheSwiftUrl}</div>
                      </div>
                      <div>
                        <span className="ms-field-hint">
                          Dominio propio MediSwift (opcional · formato: portal.mihospital.com)
                        </span>
                        <input
                          type="text"
                          autoComplete="off"
                          pattern="^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)+$"
                          placeholder="portal.mihospital.com"
                          value={newInstCustomDomainMs}
                          onChange={(e) => setNewInstCustomDomainMs(e.target.value)}
                          className={`ms-validated-input w-full px-2.5 py-1.5 border rounded-lg text-xs font-mono ${theme.input}`}
                        />
                        <span className="ms-field-error">Ingresa un hostname válido sin https://</span>
                      </div>
                      <div>
                        <span className="ms-field-hint">
                          Dominio propio Ache-Swift (opcional · formato: expediente.mihospital.com)
                        </span>
                        <input
                          type="text"
                          autoComplete="off"
                          pattern="^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)+$"
                          placeholder="expediente.mihospital.com"
                          value={newInstCustomDomainAs}
                          onChange={(e) => setNewInstCustomDomainAs(e.target.value)}
                          className={`ms-validated-input w-full px-2.5 py-1.5 border rounded-lg text-xs font-mono ${theme.input}`}
                        />
                        <span className="ms-field-error">Ingresa un hostname válido sin https://</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <button
                type="submit"
                disabled={creatingInst}
                className="w-full his-btn-primary min-h-[42px] text-xs font-bold flex items-center justify-center gap-2 mt-2 cursor-pointer"
              >
                {creatingInst ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Creando Estructura Aislada…
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    Registrar Institución
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Lista de Instituciones Existentes */}
          <div className={`p-6 rounded-2xl border shadow-sm ${theme.panel} lg:col-span-2`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-sky-600" />
                Instituciones Registradas ({institutions.length})
              </h3>
            </div>

            {loadingInst ? (
              <div className="p-8 text-center text-xs text-slate-400">Cargando instituciones…</div>
            ) : institutions.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">No hay instituciones registradas.</div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {institutions.map((inst) => {
                  const exclusive = getInstitutionExclusiveUrls(inst.id, inst.hosting, edgeDomainInput);
                  return (
                    <div key={inst.id} className="py-4 flex flex-col gap-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-xs text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                            <span>{inst.name}</span>
                            <span className="font-mono text-[10px] text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                              /institutions/{inst.id}
                            </span>
                            <span className="text-[10.5px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                              {exclusive.customDomainLabel}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleOpenEditIdentity(inst.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                            title="Editar remotamente identidad, datos operativos y módulos en tiempo real"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Control Remoto en Vivo</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleOpenHostingModal(inst.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-xs font-bold text-sky-700 dark:text-sky-300 cursor-pointer"
                            title="Gestionar enlaces exclusivos y dominio propio"
                          >
                            <Globe className="w-3.5 h-3.5" />
                            <span>Enlaces y Dominio</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono">
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                          <div className="truncate">
                            <span className="font-sans font-bold text-[10px] uppercase text-slate-500 mr-1.5">MediSwift:</span>
                            <a href={exclusive.mediSwiftUrl} target="_blank" rel="noreferrer" className="text-sky-600 dark:text-sky-400 hover:underline font-semibold">
                              {exclusive.mediSwiftUrl}
                            </a>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard?.writeText(exclusive.mediSwiftUrl);
                                notify(`Enlace exclusivo MediSwift copiado: ${exclusive.mediSwiftUrl}`);
                              }}
                              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                              title="Copiar enlace exclusivo MediSwift"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <a
                              href={exclusive.mediSwiftUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-sky-600"
                              title="Abrir página exclusiva de MediSwift en pestaña nueva"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                          <div className="truncate">
                            <span className="font-sans font-bold text-[10px] uppercase text-slate-500 mr-1.5">Ache-Swift:</span>
                            <a href={exclusive.acheSwiftUrl} target="_blank" rel="noreferrer" className="text-sky-600 dark:text-sky-400 hover:underline font-semibold">
                              {exclusive.acheSwiftUrl}
                            </a>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard?.writeText(exclusive.acheSwiftUrl);
                                notify(`Enlace exclusivo Ache-Swift copiado: ${exclusive.acheSwiftUrl}`);
                              }}
                              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                              title="Copiar enlace exclusivo Ache-Swift"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <a
                              href={exclusive.acheSwiftUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-sky-600"
                              title="Abrir página exclusiva de Ache-Swift en pestaña nueva"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PESTAÑA 2: RUTEO DE DOMINIOS Y CLOUDFLARE AGENTS SDK */}
      {activeTab === 'dominios' && (
        <div className="space-y-6">
          <div className={`p-6 rounded-2xl border shadow-sm ${theme.panel} space-y-4`}>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-sky-600" />
                  <span>Cloudflare Agents SDK · Edge Router &amp; Durable Objects por Institución</span>
                </h3>
                <p className={`text-xs mt-0.5 ${theme.muted}`}>
                  Conecta opcionalmente el Worker <code className="font-mono">cloudflare-agents</code> para activar subdominios wildcard en 0s, SQLite físico aislado (<code className="font-mono">ClinicAgent</code>) y sincronización WebSocket instantánea.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={checkingEdge}
                  onClick={async () => {
                    const savedHost = setAgentsEdgeHost(edgeHostInput);
                    const savedDom = setAgentsEdgeBaseDomain(edgeDomainInput);
                    setEdgeHostInput(savedHost);
                    setEdgeDomainInput(savedDom);
                    if (!savedHost) {
                      setEdgeStatusMsg('Modo Firebase directo activo (/c/{id}). Configura una URL de Worker cuando despliegues Cloudflare Agents.');
                      notify('Configuración guardada (modo rutas exclusivas /c/{id})');
                      return;
                    }
                    setCheckingEdge(true);
                    const health = await clinicAgentClient.checkEdgeHealth(savedHost);
                    setCheckingEdge(false);
                    setEdgeStatusMsg(health.message);
                    notify(health.message, health.ok ? 'success' : 'warning');
                  }}
                  className="his-btn-primary text-xs px-4 min-h-[40px] flex items-center gap-1.5 cursor-pointer"
                >
                  {checkingEdge ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>Guardar y Verificar Edge</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                  URL del Worker Cloudflare Agents SDK (opcional)
                </label>
                <input
                  type="text"
                  placeholder="https://mediswift-agents-edge.tu-cuenta.workers.dev"
                  value={edgeHostInput}
                  onChange={(e) => setEdgeHostInput(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-xs font-mono ${theme.input}`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                  Dominio Base Wildcard en Cloudflare (opcional)
                </label>
                <input
                  type="text"
                  placeholder="mediswift.app"
                  value={edgeDomainInput}
                  onChange={(e) => setEdgeDomainInput(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-xs font-mono ${theme.input}`}
                />
              </div>
            </div>

            {edgeStatusMsg && (
              <div className="text-xs font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 rounded-xl px-3.5 py-2">
                {edgeStatusMsg}
              </div>
            )}

            {/* Control de Respaldo Aislado en Cloudflare R2 Vault */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-sky-600" />
                  <span>Cloudflare R2 Vault · Respaldo Aislado por Institución</span>
                </h4>
                <p className={`text-[11px] ${theme.muted}`}>
                  Exporta un snapshot inmutable de SQLite físico (<code className="font-mono">institutions/:id/backups/</code>) directamente al bucket R2.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={backupInstId}
                  onChange={(e) => setBackupInstId(e.target.value)}
                  className={`px-3 py-1.5 border rounded-lg text-xs font-bold ${theme.input}`}
                >
                  <option value="">Seleccionar institución...</option>
                  {institutions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.id})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={triggeringBackup || !backupInstId}
                  onClick={handleTriggerManualBackup}
                  className="his-btn-secondary text-xs px-3 py-1.5 min-h-[36px] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {triggeringBackup ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
                  <span>Disparar Respaldo R2</span>
                </button>
              </div>
            </div>

            {lastBackupResult && (
              <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-lg px-3 py-1.5">
                {lastBackupResult}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Formulario de Asignación */}
          <div className={`p-6 rounded-2xl border shadow-sm ${theme.panel} lg:col-span-1`}>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
              <Globe className="w-4 h-4 text-sky-600" />
              Mapear Dominio o Subdominio
            </h3>
            <p className={`text-xs mb-4 ${theme.muted}`}>
              Permite que cualquier cliente que ingrese por este hostname sea direccionado automáticamente a su institución correspondiente.
            </p>

            <form onSubmit={handleSaveDomainRoute} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                  Hostname Normalizado
                </label>
                <span className="ms-field-hint">Formato: portal.mihospital.com (sin https://)</span>
                <input
                  required
                  type="text"
                  autoComplete="off"
                  pattern="^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)+$"
                  placeholder="portal.mihospital.com"
                  value={newHostname}
                  onChange={(e) => setNewHostname(e.target.value)}
                  className={`ms-validated-input w-full px-3 py-2 border rounded-lg text-xs font-mono ${theme.input}`}
                />
                <span className="ms-field-error">Ingresa un hostname válido, por ejemplo portal.mihospital.com</span>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                  Institución de Destino
                </label>
                <select
                  required
                  value={newRouteInstId}
                  onChange={(e) => setNewRouteInstId(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-xs font-bold ${theme.input}`}
                >
                  <option value="">Seleccione una institución…</option>
                  {institutions.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.id})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={savingRoute}
                className="w-full his-btn-primary min-h-[42px] text-xs font-bold flex items-center justify-center gap-2 mt-2 cursor-pointer"
              >
                {savingRoute ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Guardando Ruta…
                  </>
                ) : (
                  <>
                    <Globe className="w-3.5 h-3.5" />
                    Registrar Mapeo de Dominio
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Tabla de Rutas Activas */}
          <div className={`p-6 rounded-2xl border shadow-sm ${theme.panel} lg:col-span-2`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Server className="w-4 h-4 text-sky-600" />
                Rutas de Dominio Activas en /domain_routes ({domainRoutes.length})
              </h3>
            </div>

            {loadingRoutes ? (
              <div className="p-8 text-center text-xs text-slate-400">Cargando rutas de dominio…</div>
            ) : domainRoutes.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">No hay dominios mapeados todavía.</div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {domainRoutes.map((route) => (
                  <div key={route.hostname} className="py-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <Globe className="w-4 h-4 text-slate-400" />
                      <div>
                        <div className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                          {route.hostname}
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1">
                          Direcciona a: <span className="font-mono font-semibold text-sky-600 dark:text-sky-400">/institutions/{route.institutionId}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDeleteDomainRoute(route.hostname)}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-800 cursor-pointer"
                        title="Eliminar mapeo de dominio"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 3: FORMATOS MADRE ACHESWIFT */}
      {activeTab === 'formatos' && (
        <div className={`p-6 rounded-2xl border shadow-sm ${theme.panel}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-sky-600" />
                Catálogo Global de Formatos Madre (/format_master_schemas)
              </h3>
              <p className={`text-xs mt-0.5 ${theme.muted}`}>
                Plantillas clínicas maestras del sistema. Solo el administrador principal puede publicar nuevas versiones.
              </p>
            </div>

            <button
              type="button"
              onClick={handlePublishDefaultSchemas}
              disabled={publishingSchema}
              className="his-btn-primary text-xs flex items-center gap-2 px-3.5 py-2 cursor-pointer self-start sm:self-auto"
            >
              {publishingSchema ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Publicando…
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  Publicar Esquemas Base AcheSwift
                </>
              )}
            </button>
          </div>

          {loadingSchemas ? (
            <div className="p-8 text-center text-xs text-slate-400">Cargando catálogo de formatos…</div>
          ) : masterSchemas.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400 space-y-2">
              <p>No se encontraron esquemas madre registrados en Firestore.</p>
              <p className="text-[11px]">Haga clic en &quot;Publicar Esquemas Base AcheSwift&quot; para inicializar el catálogo oficial.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {masterSchemas.map((schema) => (
                <div
                  key={schema.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/40 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                      {schema.id}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">Inmutable</span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    {schema.title || schema.id}
                  </h4>
                  <p className="text-[11px] text-slate-500 line-clamp-2">
                    {schema.description || 'Sin descripción'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PESTAÑA 4: MIGRACIÓN 1:1 NO DESTRUCTIVA */}
      {activeTab === 'migracion' && (
        <div className="space-y-6">
          <div className={`p-6 rounded-2xl border shadow-sm ${theme.panel}`}>
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600">
                <Database className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Migrador Soberano 1:1 No Destructivo
                </h3>
                <p className={`text-xs ${theme.muted}`}>
                  Esta herramienta migra los pacientes, personal médico, empleados, catálogo de medicamentos y configuraciones
                  desde las colecciones raíz históricas de <code className="font-bold">medicaciudad</code> hacia el árbol canónico aislado <code className="font-bold">/institutions/&#123;institutionId&#125;/...</code>.
                </p>
                <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  Garantía de Integridad: Copia verificada sin borrado. Los datos de origen permanecen 100% intactos.
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <div className="flex-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                  Institución Destino de la Migración
                </label>
                <select
                  value={migTargetInst}
                  onChange={(e) => setMigTargetInst(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-xs font-bold ${theme.input}`}
                >
                  {institutions.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.id})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:self-end">
                <button
                  type="button"
                  onClick={runNonDestructiveMigration}
                  disabled={isMigrating}
                  className="his-btn-primary min-h-[42px] px-6 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto"
                >
                  {isMigrating ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Migrando Datos…
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Ejecutar Migración 1:1
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Resumen de Migración */}
          {migrationSummary && (
            <div className={`p-6 rounded-2xl border shadow-sm ${theme.panel} space-y-4`}>
              <div className="flex items-center gap-2 text-emerald-600 font-bold text-xs uppercase tracking-wider">
                <CheckCircle2 className="w-4 h-4" />
                Resumen de Verificación de Copia
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400">Pacientes Copiados</span>
                  <div className="text-xl font-black text-slate-900 dark:text-white mt-1">
                    {migrationSummary.patientsCount}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400">Personal Médico</span>
                  <div className="text-xl font-black text-slate-900 dark:text-white mt-1">
                    {migrationSummary.staffCount}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400">Empleados / Usuarios</span>
                  <div className="text-xl font-black text-slate-900 dark:text-white mt-1">
                    {migrationSummary.employeesCount}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400">Medicamentos</span>
                  <div className="text-xl font-black text-slate-900 dark:text-white mt-1">
                    {migrationSummary.medsCount}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Consola de Logs en Vivo */}
          {migrationLogs.length > 0 && (
            <div className="p-4 rounded-2xl border border-slate-800 bg-slate-950 font-mono text-[11px] text-slate-300 space-y-1 max-h-72 overflow-y-auto">
              <div className="text-slate-500 font-bold mb-2 pb-1 border-b border-slate-800 flex items-center justify-between">
                <span>Bitácora de Operaciones de Migración</span>
                <span>{migrationLogs.length} eventos</span>
              </div>
              {migrationLogs.map((log, index) => (
                <div key={index} className="leading-relaxed">
                  {log}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Control Remoto en Tiempo Real de Institución */}
      {editingTenant && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="superadmin-edit-identity-title"
        >
          <div className={`w-full max-w-2xl rounded-2xl border shadow-2xl p-6 space-y-4 max-h-[92vh] overflow-y-auto ${theme.panel}`}>
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 id="superadmin-edit-identity-title" className="text-sm font-black text-slate-900 dark:text-white">
                  Control Remoto en Tiempo Real · {editingTenant.name || editingTenant.id}
                </h3>
                <p className={`text-[11px] font-mono ${theme.muted}`}>
                  /institutions/{editingTenant.id} · Aplica en vivo en las páginas independientes abiertas sin cambiar tu sesión central
                </p>
              </div>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditingTenant(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              {([
                { id: 'identidad', label: 'Identidad y Marca' },
                { id: 'operacion', label: 'Operación y Registro Sanitario' },
                { id: 'modulos', label: 'Módulos Habilitados' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setEditModalTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    editModalTab === tab.id
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSaveEditIdentity} className="space-y-3">
              {editModalTab === 'identidad' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                      Nombre Oficial del Hospital
                    </label>
                    <input
                      required
                      value={editForm.name}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
                      className={`w-full px-3 py-2 border rounded-lg text-xs font-semibold ${theme.input}`}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                        Nombre Corto
                      </label>
                      <input
                        value={editForm.shortName}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, shortName: e.target.value }))}
                        className={`w-full px-3 py-2 border rounded-lg text-xs ${theme.input}`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                        Lema / Subtítulo
                      </label>
                      <input
                        value={editForm.tagline}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, tagline: e.target.value }))}
                        className={`w-full px-3 py-2 border rounded-lg text-xs ${theme.input}`}
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <InstitutionImageSlotPicker
                      theme={theme}
                      institutionId={editingTenant.id}
                      slot="logo"
                      title="1. Logotipo Principal (App y Membrete)"
                      description="Encabezado, login y membrete oficial de documentos."
                      value={editForm.logoUrl}
                      hospitalName={editForm.name}
                      compact
                      onChange={(res) => setEditForm((prev) => ({ ...prev, logoUrl: res.url }))}
                      onClear={() => setEditForm((prev) => ({ ...prev, logoUrl: '' }))}
                      onNotify={notify}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <InstitutionImageSlotPicker
                        theme={theme}
                        institutionId={editingTenant.id}
                        slot="favicon"
                        title="2. Icono Pestaña Web"
                        description="Pestañas del navegador web."
                        value={editForm.faviconUrl}
                        fallbackPreview={editForm.appIconUrl || editForm.logoUrl}
                        hospitalName={editForm.shortName || editForm.name}
                        compact
                        onChange={(res) => setEditForm((prev) => ({ ...prev, faviconUrl: res.url }))}
                        onClear={() => setEditForm((prev) => ({ ...prev, faviconUrl: '' }))}
                        onNotify={notify}
                      />
                      <InstitutionImageSlotPicker
                        theme={theme}
                        institutionId={editingTenant.id}
                        slot="appIcon"
                        title="3. Icono Escritorio / Móvil"
                        description="Acceso directo PC, Android e iOS."
                        value={editForm.appIconUrl}
                        fallbackPreview={editForm.faviconUrl || editForm.logoUrl}
                        hospitalName={editForm.shortName || editForm.name}
                        compact
                        onChange={(res) =>
                          setEditForm((prev) => ({
                            ...prev,
                            appIconUrl: res.url,
                            appIcon192Url: res.icon192Url || '',
                            appIcon512Url: res.icon512Url || '',
                            appleTouchIconUrl: res.appleTouchIconUrl || '',
                          }))
                        }
                        onClear={() =>
                          setEditForm((prev) => ({
                            ...prev,
                            appIconUrl: '',
                            appIcon192Url: '',
                            appIcon512Url: '',
                            appleTouchIconUrl: '',
                          }))
                        }
                        onNotify={notify}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                        Color Primario
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={editForm.primary}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, primary: e.target.value }))}
                          className="w-8 h-8 rounded border p-0 cursor-pointer"
                        />
                        <span className="text-xs font-mono">{editForm.primary}</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                        Color Acento
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={editForm.accent}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, accent: e.target.value }))}
                          className="w-8 h-8 rounded border p-0 cursor-pointer"
                        />
                        <span className="text-xs font-mono">{editForm.accent}</span>
                      </div>
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                        Modo Visual por Defecto
                      </label>
                      <select
                        value={editForm.mode}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, mode: e.target.value as 'system' | 'light' | 'dark' }))}
                        className={`w-full px-3 py-2 border rounded-lg text-xs ${theme.input}`}
                      >
                        <option value="system">Automático del sistema</option>
                        <option value="light">Modo Claro Clínico</option>
                        <option value="dark">Modo Nocturno</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {editModalTab === 'operacion' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                      Domicilio Oficial (Membrete e Impresión)
                    </label>
                    <input
                      value={editForm.address}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, address: e.target.value }))}
                      className={`w-full px-3 py-2 border rounded-lg text-xs ${theme.input}`}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                        Teléfono Principal
                      </label>
                      <input
                        value={editForm.phone}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, phone: e.target.value }))}
                        className={`w-full px-3 py-2 border rounded-lg text-xs ${theme.input}`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                        Teléfono Urgencias
                      </label>
                      <input
                        value={editForm.emergencyPhone}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, emergencyPhone: e.target.value }))}
                        className={`w-full px-3 py-2 border rounded-lg text-xs ${theme.input}`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                        Prefijo de Folio
                      </label>
                      <input
                        value={editForm.folioPrefix}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, folioPrefix: e.target.value }))}
                        className={`w-full px-3 py-2 border rounded-lg text-xs font-mono uppercase ${theme.input}`}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                        CLUES
                      </label>
                      <input
                        value={editForm.clues}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, clues: e.target.value }))}
                        className={`w-full px-3 py-2 border rounded-lg text-xs font-mono ${theme.input}`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                        Licencia Sanitaria
                      </label>
                      <input
                        value={editForm.licenciaSanitaria}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, licenciaSanitaria: e.target.value }))}
                        className={`w-full px-3 py-2 border rounded-lg text-xs font-mono ${theme.input}`}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                        Responsable Sanitario
                      </label>
                      <input
                        value={editForm.responsableSanitario}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, responsableSanitario: e.target.value }))}
                        className={`w-full px-3 py-2 border rounded-lg text-xs ${theme.input}`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                        Cédula Responsable
                      </label>
                      <input
                        value={editForm.cedulaResponsable}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, cedulaResponsable: e.target.value }))}
                        className={`w-full px-3 py-2 border rounded-lg text-xs font-mono ${theme.input}`}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                        Razón Social
                      </label>
                      <input
                        value={editForm.razonSocial}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, razonSocial: e.target.value }))}
                        className={`w-full px-3 py-2 border rounded-lg text-xs ${theme.input}`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                        RFC
                      </label>
                      <input
                        value={editForm.rfc}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, rfc: e.target.value }))}
                        className={`w-full px-3 py-2 border rounded-lg text-xs font-mono uppercase ${theme.input}`}
                      />
                    </div>
                  </div>
                </div>
              )}

              {editModalTab === 'modulos' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {([
                    ['urgencias', 'Urgencias y Triage'],
                    ['hospitalizacion', 'Hospitalización y Piso'],
                    ['farmacia', 'Farmacia e Inventario'],
                    ['laboratorio', 'Laboratorio Clínico'],
                    ['imagenologia', 'Imagenología y Gabinete'],
                    ['aseguradoras', 'Aseguradoras y Cobranza'],
                    ['censo', 'Censo Hospitalario'],
                    ['reportes', 'Reportes Estadísticos'],
                    ['quirofano', 'Quirófano y Cirugía'],
                    ['portalPacientes', 'Portal de Pacientes'],
                  ] as Array<[keyof TenantModuleMatrix, string]>).map(([modKey, modLabel]) => (
                    <label
                      key={modKey}
                      className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <span className="text-xs font-semibold">{modLabel}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(editForm.modules[modKey])}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            modules: { ...prev.modules, [modKey]: e.target.checked },
                          }))
                        }
                        className="rounded border-slate-300"
                      />
                    </label>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingTenant(null)}
                  className="his-btn-secondary text-xs px-4 py-2"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="his-btn-primary text-xs px-4 py-2 flex items-center gap-1.5 cursor-pointer"
                >
                  {savingEdit ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>{savingEdit ? 'Propagando en vivo…' : 'Aplicar Remotamente en Tiempo Real'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Página Independiente y Dominio Propio */}
      {hostingTenant && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="superadmin-hosting-title"
        >
          <div className={`w-full max-w-2xl rounded-2xl border shadow-2xl p-6 space-y-4 max-h-[92vh] overflow-y-auto ${theme.panel}`}>
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 id="superadmin-hosting-title" className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Globe className="w-4 h-4 text-sky-600" />
                  <span>Página Independiente · {hostingTenant.name}</span>
                </h3>
                <p className={`text-[11px] font-mono ${theme.muted}`}>
                  /institutions/{hostingTenant.id} · Sitio bloqueado por origen (cero mezcla de marcas o pacientes)
                </p>
              </div>
              <button
                type="button"
                disabled={savingHosting}
                onClick={() => setHostingTenant(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveHostingConfig} className="space-y-4">
              {(() => {
                const liveUrls = getInstitutionExclusiveUrls(hostingTenant.id, hostingForm, edgeDomainInput);
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 space-y-1">
                      <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400 block">
                        Enlace MediSwift Exclusivo (Activo Ahora)
                      </span>
                      <div className="font-mono font-bold break-all flex items-center justify-between gap-1.5">
                        <a href={liveUrls.mediSwiftUrl} target="_blank" rel="noreferrer" className="text-sky-700 dark:text-sky-300 hover:underline">
                          {liveUrls.mediSwiftUrl}
                        </a>
                        <a
                          href={liveUrls.mediSwiftUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sky-600 hover:text-sky-500 shrink-0"
                          title="Abrir enlace MediSwift exclusivo"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                    <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 space-y-1">
                      <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400 block">
                        Enlace Ache-Swift Exclusivo (Activo Ahora)
                      </span>
                      <div className="font-mono font-bold break-all flex items-center justify-between gap-1.5">
                        <a href={liveUrls.acheSwiftUrl} target="_blank" rel="noreferrer" className="text-sky-700 dark:text-sky-300 hover:underline">
                          {liveUrls.acheSwiftUrl}
                        </a>
                        <a
                          href={liveUrls.acheSwiftUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sky-600 hover:text-sky-500 shrink-0"
                          title="Abrir enlace Ache-Swift exclusivo"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                    Site ID MediSwift (Firebase Multi-Site)
                  </label>
                  <input
                    required
                    value={hostingForm.siteIdMediSwift}
                    onChange={(e) => setHostingForm((prev) => ({ ...prev, siteIdMediSwift: normalizeHostingSlug(e.target.value) }))}
                    className={`w-full px-3 py-2 border rounded-lg text-xs font-mono ${theme.input}`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                    Site ID Ache-Swift (Firebase Multi-Site)
                  </label>
                  <input
                    required
                    value={hostingForm.siteIdAcheSwift}
                    onChange={(e) => setHostingForm((prev) => ({ ...prev, siteIdAcheSwift: normalizeHostingSlug(e.target.value) }))}
                    className={`w-full px-3 py-2 border rounded-lg text-xs font-mono ${theme.input}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                    Dominio Propio MediSwift (opcional)
                  </label>
                  <span className="ms-field-hint">Formato: portal.mihospital.com</span>
                  <input
                    type="text"
                    autoComplete="off"
                    pattern="^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)+$"
                    placeholder="portal.mihospital.com"
                    value={hostingForm.customDomainMediSwift || ''}
                    onChange={(e) => setHostingForm((prev) => ({ ...prev, customDomainMediSwift: e.target.value }))}
                    className={`ms-validated-input w-full px-3 py-2 border rounded-lg text-xs font-mono ${theme.input}`}
                  />
                  <span className="ms-field-error">Hostname inválido</span>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                    Dominio Propio Ache-Swift (opcional)
                  </label>
                  <span className="ms-field-hint">Formato: expediente.mihospital.com</span>
                  <input
                    type="text"
                    autoComplete="off"
                    pattern="^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)+$"
                    placeholder="expediente.mihospital.com"
                    value={hostingForm.customDomainAcheSwift || ''}
                    onChange={(e) => setHostingForm((prev) => ({ ...prev, customDomainAcheSwift: e.target.value }))}
                    className={`ms-validated-input w-full px-3 py-2 border rounded-lg text-xs font-mono ${theme.input}`}
                  />
                  <span className="ms-field-error">Hostname inválido</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-200 space-y-2 text-[11px] font-mono">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans font-bold text-slate-300 uppercase text-[10px]">
                    Comando de Aprovisionamiento y Despliegue Multi-Site
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const cmd = buildProvisionCommand({ ...hostingTenant, hosting: hostingForm }, true);
                      if (navigator.clipboard?.writeText) {
                        void navigator.clipboard.writeText(cmd);
                        notify('Comando de despliegue independiente copiado');
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white font-sans font-bold text-[10.5px] cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copiar Comando</span>
                  </button>
                </div>
                <div className="break-all text-sky-300">
                  {buildProvisionCommand({ ...hostingTenant, hosting: hostingForm }, true)}
                </div>
                <div className="font-sans text-[10.5px] text-slate-400 pt-1 border-t border-slate-800">
                  DNS para dominio propio: apunta registro A a <strong>199.36.158.100</strong> y agrega el registro TXT de verificación en Firebase Hosting.
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  disabled={savingHosting}
                  onClick={() => setHostingTenant(null)}
                  className="his-btn-secondary text-xs px-4 py-2"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  disabled={savingHosting}
                  className="his-btn-primary text-xs px-4 py-2 flex items-center gap-1.5 cursor-pointer"
                >
                  {savingHosting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>{savingHosting ? 'Guardando…' : 'Guardar Configuración Web y Rutas'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
