import { useState, useRef, useEffect } from 'react';
import type { ConnectionStatus } from '../../hooks/useAuth';
import type { ThemeMode } from '../../hooks/useThemeMode';
import type { AppSection } from '../../constants/navigation';
import type { UserProfile } from '../../types/auth';
import type { SessionIdentity } from '../../types/comms';
import type { StaffMember } from '../../types/staff';
import { BrandLogo } from '../BrandLogo';
import { Plus, Eye } from '../../constants/icons';
import { UserAccountMenu } from '../UserAccountMenu';
import { BRAND_NAME, BRAND_SHORT, BRAND_LOCATION } from '../../constants/brandMeta';
import { HomeClock } from './HomeClock';
import { HeaderAttention } from './HeaderAttention';
import type { AttentionItem, AttentionPriority, AttentionHistoryRecord } from '../../constants/attention';
import type { Notification } from '../../types';
import type { RolePreviewState } from '../AdminRolePreviewModal';
import { ROLE_LABELS } from '../../constants/permissions';
import { useAppConfig } from '../../hooks/useAppConfig';
import { useTenant } from '../../hooks/useTenant';
import { clinicalInstitutionService } from '../../services/clinicalInstitutionService';
import { Search } from '../../constants/icons';
import { ShieldCheck, ChevronDown, Check, Building2, Crown, Building, Cloud, HardDrive, Smartphone, Tablet, Monitor, User, Stethoscope, RotateCcw, Menu } from 'lucide-react';
import { ThemeToggle } from '../ThemeToggle';
import { useDeviceProfile } from '../../hooks/useDeviceProfile';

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
  pharmacyPending: _pharmacyPending = 0,
  isAdminAccount = false,
  canCreatePatient,
  canGoBack: _canGoBack = false,
  canGoForward: _canGoForward = false,
  rolePreview = null,
  onExitRolePreview,
  onGoBack: _onGoBack,
  onGoForward: _onGoForward,
  onSectionChange,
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
  const device = useDeviceProfile();
  const [tenantMenuOpen, setTenantMenuOpen] = useState(false);
  const tenantMenuRef = useRef<HTMLDivElement>(null);
  const [identityMenuOpen, setIdentityMenuOpen] = useState(false);
  const identityMenuRef = useRef<HTMLDivElement>(null);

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

  const statusLabel =
    connectionStatus === 'connected'
      ? 'En línea'
      : connectionStatus === 'connecting'
        ? 'Conectando'
        : 'Sin conexión';

  const showSidebarToggle =
    activeSection === 'urgencias' && allowedSections.includes('urgencias');

  const goHome = () => {
    if (allowedSections.includes('inicio')) onSectionChange('inicio');
  };

  return (
    <header
      className="h-app-header min-h-12 sm:min-h-14 bg-mdc-navy text-white flex items-center justify-between gap-1 sm:gap-2 px-1.5 sm:px-3 lg:px-4 shrink-0 border-b border-slate-700/80 pt-[env(safe-area-inset-top,0px)] select-none overflow-visible relative z-[100]"
      role="banner"
    >
      <h1 className="sr-only">{institutionName}</h1>
      <div className="flex items-center gap-1 sm:gap-2.5 min-w-0 shrink">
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
        {/* Identificador institucional con Conmutador Rápido de Hospital (Linear/Vercel style) */}
        <div className="relative flex items-center min-w-0 shrink" ref={tenantMenuRef}>
          <button
            type="button"
            onClick={goHome}
            className="hidden items-center gap-2 rounded-l-xl px-2 py-0.5 sm:py-1 focus-visible:ring-2 focus-visible:ring-mdc-teal min-h-[44px] hover:bg-white/5 transition text-left shrink-0 cursor-pointer"
            aria-label={`${institutionName}: ir a Inicio`}
            title={`${institutionName} · Ir a Inicio`}
          >
            <BrandLogo className="h-10 sm:h-11 md:h-12 lg:h-13 max-w-[min(45vw,13rem)] lg:max-w-[16rem] shrink-0 object-contain drop-shadow-xs" alt="" onDark />
          </button>

          {/* Botón selector institucional limpio (accesible también en móvil y tablet) */}
          <button
            type="button"
            onClick={() => setTenantMenuOpen(!tenantMenuOpen)}
            className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 transition cursor-pointer text-left focus-visible:ring-2 focus-visible:ring-mdc-teal min-h-[40px] sm:min-h-[44px] min-w-0"
            title="Cambiar de Hospital o Sede (Conmutador Rápido)"
            aria-label="Selector de Hospital"
            aria-expanded={tenantMenuOpen}
          >
            <Building2 className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400 shrink-0" />
            <div className="flex flex-col justify-center leading-tight min-w-0">
              <span className="text-[11px] sm:text-xs lg:text-sm font-bold text-white tracking-tight truncate max-w-[5.25rem] sm:max-w-[9rem] md:max-w-[13rem] xl:max-w-[16rem]">
                {institutionShort}
              </span>
              <span className="text-[8.5px] sm:text-[9px] font-medium text-slate-300 tracking-wider truncate max-w-[5.25rem] sm:max-w-none">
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
      </div>

      {/* Buscador global central (⌘K / Ctrl+K) */}
      {onOpenUniversalSearch ? (
        <>
          {/* Versión móvil: icono compacto que no compite por espacio */}
          <button
            type="button"
            onClick={onOpenUniversalSearch}
            className="sm:hidden w-9 h-9 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 hover:text-white border border-white/15 transition flex items-center justify-center shrink-0 shadow-xs touch-manipulation cursor-pointer"
            title="Buscar (Ctrl+K)"
            aria-label="Buscar pacientes o módulos"
          >
            <Search className="w-4 h-4 text-cyan-300" />
          </button>

          {/* Versión escritorio: barra completa de búsqueda */}
          <div className="hidden sm:flex flex-1 max-w-xl mx-2 items-center min-w-0">
            <button
              type="button"
              onClick={onOpenUniversalSearch}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 hover:text-white border border-white/15 transition text-xs font-semibold shadow-xs min-h-[44px] touch-manipulation cursor-pointer"
              title="Búsqueda global: pacientes, módulos y acciones (⌘K / Ctrl+K)"
              aria-label="Búsqueda global: pacientes, módulos y acciones (⌘K / Ctrl+K)"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Search className="w-4 h-4 text-cyan-300 shrink-0" />
                <span className="truncate text-slate-200 font-medium">Buscar nombre o folio…</span>
              </div>
              <kbd className="inline-flex items-center font-mono text-[10px] bg-black/40 border border-white/20 px-2 py-0.5 rounded text-cyan-200 font-bold shrink-0">
                ⌘K / Ctrl+K
              </kbd>
            </button>
          </div>
        </>
      ) : (
        <div className="flex-1" />
      )}

      {/* Controles del extremo derecho */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">

        <div className="hidden sm:block shrink-0">
          <HomeClock variant="header" />
        </div>

        {/* Chip compacto de simulación de rol o demo */}
        {rolePreview && isAdminAccount ? (
          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-400 text-slate-950 border border-amber-300 shrink-0 shadow-xs"
            title={`Simulando rol: ${ROLE_LABELS[rolePreview.role]}`}
          >
            <Eye className="w-3 h-3 shrink-0" />
            <span className="truncate max-w-[100px] sm:max-w-[130px]">{rolePreview.displayName}</span>
            {onExitRolePreview && (
              <button
                type="button"
                onClick={onExitRolePreview}
                className="hover:bg-black/10 rounded-full px-1 font-black text-xs leading-none"
                title="Salir de la vista previa"
                aria-label="Salir de la vista previa"
              >
                ×
              </button>
            )}
          </div>
        ) : profile.isDemoAccount ? (
          <span
            className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/25 text-teal-200 border border-teal-400/30 shrink-0"
            title="Modo Demostración activo"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
            Demo
          </span>
        ) : null}

        {/* Indicador de dispositivo oculto según solicitud */}
        <div
          className="hidden"
          title={`Interfaz adaptada automáticamente a: ${device.label} (${device.viewportWidth}×${device.viewportHeight}px)`}
        >
          {device.isMobile ? (
            <Smartphone className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          ) : device.isTablet ? (
            <Tablet className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          ) : (
            <Monitor className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          )}
          <span className="font-semibold hidden xl:inline">{device.label}</span>
        </div>

        <div
          className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-200 px-2 py-1 rounded-lg bg-white/5 border border-white/10 shadow-xs"
          title={connectionError ?? (connectionStatus === 'connected' ? `Conexión hospitalaria activa · ${patientCount} pacientes registrados` : 'Modo fuera de línea: datos resguardados localmente')}
          role="status"
          aria-live="polite"
        >
          {connectionStatus === 'connected' ? (
            <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <HardDrive className="w-3.5 h-3.5 text-amber-400 shrink-0 animate-pulse" />
          )}
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              connectionStatus === 'connected'
                ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]'
                : connectionStatus === 'connecting'
                  ? 'bg-amber-400'
                  : 'bg-red-400'
            }`}
            aria-hidden
          />
          <span className="whitespace-nowrap hidden lg:inline font-medium text-[10.5px]">
            {connectionStatus === 'connected' ? 'En línea' : 'Local'}
            {showPatientCount ? ` · ${patientCount} pacientes` : ''}
          </span>
        </div>

        {notification && (
          <div
            className={`hidden sm:block max-w-[10rem] lg:max-w-[14rem] truncate px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
              notification.type === 'success'
                ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                : notification.type === 'warning'
                  ? 'bg-amber-400 text-slate-950 border-amber-200'
                  : 'bg-red-600 text-white border-red-400'
            }`}
            role="status"
            aria-live="polite"
            title={notification.text}
          >
            {notification.text}
          </div>
        )}

        {onOpenAttentionItem && onDismissAttentionItem && (
          <HeaderAttention
            items={attentionItems}
            recentSeen={attentionRecentSeen}
            historyTotalCount={attentionHistoryCount}
            flash={attentionFlash}
            onOpenItem={onOpenAttentionItem}
            onDismissItem={onDismissAttentionItem}
            onOpenHistory={onOpenAttentionHistory}
          />
        )}

        {canCreatePatient && (
          <button
            type="button"
            onClick={onNewPatient}
            className="his-btn-ingreso text-xs px-2.5 sm:px-3 py-1.5 rounded-xl min-h-[44px] flex items-center gap-1 font-bold shadow-xs transition"
            aria-label="Registrar nuevo ingreso de paciente"
            title="Ingreso de paciente"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} aria-hidden />
            <span className="hidden sm:inline">Ingreso</span>
          </button>
        )}

        {/* Acceso a Dirección y Supervisión */}
        {(allowedSections.includes('ceo_console') || isAdminAccount) && (
          <button
            type="button"
            onClick={() => onSectionChange('ceo_console')}
            className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition min-h-[40px] shrink-0 cursor-pointer ${
              activeSection === 'ceo_console'
                ? 'bg-[#7CB342] text-slate-950 border-[#7CB342] shadow-sm'
                : 'bg-white/10 hover:bg-white/15 text-white border-white/15'
            }`}
            title="Dirección Médica y Supervisión Hospitalaria"
            aria-label="Abrir Dirección Médica"
          >
            <ShieldCheck
              className={`w-4 h-4 ${
                activeSection === 'ceo_console' ? 'text-slate-950' : 'text-[#7CB342]'
              }`}
            />
            <span className="font-extrabold tracking-tight">Dirección</span>
          </button>
        )}

        {/* Botón de tema en cabecera oculto (disponible en menú de usuario) */}
        <div className="hidden">
          <ThemeToggle
            mode={themeMode}
            onChange={(m: ThemeMode) => (onSetThemeMode ? onSetThemeMode(m) : onToggleTheme())}
            compact
          />
        </div>

        {/* Conmutador interactivo de Identidad de Turno en Cabecera */}
        <div className="relative flex items-center shrink-0" ref={identityMenuRef}>
          <button
            type="button"
            onClick={() => setIdentityMenuOpen((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition min-h-[44px] cursor-pointer shadow-xs ${
              identity
                ? 'bg-emerald-950/70 border-emerald-500/70 text-emerald-200 hover:bg-emerald-900/70'
                : 'bg-white/10 hover:bg-white/15 text-slate-200 border-white/15'
            }`}
            aria-expanded={identityMenuOpen}
            aria-haspopup="menu"
            title={identity ? `Turno activo: ${identity.staffNombre}` : `Turno: Cuenta titular (${profile.nombre})`}
          >
            <div className="relative shrink-0">
              <User className={`w-4 h-4 ${identity ? 'text-emerald-400' : 'text-cyan-300'}`} />
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-slate-900 ${
                  identity ? 'bg-emerald-400 animate-pulse' : 'bg-sky-400'
                }`}
              />
            </div>
            <div className="hidden sm:flex flex-col text-left leading-tight max-w-[110px] md:max-w-[150px]">
              <span className="text-[9px] uppercase tracking-wider text-slate-400 font-extrabold truncate">
                {identity ? 'En turno' : 'Turno'}
              </span>
              <span className="truncate text-xs font-bold text-white">
                {identity?.staffNombre || profile.nombre}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-0.5" />
          </button>

          {/* Menú flotante de Identidad de Turno */}
          {identityMenuOpen && (
            <div
              className="absolute right-0 top-full mt-2 z-50 w-72 sm:w-80 max-w-[calc(100vw-1rem)] rounded-2xl border border-slate-700 bg-slate-900/95 backdrop-blur-md shadow-2xl p-3 text-xs text-slate-100 animate-in fade-in zoom-in-95 duration-100 space-y-3"
              role="menu"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Identidad en Estación
                </span>
                {identity ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                    Subcuenta Activa
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-sky-500/20 text-sky-300">
                    Cuenta Titular
                  </span>
                )}
              </div>

              {/* Ficha del operador actual */}
              <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/80 space-y-1">
                <p className="text-sm font-bold text-white">
                  {identity?.staffNombre || profile.nombre}
                </p>
                <p className="text-[11px] text-cyan-300 font-medium">
                  {identity?.especialidad || (identity ? 'Personal de Turno' : ROLE_LABELS[profile.role])}
                  {identity?.cedulaProfesional ? ` · Céd: ${identity.cedulaProfesional}` : ''}
                </p>
                {identity?.area && (
                  <p className="text-[10px] text-slate-400">Área: {identity.area}</p>
                )}
              </div>

              {/* Lista rápida de médicos/personal para cambiar con 1 clic */}
              {staff && staff.filter((s) => s.activo).length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Cambiar a médico de guardia
                  </span>
                  <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                    {staff
                      .filter((s) => s.activo)
                      .slice(0, 6)
                      .map((member) => {
                        const isCurrent = identity?.staffId === member.id;
                        return (
                          <button
                            key={member.id}
                            type="button"
                            onClick={() => {
                              if (onSelectIdentity) {
                                const area = member.area || (member.areasAsignadas && member.areasAsignadas[0]) || undefined;
                                onSelectIdentity(member.id, member.nombre, area, member.cedulaProfesional, member.especialidad);
                              }
                              setIdentityMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between p-2 rounded-xl text-left transition cursor-pointer ${
                              isCurrent
                                ? 'bg-mdc-blue/30 text-sky-200 border border-mdc-blue/50'
                                : 'bg-slate-800/50 hover:bg-slate-700/60 text-slate-200'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-xs truncate">{member.nombre}</p>
                              <p className="text-[10px] text-slate-400 truncate">
                                {[member.especialidad, member.cedulaProfesional ? `Céd: ${member.cedulaProfesional}` : '']
                                  .filter(Boolean)
                                  .join(' · ') || member.rol}
                              </p>
                            </div>
                            {isCurrent && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 ml-1.5" />}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Acciones */}
              <div className="pt-2 border-t border-slate-800 flex flex-col gap-1.5">
                {onChangeIdentity && (
                  <button
                    type="button"
                    onClick={() => {
                      setIdentityMenuOpen(false);
                      onChangeIdentity();
                    }}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-mdc-blue hover:bg-mdc-blue/90 text-white font-bold text-xs shadow-xs transition cursor-pointer min-h-[38px]"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Ver directorio de personal completo</span>
                  </button>
                )}

                {identity && onClearIdentity && (
                  <button
                    type="button"
                    onClick={() => {
                      setIdentityMenuOpen(false);
                      onClearIdentity();
                    }}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-600 hover:bg-slate-800 text-slate-300 font-semibold text-xs transition cursor-pointer min-h-[38px]"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Volver a cuenta titular ({profile.nombre})</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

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
