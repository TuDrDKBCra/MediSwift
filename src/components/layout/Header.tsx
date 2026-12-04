import { useState, useRef, useEffect, useCallback } from 'react';
import type { ConnectionStatus } from '../../hooks/useAuth';
import type { ThemeMode } from '../../hooks/useThemeMode';
import type { AppSection } from '../../constants/navigation';
import type { UserProfile } from '../../types/auth';
import type { SessionIdentity } from '../../types/comms';
import type { StaffMember } from '../../types/staff';
import { BrandLogo } from '../BrandLogo';
import { Plus } from '../../constants/icons';
import { UserAccountMenu } from '../UserAccountMenu';
import { BRAND_NAME, BRAND_SHORT, BRAND_LOCATION } from '../../constants/brandMeta';
import type { AttentionItem, AttentionPriority, AttentionHistoryRecord } from '../../constants/attention';
import { ATTENTION_DOT_CLASS } from '../../constants/attention';
import { MODULOS_SEGUROS, type SegurosSubTab } from '../../constants/catalogs';
import type { Notification } from '../../types';
import type { RolePreviewState } from '../AdminRolePreviewModal';
import { useAppConfig } from '../../hooks/useAppConfig';
import { useTenant } from '../../hooks/useTenant';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { isOriginLockedToSingleTenant } from '../../utils/bootBrandingSync';
import { clinicalInstitutionService } from '../../services/clinicalInstitutionService';
import { OverlayPortal } from '../ui/OverlayPortal';
import { Search } from '../../constants/icons';
import {
  ShieldCheck,
  ChevronDown,
  Check,
  Building2,
  Crown,
  Building,
  User,
  Menu,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Home,
  Activity,
  Pill,
  Users as UsersIcon,
  Calendar,
  ShoppingCart,
  FlaskConical,
  Image as ImageIcon,
  BarChart3,
  MessageSquare,
  Wallet,
  DollarSign,
  FileText,
  Download,
} from 'lucide-react';

interface Props {
  connectionStatus: ConnectionStatus;
  connectionError: string | null;
  patientCount: number;
  themeMode: ThemeMode;
  activeSection: AppSection;
  allowedSections: AppSection[];
  profile: UserProfile;
  identity: SessionIdentity | null;
  staff?: StaffMember[];
  onSelectIdentity?: (
    staffId: string,
    staffNombre: string,
    area?: string,
    cedulaProfesional?: string,
    especialidad?: string,
  ) => void;
  onClearIdentity?: () => void;
  onChangeIdentity?: () => void;
  unreadMessages?: number;
  pharmacyPending?: number;
  isAdminAccount?: boolean;
  canCreatePatient: boolean;
  canGoBack?: boolean;
  canGoForward?: boolean;
  rolePreview?: RolePreviewState | null;
  onExitRolePreview?: () => void;
  onGoBack?: () => void;
  onGoForward?: () => void;
  onSectionChange: (s: AppSection) => void;
  activeSegurosTab?: SegurosSubTab;
  onSegurosTabChange?: (subTab: SegurosSubTab) => void;
  segurosTabs?: readonly SegurosSubTab[];
  onToggleSidebar: () => void;
  onOpenMobileNav?: () => void;
  onNewPatient: () => void;
  onToggleTheme: () => void;
  onSetThemeMode?: (mode: ThemeMode) => void;
  onLogout: () => void;
  onChangePassword: () => void;
  onAccountSettings: () => void;
  onRolePreview?: () => void;
  canOpenAppearance?: boolean;
  canOpenGeneralSettings?: boolean;
  onOpenAppearance?: () => void;
  onOpenAccessibility?: () => void;
  onOpenHospitalBranding?: () => void;
  onOpenGeneralSettings?: () => void;
  onOpenShortcuts?: () => void;
  onOpenStatus?: () => void;
  onOpenUniversalSearch?: () => void;
  showPatientCount?: boolean;
  attentionItems?: AttentionItem[];
  attentionRecentSeen?: AttentionHistoryRecord[];
  attentionHistoryCount?: number;
  attentionFlash?: AttentionItem | null;
  sectionAlerts?: Partial<Record<AppSection, AttentionPriority | null>>;
  onOpenAttentionItem?: (item: AttentionItem | AttentionHistoryRecord) => void;
  onDismissAttentionItem?: (item: AttentionItem) => void;
  onOpenAttentionHistory?: () => void;
  notification?: Notification | null;
}

