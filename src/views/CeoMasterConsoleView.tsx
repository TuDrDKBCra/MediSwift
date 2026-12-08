import React, { useState, useMemo } from 'react';
import {
  ShieldCheck,
  Building2,
  Palette,
  Layers,
  GitBranch,
  Database,
  ArrowRight,
  Plus,
  Trash2,
  Download,
  Upload,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Eye,
  Lock,
  Globe,
  Sliders,
  Sparkles,
  ExternalLink,
  Crown,
  Clipboard,
  RotateCcw,
  Link as LinkIcon,
  Sun,
  Moon,
  Monitor,
  FileText,
} from 'lucide-react';
import {
  cleanImageSource,
  extractFromClipboardEvent,
  pasteImageOrUrlFromClipboard,
} from '../utils/imageInputHelper';
import { useTenant } from '../hooks/useTenant';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { getContrastTextColor, getContrastRatio } from '../utils/contrast';
import { isBackgroundDark } from '../utils/contrastEngine';
import { logClinicalEvent } from '../services/clinicalAuditService';
import { clinicalInstitutionService } from '../services/clinicalInstitutionService';
import { saveHospitalPrintConfig } from '../types/printConfig';
import { persistMultiLayerSetting, cleanFirestoreData, idbSetSetting } from '../services/persistentSettingsService';
import type { TenantProfile, VersionReleaseChannel } from '../types/tenant';
import type { Theme } from '../types';
import { useAuth } from '../hooks/useAuth';
import { isOriginLockedToSingleTenant } from '../utils/bootBrandingSync';
import { SuperAdminConsoleView } from './SuperAdminConsoleView';

interface Props {
  theme: Theme;
  isSuperAdmin?: boolean;
  onNotify?: (msg: string, type?: 'success' | 'error' | 'warning') => void;
}

type CeoTab = 'flota' | 'creador' | 'versiones' | 'datos';

export function CeoMasterConsoleView({ theme, isSuperAdmin: propIsSuperAdmin, onNotify }: Props) {
  const { isSuperAdmin: authIsSuperAdmin } = useAuth();
  const effectiveIsSuperAdmin = propIsSuperAdmin ?? authIsSuperAdmin;

  if (isOriginLockedToSingleTenant()) {
    return (
      <div className={`p-8 text-center max-w-lg mx-auto my-12 rounded-2xl border shadow-xl ${theme.panel}`}>
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-sky-100 dark:bg-sky-950/60 flex items-center justify-center text-sky-600">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900 dark:text-white">URL Exclusiva de Institución</h2>
        <p className={`text-sm mt-2 ${theme.muted}`}>
          Este enlace está aislado exclusivamente para esta clínica. Para administrar todas las instituciones de forma centralizada, accede desde el Hub Maestro de MediSwift.
        </p>
      </div>
    );
  }

  if (effectiveIsSuperAdmin) {
    return (
      <SuperAdminConsoleView
        theme={theme}
        isSuperAdmin={true}
        onNotify={onNotify ? (msg, type = 'success') => onNotify(msg, type) : undefined}
      />
    );
  }

  return (
    <div className={`p-8 text-center max-w-lg mx-auto my-12 rounded-2xl border shadow-xl ${theme.panel}`}>
      <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-950/60 flex items-center justify-center text-red-600">
        <Lock className="w-8 h-8" />
      </div>
      <h2 className="text-xl font-black text-slate-900 dark:text-white">Acceso Restringido</h2>
      <p className={`text-sm mt-2 ${theme.muted}`}>
        Esta sección requiere privilegios confirmados de Super Administrador de la plataforma.
      </p>
    </div>
  );
}