export function Header({
  connectionStatus,
  connectionError,
  patientCount,
  themeMode,
  activeSection,
  allowedSections,
  profile,
  identity,
  staff = [],
  onSelectIdentity,
  onClearIdentity,
  onChangeIdentity,
  unreadMessages = 0,
  pharmacyPending = 0,
  isAdminAccount = false,
  canCreatePatient,
  canGoBack = false,
  canGoForward = false,
  rolePreview = null,
  onExitRolePreview,
  onGoBack,
  onGoForward,
  onSectionChange,
  activeSegurosTab = 'cobranza',
  onSegurosTabChange,
  segurosTabs = ['cobranza', 'informes', 'tarifario'],
  onToggleSidebar,
  onOpenMobileNav,
  onNewPatient,
  onToggleTheme,
  onSetThemeMode,
  onLogout,
  onChangePassword,
  onAccountSettings,
  onRolePreview,
  canOpenAppearance,
  canOpenGeneralSettings,
  onOpenAppearance,
  onOpenAccessibility,
  onOpenHospitalBranding,
  onOpenGeneralSettings,
  onOpenShortcuts,
  onOpenStatus,
  onOpenUniversalSearch,
  showPatientCount = true,
  attentionItems = [],
  attentionRecentSeen = [],
  attentionHistoryCount = 0,
  attentionFlash = null,
  sectionAlerts = {},
  onOpenAttentionItem,
  onDismissAttentionItem,
  onOpenAttentionHistory,
  notification = null,
}: Props) {
  const { config: appConfig } = useAppConfig();
  const { activeTenant, fleet, switchTenant } = useTenant();
  const { canInstall, install, installed, isIos } = usePwaInstall();
  const originLocked = isOriginLockedToSingleTenant();
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [tenantMenuOpen, setTenantMenuOpen] = useState(false);
  const tenantMenuRef = useRef<HTMLDivElement>(null);
  const [identityMenuOpen, setIdentityMenuOpen] = useState(false);
  const identityMenuRef = useRef<HTMLDivElement>(null);

  type NavDropdownKey = 'diagnostico' | 'seguros' | 'gestion';
  const [openNavMenu, setOpenNavMenu] = useState<NavDropdownKey | null>(null);
  const [navMenuCoords, setNavMenuCoords] = useState<{ top: number; left: number } | null>(null);
  const navTriggerRefs = useRef<Partial<Record<NavDropdownKey, HTMLButtonElement | null>>>({});
  const navDropdownPanelRef = useRef<HTMLDivElement | null>(null);
  const navHoverCloseTimer = useRef<number | null>(null);
  const navOpenedByHoverRef = useRef(false);

  const cancelCloseNavDropdown = useCallback(() => {
    if (navHoverCloseTimer.current) {
      window.clearTimeout(navHoverCloseTimer.current);
      navHoverCloseTimer.current = null;
    }
  }, []);

  const closeNavDropdownNow = useCallback(() => {
    cancelCloseNavDropdown();
    navOpenedByHoverRef.current = false;
    setOpenNavMenu(null);
  }, [cancelCloseNavDropdown]);

  const scheduleCloseNavDropdown = useCallback(
    (delayMs = 170) => {
      cancelCloseNavDropdown();
      navHoverCloseTimer.current = window.setTimeout(() => {
        navOpenedByHoverRef.current = false;
        setOpenNavMenu(null);
      }, delayMs);
    },
    [cancelCloseNavDropdown],
  );

  const openNavDropdown = useCallback(
    (key: NavDropdownKey, byHover = false) => {
      cancelCloseNavDropdown();
      const trigger = navTriggerRefs.current[key];
      if (!trigger) return;
      const r = trigger.getBoundingClientRect();
      const panelWidth = 256;
      const left = Math.max(8, Math.min(r.left, window.innerWidth - panelWidth - 12));
      const top = r.bottom + 6;
      navOpenedByHoverRef.current = byHover;
      setNavMenuCoords({ top, left });
      setOpenNavMenu(key);
    },
    [cancelCloseNavDropdown],
  );

  useEffect(() => () => cancelCloseNavDropdown(), [cancelCloseNavDropdown]);

  // Cerrar selector de sede al hacer clic fuera
  useEffect(() => {
    if (!tenantMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (tenantMenuRef.current && !tenantMenuRef.current.contains(e.target as Node)) {
        setTenantMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [tenantMenuOpen]);

  // Cerrar selector de identidad al hacer clic fuera
  useEffect(() => {
    if (!identityMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (identityMenuRef.current && !identityMenuRef.current.contains(e.target as Node)) {
        setIdentityMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [identityMenuOpen]);

  // Cerrar submenús de navegación superior al hacer clic fuera, presionar Escape o redimensionar
  useEffect(() => {
    if (!openNavMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (navDropdownPanelRef.current?.contains(target)) return;
      const triggerHit = Object.values(navTriggerRefs.current).some((el) => el?.contains(target));
      if (triggerHit) return;
      closeNavDropdownNow();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeNavDropdownNow();
    };
    const handleReposition = () => {
      const trigger = navTriggerRefs.current[openNavMenu];
      if (!trigger) {
        closeNavDropdownNow();
        return;
      }
      const r = trigger.getBoundingClientRect();
      const panelWidth = 256;
      setNavMenuCoords({
        top: r.bottom + 6,
        left: Math.max(8, Math.min(r.left, window.innerWidth - panelWidth - 12)),
      });
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
    };
  }, [openNavMenu, closeNavDropdownNow]);

  const institutionName = (activeTenant.isNeutral
    ? activeTenant.name
    : activeTenant.id !== 'medicaciudad'
      ? activeTenant.name
      : appConfig.hospitalDisplayName || activeTenant.name) || BRAND_NAME;
  const institutionShort = (activeTenant.isNeutral
    ? activeTenant.shortName
    : activeTenant.id !== 'medicaciudad'
      ? activeTenant.shortName
      : appConfig.hospitalDisplayName || activeTenant.shortName) || BRAND_SHORT;
  const institutionLocation = activeTenant.isNeutral
    ? activeTenant.location
    : activeTenant.id !== 'medicaciudad'
      ? activeTenant.location
      : (appConfig as { hospitalLocation?: string }).hospitalLocation || activeTenant.location;

  // Módulos directos (Servicios Médicos + Inicio, replicando la estructura del panel lateral previo)
  const DIRECT_SECTIONS_DEF: { id: AppSection; label: string; icon: typeof Home }[] = [
    { id: 'inicio', label: 'Inicio', icon: Home },
    { id: 'urgencias', label: 'Admisión', icon: Activity },
    { id: 'pacientes', label: 'Pacientes', icon: UsersIcon },
    { id: 'agenda', label: 'Agenda', icon: Calendar },
    { id: 'farmacia', label: 'Farmacia', icon: Pill },
  ];

  // Rama 1: Diagnóstico y Apoyo (Laboratorio / Imagenología)
  const DIAGNOSTIC_SUBMODULES_DEF: { id: AppSection; label: string; icon: typeof Home }[] = [
    { id: 'laboratorio', label: 'Laboratorio Clínico', icon: FlaskConical },
    { id: 'imagenologia', label: 'Imagenología y Rayos X', icon: ImageIcon },
  ];

  // Rama 2: Gestión Hospitalaria (Compras / Reportes / Usuarios / Consola CEO) + Sistema (Comunicación)
  const MANAGEMENT_SUBMODULES_DEF: { id: AppSection; label: string; icon: typeof Home }[] = [
    { id: 'compras', label: 'Compras y Almacén', icon: ShoppingCart },
    { id: 'reportes', label: 'Reportes y Analítica', icon: BarChart3 },
    { id: 'usuarios', label: 'Usuarios y Roles', icon: UsersIcon },
    { id: 'ceo_console', label: 'Consola CEO MediSwift', icon: Crown },
  ];

  const SYSTEM_SUBMODULES_DEF: { id: AppSection; label: string; icon: typeof Home }[] = [
    { id: 'comunicacion', label: 'Comunicación', icon: MessageSquare },
  ];

  const directVisible = DIRECT_SECTIONS_DEF.filter((s) => allowedSections.includes(s.id));
  const diagnosticVisible = DIAGNOSTIC_SUBMODULES_DEF.filter((s) => allowedSections.includes(s.id));
  const showSeguros = allowedSections.includes('aseguradoras');
  const segurosSubItems = MODULOS_SEGUROS.filter((st) => segurosTabs.includes(st.id));
  const managementVisible = MANAGEMENT_SUBMODULES_DEF.filter((s) => allowedSections.includes(s.id));
  const systemVisible = SYSTEM_SUBMODULES_DEF.filter((s) => allowedSections.includes(s.id));
  const hasGestionGroup = managementVisible.length > 0 || systemVisible.length > 0;

  const isDiagnosticActive = diagnosticVisible.some((s) => s.id === activeSection);
  const isSegurosActive = activeSection === 'aseguradoras';
  const isGestionActive =
    managementVisible.some((s) => s.id === activeSection) ||
    systemVisible.some((s) => s.id === activeSection);

  const diagnosticAlert = diagnosticVisible.map((s) => sectionAlerts[s.id]).find(Boolean) ?? null;
  const gestionAlert =
    [...managementVisible, ...systemVisible].map((s) => sectionAlerts[s.id]).find(Boolean) ?? null;

  const goHome = () => {
    closeNavDropdownNow();
    if (allowedSections.includes('inicio')) onSectionChange('inicio');
  };

  return (
    <header
      className="h-app-header min-h-12 sm:min-h-14 bg-mdc-navy text-white flex items-center justify-between gap-1 sm:gap-2 px-1.5 sm:px-3 lg:px-4 shrink-0 border-b border-slate-700/80 pt-[env(safe-area-inset-top,0px)] select-none overflow-visible relative z-[100]"
      role="banner"
    >
      <h1 className="sr-only">{institutionName}</h1>
      <div className="flex items-center gap-1 sm:gap-2 min-w-0 shrink-0">
        {onOpenMobileNav && (
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="md:hidden p-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-100 border border-white/15 min-h-[38px] min-w-[38px] flex items-center justify-center shrink-0 cursor-pointer touch-manipulation"
            aria-label="Abrir menú de módulos"
            title="Menú lateral"
          >
            <Menu className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden />
          </button>
        )}

        {/* Flechas de navegación de historial (< y >) */}
        <div className="hidden sm:flex items-center gap-0.5 rounded-lg border border-white/20 bg-white/5 p-0.5 shrink-0">
          <button
            type="button"
            onClick={onGoBack}
            disabled={!canGoBack}
            className="p-1 rounded hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent text-white transition cursor-pointer disabled:cursor-not-allowed"
            title="Atrás"
            aria-label="Atrás"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onGoForward}
            disabled={!canGoForward}
            className="p-1 rounded hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent text-white transition cursor-pointer disabled:cursor-not-allowed"
            title="Adelante"
            aria-label="Adelante"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Logo Institucional (Zero-Box) */}
        <button
          type="button"
          onClick={goHome}
          className="flex items-center gap-2 rounded-xl px-1 sm:px-1.5 py-0.5 hover:bg-white/5 transition text-left shrink-0 cursor-pointer"
          aria-label={`${institutionName}: ir a Inicio`}
          title={`${institutionName} · Ir a Inicio`}
        >
          <BrandLogo className="h-8 sm:h-9 md:h-10 max-w-[min(38vw,10rem)] lg:max-w-[12rem] shrink-0 object-contain drop-shadow-xs" alt="" onDark />
        </button>

        {/* Conmutador Rápido de Sede / Hospital (bloqueado y sin selector en URLs exclusivas de institución) */}
        {originLocked ? (
          <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/5 border border-white/10 text-left min-h-[38px] min-w-0">
            <div className="flex flex-col justify-center leading-tight min-w-0">
              <span className="text-xs font-bold text-white tracking-tight truncate max-w-[14rem]">
                {institutionShort}
              </span>
              {institutionLocation ? (
                <span className="text-[8.5px] font-medium text-slate-300 tracking-wider truncate">
                  {institutionLocation}
                </span>
              ) : null}
            </div>
          </div>
        ) : (
        <div className="relative flex items-center min-w-0 shrink" ref={tenantMenuRef}>
          <button
            type="button"
            onClick={() => setTenantMenuOpen(!tenantMenuOpen)}
            className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 transition cursor-pointer text-left focus-visible:ring-2 focus-visible:ring-mdc-teal min-h-[38px] min-w-0"
            title="Cambiar de Hospital o Sede (Conmutador Rápido)"
            aria-label="Selector de Hospital"
            aria-expanded={tenantMenuOpen}
          >
            <div className="flex flex-col justify-center leading-tight min-w-0">
              <span className="text-xs font-bold text-white tracking-tight truncate max-w-[12rem]">
                SIRES - {institutionShort}
              </span>
              <span className="text-[8.5px] font-medium text-slate-300 tracking-wider truncate">
                {institutionLocation}
              </span>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-slate-300 transition-transform duration-200 shrink-0 ${tenantMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Menú Desplegable flotante del Administrador del Motor */}
          {tenantMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setTenantMenuOpen(false)}
                aria-hidden="true"
              />
              <div className="absolute top-full left-0 mt-2 w-80 sm:w-88 max-w-[calc(100vw-1rem)] rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl z-[110] text-slate-100 p-2.5 space-y-2 animate-in fade-in zoom-in-95 duration-150"
                style={{ backgroundColor: '#0f172a', opacity: 1 }}>
              <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-sky-400" /> Marcas & Entornos Médicos
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-950 text-sky-300 border border-sky-600/40">
                  Modo Administrador
                </span>
              </div>

              {/* Sección 1: Tu Marca Propia */}
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400 px-2 block">
                  <Crown className="w-3.5 h-3.5 text-amber-400 inline mr-1" /> Mi Marca Propia
                </span>
                {fleet
                  .filter((t) => t.isNeutral || t.id === 'mediswift-flagship')
                  .map((t) => {
                    const isCurrent = activeTenant.id === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          switchTenant(t.id);
                          clinicalInstitutionService.setActiveInstitution(
                            t.id === 'mediswift-flagship' ? 'mediswift' : t.id,
                          );
                          setTenantMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left transition text-xs cursor-pointer ${
                          isCurrent
                            ? 'bg-sky-950 text-white font-bold border border-sky-500/50 shadow-inner'
                            : 'hover:bg-slate-800 text-slate-300 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-3.5 h-3.5 rounded-full shrink-0 border border-sky-400/60 shadow-xs"
                            style={{ backgroundColor: t.theme.primary }}
                          />
                          <div className="truncate">
                            <p className="font-extrabold truncate text-white flex items-center gap-1.5">
                              {t.name}
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-sky-500/20 text-sky-300 font-bold">
                                Puro
                              </span>
                            </p>
                            <p className="text-[10px] text-slate-400 truncate">
                              Plataforma Independiente · Cero cruce de datos
                            </p>
                          </div>
                        </div>
                        {isCurrent && <Check className="w-4 h-4 text-sky-400 shrink-0" />}
                      </button>
                    );
                  })}
              </div>

              {/* Sección 2: Hospitales Clientes a los que das servicio */}
              <div className="pt-1.5 border-t border-slate-800 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400/90 px-2 block">
                  <Building className="w-3.5 h-3.5 text-sky-400 inline mr-1" /> Hospitales Clientes a los que das servicio ({fleet.filter((t) => !t.isNeutral && t.id !== 'mediswift-flagship').length})
                </span>
                <div className="max-h-52 overflow-y-auto space-y-1 pr-1">
                  {fleet
                    .filter((t) => !t.isNeutral && t.id !== 'mediswift-flagship')
                    .map((t) => {
                      const isCurrent = activeTenant.id === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            switchTenant(t.id);
                            clinicalInstitutionService.setActiveInstitution(t.id);
                            setTenantMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left transition text-xs cursor-pointer ${
                            isCurrent
                              ? 'bg-sky-950 text-white font-bold border border-sky-500/50 shadow-inner'
                              : 'hover:bg-slate-800 text-slate-300 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/20"
                              style={{ backgroundColor: t.theme.primary }}
                            />
                            <div className="truncate">
                              <p className="font-bold truncate text-slate-100">
                                {t.name || appConfig.hospitalDisplayName || BRAND_NAME}
                              </p>
                              <p className="text-[10px] text-slate-400 truncate">
                                {(t.location || 'Sede Principal')} · Base de datos segregada
                              </p>
                            </div>
                          </div>
                          {isCurrent && <Check className="w-4 h-4 text-sky-400 shrink-0" />}
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Sección 3: Acciones de Gestión de Marca y Motor */}
              {(allowedSections.includes('ceo_console') || isAdminAccount) && (
                <div className="pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      onSectionChange('ceo_console');
                      setTenantMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 transition cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-sky-400" />
                    Consola Maestra CEO (Configurar Marcas & Colores)
                  </button>
                </div>
              )}
              </div>
            </>
          )}
        </div>
        )}
      </div>

      {/* BLOQUE CENTRAL: MENÚ PRINCIPAL HORIZONTAL CON SUBMÓDULOS */}
      <nav
        className="hidden md:flex items-center justify-center gap-0.5 xl:gap-1 text-[11px] xl:text-xs flex-1 min-w-0 overflow-x-auto mx-1 lg:mx-2 py-0.5 no-scrollbar"
        aria-label="Módulos del sistema"
      >
        {/* 1. Módulos directos (Inicio, Admisión, Pacientes, Agenda, Farmacia) */}
        {directVisible.map((s) => {
          const Icon = s.icon;
          const active = activeSection === s.id;
          const badge = s.id === 'farmacia' && pharmacyPending > 0;
          const badgeCount = pharmacyPending;
          const alert = sectionAlerts[s.id];

          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                closeNavDropdownNow();
                onSectionChange(s.id);
              }}
              className={`relative flex items-center gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-xl transition min-h-[38px] shrink-0 font-bold cursor-pointer ${
                active
                  ? 'bg-sky-600 text-white shadow-sm border border-sky-400/40'
                  : 'text-slate-200 hover:text-white hover:bg-white/10 border border-transparent'
              }`}
              aria-current={active ? 'page' : undefined}
              title={s.label}
            >
              <Icon className="w-4 h-4 shrink-0" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
              <span>{s.label}</span>
              {badge ? (
                <span className="ml-0.5 min-w-[18px] h-[18px] rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center px-1">
                  {badgeCount > 9 ? '9+' : badgeCount}
                </span>
              ) : null}
              {alert ? (
                <span
                  className={`absolute top-1 right-1 w-2 h-2 rounded-full ring-2 ring-mdc-navy ${ATTENTION_DOT_CLASS[alert]}`}
                  aria-hidden
                />
              ) : null}
            </button>
          );
        })}

        {/* 2. Rama Diagnóstico y Apoyo (Laboratorio Clínico / Imagenología y Rayos X) */}
        {diagnosticVisible.length > 0 && (
          <button
            ref={(el) => {
              navTriggerRefs.current.diagnostico = el;
            }}
            type="button"
            onMouseEnter={() => openNavDropdown('diagnostico', true)}
            onMouseLeave={() => scheduleCloseNavDropdown()}
            onFocus={() => openNavDropdown('diagnostico', true)}
            onClick={() => {
              if (openNavMenu === 'diagnostico' && !navOpenedByHoverRef.current) {
                closeNavDropdownNow();
              } else {
                openNavDropdown('diagnostico', false);
              }
            }}
            className={`relative flex items-center gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-xl transition min-h-[38px] shrink-0 font-bold cursor-pointer ${
              isDiagnosticActive
                ? 'bg-sky-600 text-white shadow-sm border border-sky-400/40'
                : openNavMenu === 'diagnostico'
                  ? 'bg-white/15 text-white border border-white/20'
                  : 'text-slate-200 hover:text-white hover:bg-white/10 border border-transparent'
            }`}
            aria-expanded={openNavMenu === 'diagnostico'}
            aria-haspopup="menu"
            title="Diagnóstico y Apoyo (Laboratorio / Imagenología)"
          >
            <FlaskConical className="w-4 h-4 shrink-0" strokeWidth={isDiagnosticActive ? 2.25 : 1.75} aria-hidden />
            <span>Diagnóstico</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform shrink-0 ${
                openNavMenu === 'diagnostico' ? 'rotate-180' : ''
              }`}
            />
            {diagnosticAlert ? (
              <span
                className={`absolute top-1 right-1 w-2 h-2 rounded-full ring-2 ring-mdc-navy ${ATTENTION_DOT_CLASS[diagnosticAlert]}`}
                aria-hidden
              />
            ) : null}
          </button>
        )}

        {/* 3. Rama Seguros y Finanzas (Cobranza / Informes / Tarifario / Plantillas) */}
        {showSeguros && (
          <button
            ref={(el) => {
              navTriggerRefs.current.seguros = el;
            }}
            type="button"
            onMouseEnter={() => {
              if (segurosSubItems.length > 0) openNavDropdown('seguros', true);
            }}
            onMouseLeave={() => scheduleCloseNavDropdown()}
            onFocus={() => {
              if (segurosSubItems.length > 0) openNavDropdown('seguros', true);
            }}
            onClick={() => {
              if (segurosSubItems.length === 0) {
                closeNavDropdownNow();
                onSectionChange('aseguradoras');
                return;
              }
              if (openNavMenu === 'seguros') {
                onSectionChange('aseguradoras');
                closeNavDropdownNow();
              } else {
                openNavDropdown('seguros', false);
              }
            }}
            className={`relative flex items-center gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-xl transition min-h-[38px] shrink-0 font-bold cursor-pointer ${
              isSegurosActive
                ? 'bg-sky-600 text-white shadow-sm border border-sky-400/40'
                : openNavMenu === 'seguros'
                  ? 'bg-white/15 text-white border border-white/20'
                  : 'text-slate-200 hover:text-white hover:bg-white/10 border border-transparent'
            }`}
            aria-current={isSegurosActive ? 'page' : undefined}
            aria-expanded={segurosSubItems.length > 0 ? openNavMenu === 'seguros' : undefined}
            aria-haspopup={segurosSubItems.length > 0 ? 'menu' : undefined}
            title="Seguros y Finanzas (Cobranza, Informes, Tarifario, Plantillas)"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={isSegurosActive ? 2.25 : 1.75} aria-hidden />
            <span className="2xl:hidden">Seguros</span>
            <span className="hidden 2xl:inline">Seguros y Finanzas</span>
            {segurosSubItems.length > 0 && (
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform shrink-0 ${
                  openNavMenu === 'seguros' ? 'rotate-180' : ''
                }`}
              />
            )}
            {sectionAlerts['aseguradoras'] ? (
              <span
                className={`absolute top-1 right-1 w-2 h-2 rounded-full ring-2 ring-mdc-navy ${ATTENTION_DOT_CLASS[sectionAlerts['aseguradoras']!]}`}
                aria-hidden
              />
            ) : null}
          </button>
        )}

        {/* 4. Rama Gestión Hospitalaria y Sistema (Compras / Reportes / Usuarios / CEO / Comunicación) */}
        {hasGestionGroup && (
          <button
            ref={(el) => {
              navTriggerRefs.current.gestion = el;
            }}
            type="button"
            onMouseEnter={() => openNavDropdown('gestion', true)}
            onMouseLeave={() => scheduleCloseNavDropdown()}
            onFocus={() => openNavDropdown('gestion', true)}
            onClick={() => {
              if (openNavMenu === 'gestion' && !navOpenedByHoverRef.current) {
                closeNavDropdownNow();
              } else {
                openNavDropdown('gestion', false);
              }
            }}
            className={`relative flex items-center gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-xl transition min-h-[38px] shrink-0 font-bold cursor-pointer ${
              isGestionActive
                ? 'bg-sky-600 text-white shadow-sm border border-sky-400/40'
                : openNavMenu === 'gestion'
                  ? 'bg-white/15 text-white border border-white/20'
                  : 'text-slate-200 hover:text-white hover:bg-white/10 border border-transparent'
            }`}
            aria-expanded={openNavMenu === 'gestion'}
            aria-haspopup="menu"
            title="Gestión Hospitalaria y Sistema (Compras, Reportes, Usuarios, CEO, Comunicación)"
          >
            <Building2 className="w-4 h-4 shrink-0" strokeWidth={isGestionActive ? 2.25 : 1.75} aria-hidden />
            <span>Gestión</span>
            {unreadMessages > 0 && systemVisible.some((s) => s.id === 'comunicacion') ? (
              <span className="min-w-[18px] h-[18px] rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center px-1">
                {unreadMessages > 9 ? '9+' : unreadMessages}
              </span>
            ) : null}
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform shrink-0 ${
                openNavMenu === 'gestion' ? 'rotate-180' : ''
              }`}
            />
            {gestionAlert ? (
              <span
                className={`absolute top-1 right-1 w-2 h-2 rounded-full ring-2 ring-mdc-navy ${ATTENTION_DOT_CLASS[gestionAlert]}`}
                aria-hidden
              />
            ) : null}
          </button>
        )}
      </nav>

      {/* Portal flotante de submódulos (inmune a clipping por overflow en la barra superior) */}
      <OverlayPortal open={Boolean(openNavMenu && navMenuCoords)}>
        {openNavMenu && navMenuCoords && (
          <div
            ref={navDropdownPanelRef}
            role="menu"
            onMouseEnter={cancelCloseNavDropdown}
            onMouseLeave={() => scheduleCloseNavDropdown()}
            style={{
              position: 'fixed',
              top: navMenuCoords.top,
              left: navMenuCoords.left,
              backgroundColor: '#0f172a',
            }}
            className="w-64 max-w-[calc(100vw-16px)] rounded-2xl bg-slate-900 border border-slate-700/90 shadow-2xl p-2 z-[140] text-xs space-y-1 animate-in fade-in zoom-in-95 duration-100"
          >
            {openNavMenu === 'diagnostico' && (
              <>
                <div className="px-2.5 pt-1 pb-1 text-[10px] font-black uppercase tracking-wider text-slate-400 select-none">
                  Diagnóstico y Apoyo
                </div>
                {diagnosticVisible.map((sec) => {
                  const Icon = sec.icon;
                  const active = activeSection === sec.id;
                  const alert = sectionAlerts[sec.id];
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSectionChange(sec.id);
                        closeNavDropdownNow();
                      }}
                      className={`relative w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left font-bold transition cursor-pointer ${
                        active
                          ? 'bg-sky-950 text-white border border-sky-500/60 shadow-inner'
                          : 'text-slate-200 hover:bg-slate-800 hover:text-white border border-transparent'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-cyan-300 shrink-0" />
                      <span className="truncate flex-1">{sec.label}</span>
                      {alert ? (
                        <span className={`w-2 h-2 rounded-full ${ATTENTION_DOT_CLASS[alert]}`} aria-hidden />
                      ) : null}
                    </button>
                  );
                })}
              </>
            )}

            {openNavMenu === 'seguros' && (
              <>
                <div className="px-2.5 pt-1 pb-1 text-[10px] font-black uppercase tracking-wider text-slate-400 select-none">
                  Seguros y Convenios
                </div>
                {segurosSubItems.map((st) => {
                  const SubIcon =
                    st.id === 'cobranza'
                      ? Wallet
                      : st.id === 'tarifario'
                        ? DollarSign
                        : st.id === 'plantillas'
                          ? FileText
                          : ShieldCheck;
                  const subActive = activeSection === 'aseguradoras' && activeSegurosTab === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSectionChange('aseguradoras');
                        onSegurosTabChange?.(st.id);
                        closeNavDropdownNow();
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left font-bold transition cursor-pointer ${
                        subActive
                          ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50 shadow-inner'
                          : 'text-slate-200 hover:bg-slate-800 hover:text-white border border-transparent'
                      }`}
                    >
                      <SubIcon className="w-4 h-4 text-cyan-300 shrink-0" />
                      <span className="truncate flex-1">{st.label}</span>
                      {subActive && <Check className="w-3.5 h-3.5 text-cyan-300 shrink-0" />}
                    </button>
                  );
                })}
              </>
            )}

            {openNavMenu === 'gestion' && (
              <>
                {managementVisible.length > 0 && (
                  <div className="space-y-0.5">
                    <div className="px-2.5 pt-1 pb-1 text-[10px] font-black uppercase tracking-wider text-slate-400 select-none">
                      Gestión Hospitalaria
                    </div>
                    {managementVisible.map((sec) => {
                      const Icon = sec.icon;
                      const active = activeSection === sec.id;
                      const alert = sectionAlerts[sec.id];
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onSectionChange(sec.id);
                            closeNavDropdownNow();
                          }}
                          className={`relative w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left font-bold transition cursor-pointer ${
                            active
                              ? 'bg-sky-950 text-white border border-sky-500/60 shadow-inner'
                              : 'text-slate-200 hover:bg-slate-800 hover:text-white border border-transparent'
                          }`}
                        >
                          <Icon className="w-4 h-4 text-cyan-300 shrink-0" />
                          <span className="truncate flex-1">{sec.label}</span>
                          {alert ? (
                            <span className={`w-2 h-2 rounded-full ${ATTENTION_DOT_CLASS[alert]}`} aria-hidden />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )}

                {managementVisible.length > 0 && systemVisible.length > 0 && (
                  <div className="my-1 border-t border-slate-800" />
                )}

                {systemVisible.length > 0 && (
                  <div className="space-y-0.5">
                    <div className="px-2.5 pt-1 pb-1 text-[10px] font-black uppercase tracking-wider text-slate-400 select-none">
                      Sistema
                    </div>
                    {systemVisible.map((sec) => {
                      const Icon = sec.icon;
                      const active = activeSection === sec.id;
                      const alert = sectionAlerts[sec.id];
                      const hasUnread = sec.id === 'comunicacion' && unreadMessages > 0;
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onSectionChange(sec.id);
                            closeNavDropdownNow();
                          }}
                          className={`relative w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left font-bold transition cursor-pointer ${
                            active
                              ? 'bg-sky-950 text-white border border-sky-500/60 shadow-inner'
                              : 'text-slate-200 hover:bg-slate-800 hover:text-white border border-transparent'
                          }`}
                        >
                          <Icon className="w-4 h-4 text-cyan-300 shrink-0" />
                          <span className="truncate flex-1">{sec.label}</span>
                          {hasUnread && (
                            <span className="min-w-[18px] h-[18px] rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center px-1">
                              {unreadMessages > 9 ? '9+' : unreadMessages}
                            </span>
                          )}
                          {alert ? (
                            <span className={`w-2 h-2 rounded-full ${ATTENTION_DOT_CLASS[alert]}`} aria-hidden />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </OverlayPortal>

      {/* BLOQUE DERECHO: STATUS + ACCESIBILIDAD + PERFIL + BUSCADOR + INGRESO */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <div
          className="hidden lg:flex items-center gap-1.5 text-[11px] text-slate-200 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 shadow-xs shrink-0 select-none"
          title={connectionError ?? (connectionStatus === 'connected' ? `Conexión hospitalaria activa · ${patientCount} pacientes` : 'Modo fuera de línea')}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
          <span className="whitespace-nowrap font-medium text-[11px]">
            {connectionStatus === 'connected' ? 'En línea' : 'Local'}
            {showPatientCount ? ` · ${patientCount} pac.` : ''}
          </span>
        </div>

        {onOpenAccessibility && (
          <button
            type="button"
            onClick={onOpenAccessibility}
            className="hidden sm:flex items-center gap-1.5 px-2.5 2xl:px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-slate-100 transition min-h-[38px] shrink-0 cursor-pointer"
            title="Opciones de Accesibilidad y Apariencia"
            aria-label="Accesibilidad"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span className="hidden 2xl:inline">Accesibilidad</span>
          </button>
        )}

        {/* Botón Descargar Web App (PC / Celular) para cualquier subpágina institucional */}
        {!installed && (
          <div className="relative flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                if (canInstall) {
                  void install();
                } else {
                  setInstallHelpOpen((v) => !v);
                }
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-100 hover:text-white transition min-h-[38px] text-xs font-bold shrink-0 cursor-pointer shadow-xs"
              title={`Descargar ${institutionShort} como Web App en PC o celular`}
              aria-label={`Descargar ${institutionShort} como Web App`}
            >
              <Download className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden />
              <span className="hidden xl:inline">Instalar App</span>
            </button>
            {installHelpOpen && !canInstall && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setInstallHelpOpen(false)}
                  aria-hidden="true"
                />
                <div
                  role="dialog"
                  aria-label="Cómo instalar esta Web App"
                  className="absolute right-0 top-full mt-2 z-[120] w-72 rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl p-3.5 text-xs text-slate-100 space-y-2"
                >
                  <p className="font-bold text-white flex items-center gap-1.5">
                    <Download className="w-4 h-4 text-sky-400 shrink-0" />
                    Instalar {institutionShort}
                  </p>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {isIos
                      ? 'En Safari toque el botón Compartir y seleccione "Agregar a pantalla de inicio". Se guardará con el icono exclusivo de esta institución.'
                      : 'En Chrome o Edge haga clic en el icono de instalar en la barra de direcciones (arriba a la derecha) o en Menú > Guardar y compartir > Instalar página como aplicación.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setInstallHelpOpen(false)}
                    className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer"
                  >
                    Entendido
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {onOpenUniversalSearch && (
          <button
            type="button"
            onClick={onOpenUniversalSearch}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 hover:text-white transition flex items-center justify-center shrink-0 cursor-pointer shadow-xs"
            title="Buscar pacientes o módulos (Ctrl+K)"
            aria-label="Buscar pacientes o módulos"
          >
            <Search className="w-4 h-4 text-cyan-300" />
          </button>
        )}

        {canCreatePatient && (
          <button
            type="button"
            onClick={onNewPatient}
            className="his-btn-ingreso text-xs px-2.5 sm:px-3 py-1.5 rounded-xl min-h-[38px] flex items-center gap-1 font-bold shadow-xs transition shrink-0"
            aria-label="Registrar nuevo ingreso de paciente"
            title="Ingreso de paciente"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden />
            <span className="hidden sm:inline">Ingreso</span>
          </button>
        )}

        {/* Menú de Identidad de Turno en Cabecera si hay identity activa */}
        {identity && (
          <div className="relative flex items-center shrink-0" ref={identityMenuRef}>
            <button
              type="button"
              onClick={() => setIdentityMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition min-h-[38px] cursor-pointer shadow-xs bg-emerald-950/70 border-emerald-500/70 text-emerald-200 hover:bg-emerald-900/70"
              aria-expanded={identityMenuOpen}
              aria-haspopup="menu"
              title={`Turno activo: ${identity.staffNombre}`}
            >
              <User className="w-4 h-4 text-emerald-400" />
              <span className="hidden lg:inline text-xs font-bold text-white max-w-[120px] truncate">
                {identity.staffNombre}
              </span>
            </button>
            {identityMenuOpen && (
              <div
                className="absolute right-0 top-full mt-2 z-50 w-72 rounded-2xl border border-slate-700 bg-slate-900/95 backdrop-blur-md shadow-2xl p-3 text-xs text-slate-100 space-y-2"
                role="menu"
              >
                <div className="p-2 rounded-xl bg-slate-800">
                  <p className="font-bold text-white">{identity.staffNombre}</p>
                  <p className="text-[10px] text-cyan-300">{identity.especialidad || 'Personal de Turno'}</p>
                </div>
                {onClearIdentity && (
                  <button
                    type="button"
                    onClick={() => {
                      setIdentityMenuOpen(false);
                      onClearIdentity();
                    }}
                    className="w-full py-1.5 px-2 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
                  >
                    Restablecer a cuenta titular
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Menú de Usuario / Sesión Demo */}
        <UserAccountMenu
          profile={profile}
          identity={identity}
          staff={staff}
          onSelectIdentity={onSelectIdentity}
          onClearIdentity={onClearIdentity}
          onChangeIdentity={onChangeIdentity}
          themeMode={themeMode}
          onToggleTheme={onToggleTheme}
          onSetThemeMode={onSetThemeMode}
          onAccountSettings={onAccountSettings}
          onChangePassword={onChangePassword}
          onLogout={onLogout}
          onRolePreview={isAdminAccount ? onRolePreview : undefined}
          canOpenAppearance={canOpenAppearance}
          canOpenGeneralSettings={canOpenGeneralSettings}
          onOpenAppearance={onOpenAppearance}
          onOpenAccessibility={onOpenAccessibility}
          onOpenHospitalBranding={onOpenHospitalBranding}
          onOpenGeneralSettings={onOpenGeneralSettings}
          onOpenShortcuts={onOpenShortcuts}
          onOpenStatus={onOpenStatus}
          allowedSections={allowedSections}
          onOpenModule={onSectionChange}
          unreadMessages={unreadMessages}
          sectionAlerts={sectionAlerts}
        />
      </div>
    </header>
  );
}