export function LegacyCeoMasterConsoleViewInternal({ theme, onNotify }: Props) {
  const {
    activeTenant,
    fleet,
    switchTenant,
    updateTenant,
    createTenant,
    removeTenant,
    exportTenant,
    importTenant,
  } = useTenant();

  const [currentTab, setCurrentTab] = useState<CeoTab>('flota');
  const [selectedTenantId, setSelectedTenantId] = useState<string>(activeTenant.id);
  const [editingTenant, setEditingTenant] = useState<TenantProfile>(activeTenant);
  const [testingDb, setTestingDb] = useState<boolean>(false);
  const [dbStatus, setDbStatus] = useState<any>(null);
  const [previewMode, setPreviewMode] = useState<'app' | 'print'>('app');

  // Métricas accesibles de contraste en tiempo real (WCAG 2.1)
  const primaryTextColor = useMemo(
    () => getContrastTextColor(editingTenant.theme.primary),
    [editingTenant.theme.primary]
  );
  const primaryContrastRatio = useMemo(
    () => getContrastRatio(editingTenant.theme.primary, primaryTextColor),
    [editingTenant.theme.primary, primaryTextColor]
  );
  const primaryIsDark = useMemo(
    () => isBackgroundDark(editingTenant.theme.primary),
    [editingTenant.theme.primary]
  );

  const accentTextColor = useMemo(
    () => getContrastTextColor(editingTenant.theme.accent),
    [editingTenant.theme.accent]
  );
  const accentContrastRatio = useMemo(
    () => getContrastRatio(editingTenant.theme.accent, accentTextColor),
    [editingTenant.theme.accent, accentTextColor]
  );

  // Sincronizar edición cuando cambia la selección
  const handleSelectTenant = (tenant: TenantProfile) => {
    setSelectedTenantId(tenant.id);
    setEditingTenant({ ...tenant });
    setDbStatus(null);
  };

  // Test de conexión a base de datos de la rama
  const handleTestDatabase = async (tenant: TenantProfile) => {
    setTestingDb(true);
    setDbStatus(null);
    try {
      const result = await tenantDatabaseBridge.testTenantConnection(tenant);
      setDbStatus(result);
      if (onNotify) {
        onNotify(
          result.ok
            ? `Conexión verificada: ${result.mode} (${result.latencyMs}ms)`
            : `Error de servidor: ${result.message}`,
          result.ok ? 'success' : 'error'
        );
      }
    } finally {
      setTestingDb(false);
    }
  };

  // Guardar cambios del formulario de edición
  const handleSaveEdits = async () => {
    await updateTenant(editingTenant);
    try {
      localStorage.setItem(`mediswift-theme:${editingTenant.id}`, editingTenant.theme.mode || 'light');
      const prefKey = `mediswift_user_ui_preferences:${editingTenant.id}`;
      const rawPref = localStorage.getItem(prefKey);
      const existingPref = rawPref ? JSON.parse(rawPref) : {};
      const mergedPref = {
        ...existingPref,
        hospitalDisplayName: editingTenant.name,
        hospitalLocation: editingTenant.location,
        hospitalAddress: editingTenant.address,
        hospitalClues: editingTenant.clues,
        hospitalLogoUrl: editingTenant.logoUrl || '',
        shellPrimary: editingTenant.theme.primary,
        shellAccent: editingTenant.theme.accent,
        shellNavy: editingTenant.theme.navy || '#071527',
        shellBgLight: editingTenant.theme.bgLight || '#F8FAFC',
        shellBgDark: editingTenant.theme.bgDark || '#0A101D',
        shellSurfaceLight: editingTenant.theme.surfaceLight || '#FFFFFF',
        shellSurfaceDark: editingTenant.theme.surfaceDark || '#0F172A',
        fontFamily: editingTenant.theme.fontFamily,
      };
      localStorage.setItem(prefKey, JSON.stringify(mergedPref));
      await idbSetSetting(prefKey, mergedPref);
    } catch {}

    // Sincronizar automáticamente diseñador de formatos de impresión, membretes oficiales y expediente AcheSwift
    await saveHospitalPrintConfig(editingTenant.id, {
      institutionName: editingTenant.name,
      subtitle: editingTenant.tagline || '',
      address: editingTenant.address || '',
      phone: editingTenant.phone || '',
      clues: editingTenant.clues || '',
      logoUrl: editingTenant.logoUrl || '',
      accentColor: editingTenant.theme.primary,
      licenciaSanitaria: editingTenant.licenciaSanitaria,
      responsableSanitario: editingTenant.responsableSanitario,
      cedulaResponsable: editingTenant.cedulaResponsable,
      rfc: editingTenant.rfc,
    });
    void clinicalInstitutionService.saveInstitution({
      id: editingTenant.id,
      name: editingTenant.name,
      tagline: editingTenant.tagline,
      address: editingTenant.address,
      phone: editingTenant.phone,
      clues: editingTenant.clues,
      oid: editingTenant.oid,
      licenciaSanitaria: editingTenant.licenciaSanitaria,
      responsableSanitario: editingTenant.responsableSanitario,
      cedulaResponsable: editingTenant.cedulaResponsable,
      rfc: editingTenant.rfc,
      emailContacto: editingTenant.emailContacto,
      logoUrl: editingTenant.logoUrl || '',
      templateId: 'default',
      primaryColor: editingTenant.theme.primary,
      fontFamily: editingTenant.theme.fontFamily,
    });
    await persistMultiLayerSetting({
      localKey: `mediswift_hospital_${editingTenant.id}`,
      firestoreDocId: `hospital_${editingTenant.id}`,
      value: {
        id: editingTenant.id,
        name: editingTenant.name,
        tagline: editingTenant.tagline,
        address: editingTenant.address,
        phone: editingTenant.phone,
        location: editingTenant.location,
        clues: editingTenant.clues,
        oid: editingTenant.oid,
        licenciaSanitaria: editingTenant.licenciaSanitaria,
        responsableSanitario: editingTenant.responsableSanitario,
        cedulaResponsable: editingTenant.cedulaResponsable,
        rfc: editingTenant.rfc,
        emailContacto: editingTenant.emailContacto,
        subscription: editingTenant.subscription,
        logoUrl: editingTenant.logoUrl || '',
        theme: editingTenant.theme,
        updatedAt: new Date().toISOString(),
      },
    });

    void logClinicalEvent('ceo_config_change', 'admin', editingTenant.id, {
      tenantName: editingTenant.name,
      theme: editingTenant.theme,
      subscription: editingTenant.subscription,
      clues: editingTenant.clues,
    });
    // Disparar sincronización global instantánea sin recarga manual
    try {
      window.dispatchEvent(new CustomEvent('mediswift_tenant_changed', { detail: editingTenant }));
      window.dispatchEvent(new CustomEvent('mediswift_branding_updated', { detail: editingTenant }));
      window.dispatchEvent(new Event('mediswift_ui_prefs_changed'));
    } catch {}
    if (onNotify) {
      onNotify(`Rama "${editingTenant.name}" actualizada en el ecosistema MediSwift.`, 'success');
    }
  };

  // Crear una nueva rama/hospital
  const handleCreateNewHospital = async () => {
    const nuevo = createTenant({
      name: 'Nueva Clínica Asociada',
      shortName: 'Nueva Clínica',
      tagline: 'Centro Médico Quirúrgico',
      theme: {
        primary: '#0B2F64',
        accent: '#7CB342',
        navy: '#071527',
        bgLight: '#F8FAFC',
        bgDark: '#0A101D',
        surfaceLight: '#FFFFFF',
        surfaceDark: '#0F172A',
        fontFamily: 'plus-jakarta',
        mode: 'light',
        contrast: 'standard',
      },
    });
    await updateTenant(nuevo);
    handleSelectTenant(nuevo);
    setCurrentTab('creador');
    if (onNotify) {
      onNotify(`Nueva rama creada: ${nuevo.name}. Personalízala a continuación.`, 'success');
    }
  };

  // Exportar archivo .swift-tenant.json
  const handleExport = (tenant: TenantProfile) => {
    const jsonStr = exportTenant(tenant.id);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tenant.id}-swift-tenant.json`;
    a.click();
    URL.revokeObjectURL(url);
    if (onNotify) {
      onNotify(`Archivo de configuración exportado para ${tenant.shortName}.`, 'success');
    }
  };

  // Importar archivo .swift-tenant.json
  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const imported = importTenant(text);
        handleSelectTenant(imported);
        if (onNotify) {
          onNotify(`Rama "${imported.name}" importada exitosamente al ecosistema.`, 'success');
        }
      } catch (err: any) {
        if (onNotify) {
          onNotify(`Error al importar: ${err?.message || 'Archivo inválido'}`, 'error');
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Banner Principal del CEO Command Center */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 text-white p-6 md:p-8 shadow-xl border border-slate-800">
        <div
          className="absolute right-0 top-0 w-96 h-96 rounded-full blur-3xl pointer-events-none opacity-20"
          style={{ backgroundColor: editingTenant.theme.accent || '#0284c7' }}
        />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold tracking-wide text-sky-300">
              <Crown className="w-3.5 h-3.5 text-sky-400" />
              CONSOLA MAESTRA DE OPERACIONES Y FRANQUICIAS · CEO & SUPERADMIN
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              Ecosistema Multi-Sede <span style={{ color: editingTenant.theme.accent || '#38bdf8' }}>MediSwift Core</span>
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              Administración centralizada de tu marca principal MediSwift y las sedes hospitalarias configuradas, con independencia visual absoluta y separación estricta de bases de datos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleCreateNewHospital}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm shadow-md transition-all active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              Crear Nuevo Hospital Cliente
            </button>
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium text-sm border border-white/10 transition-all cursor-pointer">
              <Upload className="w-4 h-4 text-sky-300" />
              Importar Rama (.json)
              <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
            </label>
          </div>
        </div>

        {/* Barra de Estado del Tronco */}
        <div className="mt-6 pt-5 border-t border-white/10 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-slate-400 block">Motor & Tronco Maestro:</span>
            <span className="font-bold text-white flex items-center gap-1.5 mt-0.5">
              <GitBranch className="w-3.5 h-3.5 text-sky-400" /> MediSwift Core v2.6.0
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Flota de Marcas:</span>
            <span className="font-bold text-white mt-0.5 block">{fleet.length} Sedes configuradas</span>
          </div>
          <div>
            <span className="text-slate-400 block">Instancia en Uso Local:</span>
            <span className="font-bold text-sky-400 mt-0.5 block truncate">
              {activeTenant.name || 'MediSwift Clinical Platform'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Aislamiento de Bases de Datos:</span>
            <span className="font-bold text-emerald-400 flex items-center gap-1.5 mt-0.5">
              <Lock className="w-3.5 h-3.5" /> 100% Segregado (Cero Pérdida)
            </span>
          </div>
        </div>
      </div>

      {/* Selector de Pestañas */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
        <button
          onClick={() => setCurrentTab('flota')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
            currentTab === 'flota'
              ? 'bg-[#0B2F64] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Building2 className="w-4 h-4" />
          Flota de Hospitales ({fleet.length})
        </button>
        <button
          onClick={() => setCurrentTab('creador')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
            currentTab === 'creador'
              ? 'bg-[#0B2F64] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Palette className="w-4 h-4" />
          Diseñador de Marca & Temas
        </button>
        <button
          onClick={() => setCurrentTab('versiones')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
            currentTab === 'versiones'
              ? 'bg-[#0B2F64] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Sliders className="w-4 h-4" />
          Módulos y Congelamiento
        </button>
        <button
          onClick={() => setCurrentTab('datos')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
            currentTab === 'datos'
              ? 'bg-[#0B2F64] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Database className="w-4 h-4" />
          Aislamiento de Bases de Datos
        </button>
      </div>

      {/* CONTENIDO 1: FLOTA DE HOSPITALES / RAMAS SWIFT */}
      {currentTab === 'flota' && (
        <div className="space-y-6">
          {/* SECCIÓN 1: MARCA MAESTRA */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-400" />
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  MediSwift Core
                </h2>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300">
                Sede Principal
              </span>
            </div>

            {/* Tarjeta Destacada de MediSwift Flagship */}
            {(() => {
              const t = fleet.find((x) => x.id === 'mediswift-flagship' || x.isNeutral) || fleet[0];
              const isActive = activeTenant.id === t.id;
              const isSelected = selectedTenantId === t.id;

              return (
                <div
                  key={t.id}
                  onClick={() => handleSelectTenant(t)}
                  className={`relative p-6 rounded-2xl border-2 transition-all cursor-pointer bg-white dark:bg-slate-900 shadow-md ${
                    isActive
                      ? 'border-sky-500 ring-4 ring-sky-500/15'
                      : isSelected
                      ? 'border-slate-700 dark:border-sky-700'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-[#0B1F3A] flex items-center justify-center p-2 shadow-md shrink-0">
                        <img
                          src="/mediswift-app-icon-dark.png"
                          alt="MediSwift Icon"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">
                            {t.name}
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-[#0B1F3A] text-white">
                            Marca Maestra
                          </span>
                          {isActive && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> En Vivo en Este Navegador
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {t.tagline}
                        </p>
                        <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/10"
                              style={{ backgroundColor: t.theme.primary }}
                            />
                            Color Primario <code className="font-mono text-[10px]">{t.theme.primary}</code>
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/10"
                              style={{ backgroundColor: t.theme.accent }}
                            />
                            Acento <code className="font-mono text-[10px]">{t.theme.accent}</code>
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-md">
                            <Lock className="w-3 h-3" />
                            BD Aislada: <code className="font-mono text-[10px]">mediswift_patients</code>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          switchTenant(t.id);
                          handleSelectTenant(t);
                          if (onNotify) onNotify(`Vista cambiada a: ${t.name}`, 'success');
                        }}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                          isActive
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-default'
                            : 'bg-sky-600 hover:bg-sky-500 text-white active:scale-95 shadow-sm'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {isActive ? 'Instancia Actual' : 'Conectar a Sede'}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectTenant(t);
                          setCurrentTab('creador');
                        }}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-all cursor-pointer"
                      >
                        <Palette className="w-3.5 h-3.5 inline mr-1" />
                        Editar Tema
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* SECCIÓN 2: HOSPITALES */}
          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-blue-600" />
                  Hospitales ({fleet.filter((x) => x.id !== 'mediswift-flagship' && !x.isNeutral).length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sedes configuradas con base de datos independiente.
                </p>
              </div>
              <button
                onClick={handleCreateNewHospital}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
                Nuevo Hospital
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {fleet
                .filter((t) => t.id !== 'mediswift-flagship' && !t.isNeutral)
                .map((t) => {
                  const isActive = activeTenant.id === t.id;
                  const isSelected = selectedTenantId === t.id;
                  const isMedicaCiudad = t.id === 'medicaciudad';

                  return (
                    <div
                      key={t.id}
                      onClick={() => handleSelectTenant(t)}
                      className={`relative flex flex-col justify-between p-5 rounded-xl border transition-all cursor-pointer ${
                        isActive
                          ? 'border-blue-600 ring-2 ring-blue-500/20 bg-white dark:bg-slate-900 shadow-md'
                          : isSelected
                          ? 'border-slate-400 dark:border-slate-600 bg-white dark:bg-slate-900 shadow-sm'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                      }`}
                    >
                      {/* Etiqueta superior */}
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isMedicaCiudad ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                              <ShieldCheck className="w-3 h-3" /> Sede Histórica
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">
                              Hospital Cliente
                            </span>
                          )}
                          {isActive && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> En Vivo
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <div
                            className="w-3.5 h-3.5 rounded-full border border-black/10 shadow-xs"
                            style={{ backgroundColor: t.theme.primary }}
                            title={`Color primario: ${t.theme.primary}`}
                          />
                          <div
                            className="w-3.5 h-3.5 rounded-full border border-black/10 shadow-xs"
                            style={{ backgroundColor: t.theme.accent }}
                            title={`Acento: ${t.theme.accent}`}
                          />
                        </div>
                      </div>

                      {/* Datos del Hospital */}
                      <div className="space-y-1 mb-4">
                        <h3 className="font-extrabold text-base text-slate-900 dark:text-white leading-tight">
                          {t.name || 'Sede Hospitalaria'}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                          {t.tagline || 'Expediente Clínico Hospitalario Oficial'}
                        </p>
                        <div className="pt-2 text-[11px] text-slate-500 space-y-1">
                          <div className="flex items-center justify-between">
                            <span><strong className="text-slate-700 dark:text-slate-300">Ubicación:</strong> {t.location || 'Sede Principal'}</span>
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded-full">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> En línea
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>
                              <strong className="text-slate-700 dark:text-slate-300">Persistencia:</strong>{' '}
                              <code className="px-1 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono text-[10px] text-blue-700 dark:text-blue-300 font-bold">
                                {isMedicaCiudad ? 'patients' : `hosp_${t.id}_patients`}
                              </code>
                            </span>
                            <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                              {Object.values(t.modules).filter(Boolean).length}/10 Módulos
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Acciones Rápidas */}
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            switchTenant(t.id);
                            handleSelectTenant(t);
                            if (onNotify) onNotify(`Vista cambiada a: ${t.name}`, 'success');
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                            isActive
                              ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-default'
                              : 'bg-blue-600 hover:bg-blue-700 text-white active:scale-95'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          {isActive ? 'Instancia Actual' : 'Conectar y Ver'}
                        </button>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectTenant(t);
                              setCurrentTab('creador');
                            }}
                            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            title="Editar diseño y colores"
                          >
                            <Palette className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleExport(t);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            title="Exportar configuración"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          {!t.isNeutral && !isMedicaCiudad && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (confirm(`¿Eliminar la rama "${t.name}" del ecosistema?`)) {
                                  removeTenant(t.id);
                                  if (onNotify) onNotify(`Rama removida.`, 'warning');
                                }
                              }}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 cursor-pointer"
                              title="Eliminar hospital cliente"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* CONTENIDO 2: DISEÑADOR VISUAL & TEMATIZADOR */}
      {currentTab === 'creador' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Formulario de Configuración (Col 7) */}
          <div className="lg:col-span-7 space-y-5 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                    Identidad y Estilo: {editingTenant.shortName}
                  </h3>
                  {editingTenant.id === 'mediswift-flagship' || editingTenant.isNeutral ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#0B1F3A] text-white">
                      <Crown className="w-3 h-3 text-amber-400" /> Marca Maestra
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">
                      <Building2 className="w-3 h-3" /> Hospital Cliente
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingTenant.id === 'mediswift-flagship' || editingTenant.isNeutral
                    ? 'Ajusta la paleta cromática y logotipo de tu marca principal MediSwift.'
                    : 'Personaliza los colores y membretes de este hospital cliente sin alterar tu marca MediSwift.'}
                </p>
              </div>
              <button
                onClick={handleSaveEdits}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Guardar Cambios
              </button>
            </div>

            {/* Datos Generales */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Nombre Institucional Completo
                </label>
                <input
                  type="text"
                  value={editingTenant.name}
                  onChange={(e) =>
                    setEditingTenant({ ...editingTenant, name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Nombre Corto (Header & App)
                </label>
                <input
                  type="text"
                  value={editingTenant.shortName}
                  onChange={(e) =>
                    setEditingTenant({ ...editingTenant, shortName: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                />
              </div>

              <div className="md:col-span-2">
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Lema / Tagline Institucional
                </label>
                <input
                  type="text"
                  value={editingTenant.tagline}
                  onChange={(e) =>
                    setEditingTenant({ ...editingTenant, tagline: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Ciudad / Estado
                </label>
                <input
                  type="text"
                  value={editingTenant.location}
                  onChange={(e) =>
                    setEditingTenant({ ...editingTenant, location: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Teléfono Oficial
                </label>
                <input
                  type="text"
                  value={editingTenant.phone}
                  onChange={(e) =>
                    setEditingTenant({ ...editingTenant, phone: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                />
              </div>

              <div className="md:col-span-2">
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Dirección Física Completa
                </label>
                <input
                  type="text"
                  value={editingTenant.address}
                  onChange={(e) =>
                    setEditingTenant({ ...editingTenant, address: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Correo Electrónico de Contacto Oficial
                </label>
                <input
                  type="email"
                  value={editingTenant.emailContacto || ''}
                  placeholder=""
                  onChange={(e) =>
                    setEditingTenant({ ...editingTenant, emailContacto: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                />
              </div>
            </div>

            {/* Identidad Regulatoria Oficial Seguridad / SSA / COFEPRIS */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <h4 className="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">
                  Cumplimiento Regulatorio y Sanitario
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Clave CLUES (SSA)
                  </label>
                  <input
                    type="text"
                    value={editingTenant.clues || ''}
                    placeholder=""
                    onChange={(e) =>
                      setEditingTenant({ ...editingTenant, clues: e.target.value.toUpperCase() })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Licencia Sanitaria
                  </label>
                  <input
                    type="text"
                    value={editingTenant.licenciaSanitaria || ''}
                    placeholder=""
                    onChange={(e) =>
                      setEditingTenant({ ...editingTenant, licenciaSanitaria: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    RFC del Establecimiento
                  </label>
                  <input
                    type="text"
                    value={editingTenant.rfc || ''}
                    placeholder=""
                    onChange={(e) =>
                      setEditingTenant({ ...editingTenant, rfc: e.target.value.toUpperCase() })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Médico Responsable Sanitario
                  </label>
                  <input
                    type="text"
                    value={editingTenant.responsableSanitario || ''}
                    placeholder=""
                    onChange={(e) =>
                      setEditingTenant({ ...editingTenant, responsableSanitario: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Cédula Prof. Responsable
                  </label>
                  <input
                    type="text"
                    value={editingTenant.cedulaResponsable || ''}
                    placeholder=""
                    onChange={(e) =>
                      setEditingTenant({ ...editingTenant, cedulaResponsable: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Identificador Institucional (OID)
                  </label>
                  <input
                    type="text"
                    value={editingTenant.oid || ''}
                    placeholder=""
                    onChange={(e) =>
                      setEditingTenant({ ...editingTenant, oid: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Gobernanza de Renta SaaS Multi-Clínica */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-500" />
                <h4 className="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">
                  Suscripción y Renta SaaS de la Clínica
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Plan Contratado
                  </label>
                  <select
                    value={editingTenant.subscription?.plan || 'profesional'}
                    onChange={(e) =>
                      setEditingTenant({
                        ...editingTenant,
                        subscription: {
                          plan: e.target.value as any,
                          estado: editingTenant.subscription?.estado || 'activa',
                          vigenciaHasta: editingTenant.subscription?.vigenciaHasta || '2027-12-31',
                          maxMedicos: editingTenant.subscription?.maxMedicos || 25,
                          maxCamas: editingTenant.subscription?.maxCamas || 50,
                        },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold cursor-pointer"
                  >
                    <option value="trial">Trial / Demostración</option>
                    <option value="profesional">Plan Profesional</option>
                    <option value="hospital">Plan Hospitalario</option>
                    <option value="enterprise">Plan Enterprise</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Estado de Licencia
                  </label>
                  <select
                    value={editingTenant.subscription?.estado || 'activa'}
                    onChange={(e) =>
                      setEditingTenant({
                        ...editingTenant,
                        subscription: {
                          plan: editingTenant.subscription?.plan || 'profesional',
                          estado: e.target.value as any,
                          vigenciaHasta: editingTenant.subscription?.vigenciaHasta || '2027-12-31',
                          maxMedicos: editingTenant.subscription?.maxMedicos || 25,
                          maxCamas: editingTenant.subscription?.maxCamas || 50,
                        },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold cursor-pointer"
                  >
                    <option value="activa">Activa / Al Corriente</option>
                    <option value="periodo_gracia">Período de Gracia</option>
                    <option value="suspendida">Suspendida (Solo Lectura)</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Vigencia Hasta
                  </label>
                  <input
                    type="date"
                    value={editingTenant.subscription?.vigenciaHasta || ''}
                    onChange={(e) =>
                      setEditingTenant({
                        ...editingTenant,
                        subscription: {
                          plan: editingTenant.subscription?.plan || 'profesional',
                          estado: editingTenant.subscription?.estado || 'activa',
                          vigenciaHasta: e.target.value,
                          maxMedicos: editingTenant.subscription?.maxMedicos || 25,
                          maxCamas: editingTenant.subscription?.maxCamas || 50,
                        },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Límite Médicos / Camas
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={editingTenant.subscription?.maxMedicos || 25}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          subscription: {
                            plan: editingTenant.subscription?.plan || 'profesional',
                            estado: editingTenant.subscription?.estado || 'activa',
                            vigenciaHasta: editingTenant.subscription?.vigenciaHasta || '2027-12-31',
                            maxMedicos: Number(e.target.value),
                            maxCamas: editingTenant.subscription?.maxCamas || 50,
                          },
                        })
                      }
                      title="Máximo de médicos autorizados"
                      className="w-1/2 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold text-center"
                    />
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={editingTenant.subscription?.maxCamas || 50}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          subscription: {
                            plan: editingTenant.subscription?.plan || 'profesional',
                            estado: editingTenant.subscription?.estado || 'activa',
                            vigenciaHasta: editingTenant.subscription?.vigenciaHasta || '2027-12-31',
                            maxMedicos: editingTenant.subscription?.maxMedicos || 25,
                            maxCamas: Number(e.target.value),
                          },
                        })
                      }
                      title="Máximo de camas censables"
                      className="w-1/2 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold text-center"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Paleta Cromática y Modo Visual */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">
                  Modo Visual y Paleta de Color del Hospital
                </h4>
                <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                  {([
                    { id: 'light', label: 'Claro', icon: Sun },
                    { id: 'dark', label: 'Oscuro', icon: Moon },
                    { id: 'system', label: 'Sistema', icon: Monitor },
                  ] as const).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setEditingTenant({
                          ...editingTenant,
                          theme: { ...editingTenant.theme, mode: m.id },
                        })
                      }
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                        (editingTenant.theme.mode || 'light') === m.id
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                      }`}
                    >
                      <m.icon className="w-3.5 h-3.5" />
                      <span>{m.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Color Primario (Elementos Primarios)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={editingTenant.theme.primary}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          theme: { ...editingTenant.theme, primary: e.target.value },
                        })
                      }
                      className="w-9 h-9 rounded-lg border border-slate-300 p-0.5 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={editingTenant.theme.primary}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          theme: { ...editingTenant.theme, primary: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-xs"
                    />
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                    <span
                      className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md"
                      style={{
                        backgroundColor: primaryContrastRatio >= 4.5 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        color: primaryContrastRatio >= 4.5 ? (primaryContrastRatio >= 7 ? '#059669' : '#10b981') : '#ef4444',
                      }}
                    >
                      Contraste: {primaryContrastRatio.toFixed(1)}:1 · {primaryContrastRatio >= 7 ? 'WCAG AAA' : primaryContrastRatio >= 4.5 ? 'WCAG AA' : 'Bajo'}
                    </span>
                    <span className="text-[10px] text-slate-500 font-medium">
                      Texto: {primaryTextColor === '#ffffff' ? 'Blanco' : 'Oscuro'} · {primaryIsDark ? 'Tema Oscuro' : 'Tema Claro'}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Color Secundario / Acento (Énfasis)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={editingTenant.theme.accent}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          theme: { ...editingTenant.theme, accent: e.target.value },
                        })
                      }
                      className="w-9 h-9 rounded-lg border border-slate-300 p-0.5 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={editingTenant.theme.accent}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          theme: { ...editingTenant.theme, accent: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-xs"
                    />
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                    <span
                      className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md"
                      style={{
                        backgroundColor: accentContrastRatio >= 4.5 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        color: accentContrastRatio >= 4.5 ? (accentContrastRatio >= 7 ? '#059669' : '#10b981') : '#ef4444',
                      }}
                    >
                      Contraste: {accentContrastRatio.toFixed(1)}:1 · {accentContrastRatio >= 7 ? 'WCAG AAA' : accentContrastRatio >= 4.5 ? 'WCAG AA' : 'Bajo'}
                    </span>
                    <span className="text-[10px] text-slate-500 font-medium">
                      Texto: {accentTextColor === '#ffffff' ? 'Blanco' : 'Oscuro'}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Color de Barra Superior (Header)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={editingTenant.theme.navy || '#071527'}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          theme: { ...editingTenant.theme, navy: e.target.value },
                        })
                      }
                      className="w-9 h-9 rounded-lg border border-slate-300 p-0.5 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={editingTenant.theme.navy || '#071527'}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          theme: { ...editingTenant.theme, navy: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Fondos y Superficies de la App */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-2">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Fondo App (Modo Claro)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={editingTenant.theme.bgLight || '#F8FAFC'}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          theme: { ...editingTenant.theme, bgLight: e.target.value },
                        })
                      }
                      className="w-8 h-8 rounded-lg border border-slate-300 p-0.5 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={editingTenant.theme.bgLight || '#F8FAFC'}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          theme: { ...editingTenant.theme, bgLight: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-[11px]"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Superficie Paneles (Claro)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={editingTenant.theme.surfaceLight || '#FFFFFF'}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          theme: { ...editingTenant.theme, surfaceLight: e.target.value },
                        })
                      }
                      className="w-8 h-8 rounded-lg border border-slate-300 p-0.5 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={editingTenant.theme.surfaceLight || '#FFFFFF'}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          theme: { ...editingTenant.theme, surfaceLight: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-[11px]"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Fondo App (Modo Oscuro)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={editingTenant.theme.bgDark || '#0A101D'}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          theme: { ...editingTenant.theme, bgDark: e.target.value },
                        })
                      }
                      className="w-8 h-8 rounded-lg border border-slate-300 p-0.5 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={editingTenant.theme.bgDark || '#0A101D'}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          theme: { ...editingTenant.theme, bgDark: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-[11px]"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Superficie Paneles (Oscuro)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={editingTenant.theme.surfaceDark || '#0F172A'}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          theme: { ...editingTenant.theme, surfaceDark: e.target.value },
                        })
                      }
                      className="w-8 h-8 rounded-lg border border-slate-300 p-0.5 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={editingTenant.theme.surfaceDark || '#0F172A'}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          theme: { ...editingTenant.theme, surfaceDark: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-[11px]"
                    />
                  </div>
                </div>
              </div>

              {/* Presets Rápidos */}
              <div className="pt-2">
                <span className="text-[11px] text-slate-500 block mb-2 font-medium">
                  Presets Cromáticos del Sistema:
                </span>
                <div className="flex flex-wrap gap-2">
                  {[
                    { name: 'MediSwift Oficial (Navy & Lima)', p: '#0B1F3A', a: '#8AC30E', n: '#071527', bgL: '#F8FAFC', bgD: '#060E18', sfL: '#FFFFFF', sfD: '#0B1F3A' },
                    { name: 'Azul Institucional (Clásico)', p: '#0B1F3A', a: '#0284c7', n: '#071527', bgL: '#F8FAFC', bgD: '#060E18', sfL: '#FFFFFF', sfD: '#0F1E33' },
                    { name: 'Teal Quirúrgico', p: '#0F766E', a: '#14B8A6', n: '#134E4A', bgL: '#F0FDFA', bgD: '#042F2E', sfL: '#FFFFFF', sfD: '#0D3B38' },
                    { name: 'Esmeralda Vital', p: '#064E3B', a: '#10B981', n: '#022C22', bgL: '#ECFDF5', bgD: '#022C22', sfL: '#FFFFFF', sfD: '#064E3B' },
                    { name: 'Zafiro Intenso', p: '#1E3A8A', a: '#3B82F6', n: '#172554', bgL: '#EFF6FF', bgD: '#090D16', sfL: '#FFFFFF', sfD: '#111827' },
                    { name: 'Azul MediSwift Clásico', p: '#0B2F64', a: '#7CB342', n: '#071527', bgL: '#F8FAFC', bgD: '#0A101D', sfL: '#FFFFFF', sfD: '#0F172A' },
                  ].map((preset) => (
                    <button
                      key={preset.name}
                      onClick={() =>
                        setEditingTenant({
                          ...editingTenant,
                          theme: {
                            ...editingTenant.theme,
                            primary: preset.p,
                            accent: preset.a,
                            navy: preset.n,
                            bgLight: preset.bgL,
                            bgDark: preset.bgD,
                            surfaceLight: preset.sfL,
                            surfaceDark: preset.sfD,
                          },
                        })
                      }
                      className="px-2.5 py-1 rounded-md text-[11px] font-bold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: preset.p }}
                      />
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: preset.a }}
                      />
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Logotipo */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="font-bold text-slate-700 dark:text-slate-300 text-xs block">
                  URL o Path del Logotipo Institucional
                </label>
                {editingTenant.logoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTenant({ ...editingTenant, logoUrl: '' });
                      if (onNotify) onNotify('Logotipo restablecido al oficial de MediSwift.', 'warning');
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600 hover:text-sky-700 dark:text-sky-400 transition"
                  >
                    <RotateCcw className="w-3 h-3" /> Restablecer a Oficial
                  </button>
                )}
              </div>

              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                  <LinkIcon className="w-3.5 h-3.5" />
                </div>
                <input
                  type="text"
                  value={editingTenant.logoUrl?.startsWith('data:') ? 'Imagen cargada en memoria (Base64)' : (editingTenant.logoUrl || '')}
                  placeholder=""
                  onChange={(e) => {
                    const cleaned = cleanImageSource(e.target.value);
                    setEditingTenant({ ...editingTenant, logoUrl: cleaned });
                  }}
                  onPaste={async (e) => {
                    const extracted = await extractFromClipboardEvent(e);
                    if (extracted && extracted.value) {
                      e.preventDefault();
                      setEditingTenant({ ...editingTenant, logoUrl: extracted.value });
                      if (onNotify) {
                        onNotify(
                          extracted.type === 'image'
                            ? '¡Imagen pegada directamente desde el portapapeles!'
                            : 'Logotipo actualizado desde el enlace o path pegado.',
                          'success'
                        );
                      }
                    }
                  }}
                  className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-xs"
                  title="Pega aquí la URL, ruta local o presiona Ctrl+V con una imagen copiada"
                />
              </div>

              {/* Botones de acción rápida: Pegar Portapapeles y Subir Archivo */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={async () => {
                    const res = await pasteImageOrUrlFromClipboard();
                    if (res && res.value) {
                      setEditingTenant({ ...editingTenant, logoUrl: res.value });
                      if (onNotify) {
                        onNotify(
                          res.type === 'image'
                            ? '¡Imagen pegada desde el portapapeles con éxito!'
                            : `Enlace/path asignado: ${res.value.slice(0, 45)}...`,
                          'success'
                        );
                      }
                    } else {
                      if (onNotify) onNotify('No se detectó ninguna imagen o enlace en el portapapeles.', 'warning');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-bold transition shadow-2xs cursor-pointer"
                  title="Pega una imagen o URL directamente del portapapeles"
                >
                  <Clipboard className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>Pegar Enlace / Imagen</span>
                </button>

                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300 text-[11px] font-semibold transition cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-slate-500" />
                  <span>Subir archivo...</span>
                  <input
                    type="file"
                    accept="image/svg+xml,image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 2.5 * 1024 * 1024) {
                        if (onNotify) onNotify('El archivo supera 2.5 MB.', 'error');
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = (event) => {
                        const result = event.target?.result as string;
                        if (result) {
                          setEditingTenant({ ...editingTenant, logoUrl: result });
                          if (onNotify) onNotify('Logotipo cargado en memoria.', 'success');
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
              </div>

              <p className="text-[11px] text-slate-500">
                Puedes pegar una URL web (<code className="text-[10px]">https://...</code>), una ruta (<code className="text-[10px]">/logo.png</code>) o presionar <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border text-[10px]">Ctrl+V</kbd> con cualquier imagen copiada.
              </p>
            </div>
          </div>

          {/* Previsualizador en Vivo (Col 5) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm sticky top-20">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 flex-wrap gap-2">
                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('app')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      previewMode === 'app'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Pantalla App</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('print')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      previewMode === 'print'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Membrete Impreso</span>
                  </button>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300">
                  WCAG 2.1 Conforme
                </span>
              </div>

              {previewMode === 'app' ? (
                /* Maqueta Simulada de Interfaz */
                <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs bg-slate-50 dark:bg-slate-950">
                  {/* Header Simulado (Zero-Box Policy Cumplida) */}
                  <div
                    className="p-3 flex items-center justify-between transition-colors relative"
                    style={{ backgroundColor: editingTenant.theme.primary, color: primaryTextColor }}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="h-7 shrink-0 flex items-center bg-transparent">
                        {editingTenant.id === 'mediswift-flagship' || !editingTenant.logoUrl || editingTenant.logoUrl.includes('mediswift') ? (
                          <img
                            src={
                              primaryIsDark
                                ? '/mediswift-logo-white.png'
                                : '/mediswift-logo.png'
                            }
                            alt="Logo"
                            className="h-full w-auto object-contain select-none transition-opacity duration-200"
                          />
                        ) : (
                          <img
                            src={editingTenant.logoUrl}
                            alt="Logo"
                            className={`h-full w-auto object-contain select-none ${
                              primaryIsDark ? 'brightness-105 drop-shadow-[0_2px_8px_rgba(255,255,255,0.12)]' : ''
                            }`}
                          />
                        )}
                      </div>
                      <span
                        className="text-xs font-extrabold truncate max-w-[140px]"
                        style={{ color: primaryTextColor }}
                      >
                        {editingTenant.shortName}
                      </span>
                    </div>
                    <div
                      className="px-2 py-0.5 rounded text-[10px] font-bold transition-colors shadow-2xs"
                      style={{ backgroundColor: editingTenant.theme.accent, color: accentTextColor }}
                    >
                      Activo
                    </div>
                  </div>

                  {/* Cuerpo Simulado */}
                  <div className="p-4 space-y-3 text-xs">
                    <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          Expediente de Urgencias
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">FOLIO #0412</span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        {editingTenant.name} · {editingTenant.location}. Módulos configurados y listos.
                      </p>
                      <div className="pt-2 flex items-center gap-2">
                        <button
                          type="button"
                          className="px-3 py-1.5 rounded-md font-bold text-[11px] transition-colors shadow-2xs cursor-pointer"
                          style={{ backgroundColor: editingTenant.theme.primary, color: primaryTextColor }}
                        >
                          Abrir Nota
                        </button>
                        <button
                          type="button"
                          className="px-3 py-1.5 rounded-md font-bold text-[11px] transition-colors shadow-2xs cursor-pointer"
                          style={{ backgroundColor: editingTenant.theme.accent, color: accentTextColor }}
                        >
                          Acción Principal
                        </button>
                      </div>
                    </div>

                    <div className="p-3 bg-white border border-slate-300 rounded-lg shadow-2xs text-[11px] text-slate-800">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                        Nota Clínica
                      </span>
                      <p className="text-slate-700">
                        Paciente masculino de 42 años en observación de urgencias, hemodinámicamente estable.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                /* Maqueta de Hoja Impresa Oficial Membretada (Expediente & Seguridad) */
                <div className="mt-4 rounded-xl border border-slate-300 bg-white p-4 shadow-sm text-slate-900 space-y-3 font-sans select-none text-[11px]">
                  {/* Membrete Oficial del Hospital */}
                  <div className="flex items-start justify-between gap-3 border-b pb-3 border-slate-200">
                    <div className="flex items-center gap-2.5">
                      <div className="h-10 w-auto max-w-[80px] p-1 rounded bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0">
                        <img
                          src={editingTenant.logoUrl || '/mediswift-logo.png'}
                          alt="Logo Impreso"
                          className="h-full w-auto object-contain"
                        />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-xs text-slate-900 tracking-tight leading-tight">
                          {editingTenant.name.toUpperCase()}
                        </h4>
                        <p className="text-[10px] text-slate-500 italic">
                          {editingTenant.tagline}
                        </p>
                        <p className="text-[9px] text-slate-500 mt-0.5">
                          {editingTenant.address} · Tel. {editingTenant.phone}
                        </p>
                      </div>
                    </div>
                    <div className="text-right text-[9px] text-slate-400 shrink-0 font-mono">
                      <p>CLUES: {editingTenant.clues || 'BCMS00042'}</p>
                      <p>OID: {editingTenant.oid || '2.16.840.1.113883.3.215.1'}</p>
                    </div>
                  </div>

                  {/* Franja de Acento Institucional */}
                  <div
                    className="h-1 w-full rounded-full"
                    style={{ backgroundColor: editingTenant.theme.primary }}
                  />

                  {/* Encabezado del Formato */}
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-700 bg-slate-50 p-2 rounded border border-slate-200">
                    <span>Receta Médica y Plan de Indicaciones</span>
                    <span className="font-mono text-slate-500">Folio: URG-2026-0042</span>
                  </div>

                  {/* Metadatos del Paciente */}
                  <div className="grid grid-cols-2 gap-2 text-[10px] bg-slate-50/50 p-2 rounded border border-slate-100">
                    <p><strong className="text-slate-600">Paciente:</strong> GARCÍA LÓPEZ, JUAN CARLOS</p>
                    <p><strong className="text-slate-600">Edad / Sexo:</strong> 42 AÑOS · MASCULINO</p>
                    <p><strong className="text-slate-600">Fecha / Hora:</strong> 11/10/2026 · 13:30 HRS</p>
                    <p><strong className="text-slate-600">Servicio:</strong> OBSERVACIÓN URGENCIAS</p>
                  </div>

                  {/* Contenido Clínico */}
                  <div className="space-y-1.5 py-1">
                    <p className="font-bold text-[10px] text-slate-700 uppercase">Indicaciones Farmacológicas:</p>
                    <div className="pl-2 border-l-2 border-slate-300 space-y-1 text-[10px] text-slate-800">
                      <p>1. Omeprazol 40 mg Frasco Ámpula IV cada 24 horas.</p>
                      <p>2. Solución Fisiológica 0.9% 1,000 ml para 8 horas IV.</p>
                      <p>3. Ketorolaco 30 mg IV dosis única en caso de dolor moderado a severo.</p>
                    </div>
                  </div>

                  {/* Bloque de Firma y Validación Legal */}
                  <div className="pt-4 border-t border-slate-200 flex items-end justify-between text-[9px] text-slate-500">
                    <div className="space-y-0.5">
                      <p className="font-mono">Firma electrónica avanzada</p>
                      <p className="font-mono text-[8px] text-slate-400 truncate max-w-[180px]">
                        HASH: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
                      </p>
                    </div>
                    <div className="text-center shrink-0">
                      <div className="w-32 border-b border-slate-400 mb-1" />
                      <p className="font-bold text-slate-800">Nombre del Médico</p>
                      <p className="text-[8px]">CÉDULA PROF: 7482910</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CONTENIDO 3: MÓDULOS Y CONGELAMIENTO DE VERSIONES */}
      {currentTab === 'versiones' && (
        <div className="space-y-6 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                Matriz de Módulos & Canales de Versión: {editingTenant.name}
              </h3>
              <p className="text-xs text-slate-500">
                Determina qué servicios tiene contratados esta institución y si recibe actualizaciones del tronco en tiempo real.
              </p>
            </div>
            <button
              onClick={handleSaveEdits}
              className="px-4 py-2 rounded-xl bg-[#0B2F64] hover:bg-[#0369a1] text-white font-bold text-xs shadow-xs"
            >
              Guardar Reglas
            </button>
          </div>

          {/* Canal de Despliegue (Trunk & Branch) */}
          <div className="space-y-3">
            <h4 className="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider flex items-center gap-1.5">
              <GitBranch className="w-4 h-4 text-[#7CB342]" /> Política de Actualizaciones de MediSwift Core
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  id: 'trunk_latest' as VersionReleaseChannel,
                  title: 'Canal Trunk (Latest)',
                  desc: 'Recibe automáticamente todas las mejoras, parches y nuevas funciones que tú implementes en MediSwift.',
                  badge: 'Recomendado',
                },
                {
                  id: 'lts_stable' as VersionReleaseChannel,
                  title: 'Canal LTS (Estable)',
                  desc: 'Solo recibe actualizaciones aprobadas formalmente tras pasar por periodos de prueba.',
                  badge: 'Conservador',
                },
                {
                  id: 'pinned_frozen' as VersionReleaseChannel,
                  title: 'Congelado (Pinned)',
                  desc: 'La clínica se queda fija en una versión congelada. No sufrirá cambios visuales ni funcionales sin tu autorización.',
                  badge: 'Fijo',
                },
              ].map((channel) => (
                <div
                  key={channel.id}
                  onClick={() =>
                    setEditingTenant({
                      ...editingTenant,
                      versionControl: {
                        ...editingTenant.versionControl,
                        channel: channel.id,
                      },
                    })
                  }
                  className={`p-4 rounded-xl border transition-all cursor-pointer ${
                    editingTenant.versionControl.channel === channel.id
                      ? 'border-[#0B2F64] ring-2 ring-[#0B2F64]/10 bg-blue-50/50 dark:bg-blue-950/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-extrabold text-xs text-slate-900 dark:text-white">
                      {channel.title}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                      {channel.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {channel.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Matriz de Módulos (Feature Flags) */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <h4 className="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#7CB342]" /> Módulos Habilitados para este Hospital
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {(
                [
                  { key: 'urgencias', label: 'Urgencias & Triage' },
                  { key: 'hospitalizacion', label: 'Hospitalización' },
                  { key: 'farmacia', label: 'Farmacia & Stock' },
                  { key: 'laboratorio', label: 'Laboratorio' },
                  { key: 'imagenologia', label: 'Rayos X / DICOM' },
                  { key: 'aseguradoras', label: 'Aseguradoras & Folios' },
                  { key: 'censo', label: 'Censo de Camas' },
                  { key: 'reportes', label: 'Informes Médicos' },
                  { key: 'portalPacientes', label: 'Portal Pacientes' },
                  { key: 'quirofano', label: 'Quirófano & Cirugía' },
                ] as const
              ).map((mod) => {
                const isEnabled = Boolean(editingTenant.modules[mod.key]);
                return (
                  <button
                    key={mod.key}
                    type="button"
                    onClick={() =>
                      setEditingTenant({
                        ...editingTenant,
                        modules: {
                          ...editingTenant.modules,
                          [mod.key]: !isEnabled,
                        },
                      })
                    }
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isEnabled
                        ? 'border-[#7CB342] bg-[#7CB342]/10 text-slate-900 dark:text-white font-bold'
                        : 'border-slate-200 dark:border-slate-800 text-slate-400 bg-slate-50 dark:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs">{mod.label}</span>
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          isEnabled ? 'bg-[#7CB342]' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* CONTENIDO 4: AISLAMIENTO DE BASE DE DATOS */}
      {currentTab === 'datos' && (
        <div className="space-y-6 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                Seguridad y Aislamiento de Servidores: {editingTenant.name}
              </h3>
              <p className="text-xs text-slate-500">
                Garantiza que historias clínicas, notas y medicamentos pertenezcan a su propio proyecto de base de datos sin riesgo de contaminación cruzada.
              </p>
            </div>
            <button
              onClick={() => handleTestDatabase(editingTenant)}
              disabled={testingDb}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${testingDb ? 'animate-spin' : ''}`} />
              Test de Conexión
            </button>
          </div>

          {/* Resultado de la prueba */}
          {dbStatus && (
            <div
              className={`p-4 rounded-xl border text-xs flex items-start gap-3 ${
                dbStatus.ok
                  ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-300'
                  : 'border-rose-300 bg-rose-50 dark:bg-rose-950/20 text-rose-900 dark:text-rose-300'
              }`}
            >
              {dbStatus.ok ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <p className="font-bold">{dbStatus.message}</p>
                <p className="text-[11px] opacity-80">
                  Modo: {dbStatus.mode} · Proyecto: {dbStatus.projectId} · Latencia: {dbStatus.latencyMs}ms
                </p>
              </div>
            </div>
          )}

          {/* Panel de Auditoría de Aislamiento */}
          <div className="p-5 rounded-2xl border border-emerald-300 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Auditoría de Aislamiento y Protección de Datos
                </h4>
              </div>
              <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-600 text-white shadow-xs">
                PROTECCIÓN ACTIVA
              </span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Las colecciones de pacientes se mantienen separadas por sede y sin migraciones destructivas.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/40 space-y-1.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-emerald-600" /> Sede Histórica
                  </span>
                  <span className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 rounded-full">
                    Preservada
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Colección Cloud: <code className="font-mono font-bold text-slate-800 dark:text-slate-200">patients</code> y <code className="font-mono text-slate-800 dark:text-slate-200">hc_pacientes_global</code>
                </p>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Expedientes históricos en su colección original.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-900/40 space-y-1.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-amber-500" /> MediSwift Core
                  </span>
                  <span className="text-[10px] font-extrabold text-sky-700 dark:text-sky-400 bg-sky-100 dark:bg-sky-950 px-2 py-0.5 rounded-full">
                    Espacio Aislado
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Colección Cloud: <code className="font-mono font-bold text-slate-800 dark:text-slate-200">mediswift_patients</code>
                </p>
                <p className="text-[11px] text-sky-700 dark:text-sky-400 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Colección dedicada sin mezcla entre sedes.
                </p>
              </div>
            </div>
          </div>

          {/* Opciones de Aislamiento */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
              <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-emerald-600" /> Partición Segura por Namespace (Automática)
              </h4>
              <p className="text-slate-500 leading-relaxed text-[11px]">
                Todas las colecciones clínicas de este hospital se prefijan bajo un identificador exclusivo en Firestore para garantizar separación criptográfica lógica y de permisos.
              </p>
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Prefijo de Colecciones en Firestore
                </label>
                <input
                  type="text"
                  value={editingTenant.database.firestorePrefix || ''}
                  onChange={(e) =>
                    setEditingTenant({
                      ...editingTenant,
                      database: { ...editingTenant.database, firestorePrefix: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-xs"
                />
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
              <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Database className="w-4 h-4 text-blue-600" /> Servidor / Proyecto Firebase Dedicado
              </h4>
              <p className="text-slate-500 leading-relaxed text-[11px]">
                Para clientes de alta seguridad (gobierno o cadenas privadas) que requieren su propio cluster de Google Cloud o Firebase independiente.
              </p>
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  ID del Proyecto Firebase Dedicado (Opcional)
                </label>
                <input
                  type="text"
                  placeholder=""
                  value={editingTenant.database.customConfig?.projectId || ''}
                  onChange={(e) =>
                    setEditingTenant({
                      ...editingTenant,
                      database: {
                        ...editingTenant.database,
                        customConfig: {
                          ...editingTenant.database.customConfig,
                          projectId: e.target.value,
                        },
                      },
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-xs"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
