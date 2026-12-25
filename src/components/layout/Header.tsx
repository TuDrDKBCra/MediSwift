import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ConnectionStatus } from '../../hooks/useAuth';
import type { ThemeMode } from '../../hooks/useThemeMode';
import type { AppSection } from '../../constants/navigation';
import type { UserProfile } from '../../types/auth';
import type { SessionIdentity } from '../../types/comms';
import type { StaffMember } from '../../types/staff';
import type { Patient, Notification } from '../../types';
import type { AttentionItem, AttentionPriority, AttentionHistoryRecord } from '../../constants/attention';
import type { SegurosSubTab } from '../../constants/catalogs';
import type { RolePreviewState } from '../AdminRolePreviewModal';
import { BrandLogo } from '../BrandLogo';
import { Breadcrumbs } from './Breadcrumbs';
import { UserAccountMenu } from '../UserAccountMenu';
import { OverlayPortal } from '../ui/OverlayPortal';
import { useExclusiveOverlay } from '../../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import type { UseAcheSwiftSyncStatusResult } from '../../hooks/useAcheSwiftSyncStatus';
import { AcheSwiftSyncStatusPill } from './AcheSwiftSyncStatusPill';
import { BRAND_NAME } from '../../constants/brandMeta';
import { useAppConfig } from '../../hooks/useAppConfig';
import { useTenant } from '../../hooks/useTenant';
import { useTheme } from '../../contexts/ThemeContext';
import { Plus, Search } from '../../constants/icons';
import {
  User,
  Menu,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  SlidersHorizontal,
  Sun,
  Moon,
  Home,
  Activity,
  Calendar,
  Users,
  FlaskConical,
  ImageIcon,
  Pill,
  ShieldCheck,
  ShoppingCart,
  BarChart3,
  MessageSquare,
  Crown,
  Palette,
  Settings2,
  Building2,
} from 'lucide-react';
import { isOriginLockedToSingleTenant } from '../../utils/bootBrandingSync';
import { ATTENTION_DOT_CLASS } from '../../constants/attention';

interface Props {
  connectionStatus: ConnectionStatus;
  connectionError: string | null;
  patientCount: number;
  loadingPatients?: boolean;
  themeMode: ThemeMode;
  activeSection: AppSection;
  allowedSections: AppSection[];
  activePatient?: Patient | null;
  clinicalTab?: string | null;
  onClearPatient?: () => void;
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
  acheSyncStatus?: UseAcheSwiftSyncStatusResult;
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

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:focus-visible:outline-sky-300';

export function Header({
  connectionStatus,
  connectionError,
  patientCount,
  loadingPatients = false,
  themeMode,
  activeSection,
  allowedSections,
  activePatient = null,
  clinicalTab = null,
  onClearPatient,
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
  onGoBack,
  onGoForward,
  onSectionChange,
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
  acheSyncStatus,
  sectionAlerts = {},
}: Props) {
  const { config: appConfig } = useAppConfig();
  const { activeTenant, fleet, switchTenant } = useTenant();
  const { isDark } = useTheme();
  const originLocked = isOriginLockedToSingleTenant();
  const canSwitchTenant = Boolean(profile.isSuperAdmin) && !originLocked && fleet.length > 1;
  const [gestionOpen, setGestionOpen] = useState(false);
  const [tenantOpen, setTenantOpen] = useState(false);
  const gestionRef = useRef<HTMLDivElement>(null);
  const tenantRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!gestionOpen && !tenantOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (gestionOpen && gestionRef.current && !gestionRef.current.contains(e.target as Node)) {
        setGestionOpen(false);
      }
      if (tenantOpen && tenantRef.current && !tenantRef.current.contains(e.target as Node)) {
        setTenantOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGestionOpen(false);
        setTenantOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [gestionOpen, tenantOpen]);

  const opNavItems = [
    { id: 'inicio' as AppSection, label: 'Inicio', icon: Home, badge: 0 },
    { id: 'urgencias' as AppSection, label: 'Admisión', icon: Activity, badge: 0 },
    { id: 'agenda' as AppSection, label: 'Agenda', icon: Calendar, badge: 0 },
    { id: 'pacientes' as AppSection, label: 'Pacientes', icon: Users, badge: 0 },
    { id: 'laboratorio' as AppSection, label: 'Laboratorio', icon: FlaskConical, badge: 0 },
    { id: 'imagenologia' as AppSection, label: 'Imagenología', icon: ImageIcon, badge: 0 },
    { id: 'farmacia' as AppSection, label: 'Farmacia', icon: Pill, badge: pharmacyPending },
    { id: 'aseguradoras' as AppSection, label: 'Seguros y Caja', icon: ShieldCheck, badge: 0 },
  ].filter((it) => allowedSections.includes(it.id));

  const mgmtNavItems = [
    { id: 'compras' as AppSection, label: 'Compras', icon: ShoppingCart, badge: 0 },
    { id: 'reportes' as AppSection, label: 'Reportes', icon: BarChart3, badge: 0 },
    { id: 'comunicacion' as AppSection, label: 'Comunicación', icon: MessageSquare, badge: unreadMessages },
    { id: 'usuarios' as AppSection, label: 'Usuarios', icon: Users, badge: 0 },
    { id: 'ceo_console' as AppSection, label: 'Consola CEO', icon: Crown, badge: 0 },
    { id: 'apariencia' as AppSection, label: 'Apariencia', icon: Palette, badge: 0 },
    { id: 'configuracion' as AppSection, label: 'Configuración', icon: Settings2, badge: 0 },
  ].filter((it) => allowedSections.includes(it.id));
  const mgmtActive = mgmtNavItems.some((it) => it.id === activeSection);

  const [identityMenuOpen, setIdentityMenuOpen] = useState(false);
  const [identityCoords, setIdentityCoords] = useState<{ top: number; right: number; maxHeight: number }>({
    top: 0,
    right: 8,
    maxHeight: 360,
  });
  const identityBtnRef = useRef<HTMLButtonElement>(null);
  const identityPanelRef = useRef<HTMLDivElement>(null);

  const closeIdentityMenu = useCallback(() => setIdentityMenuOpen(false), []);
  useExclusiveOverlay('header-identity', identityMenuOpen, closeIdentityMenu);
  useFocusTrap(identityMenuOpen, identityPanelRef, { onEscape: closeIdentityMenu });

  const updateIdentityCoords = useCallback(() => {
    const el = identityBtnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const gap = 6;
    const panelWidth = Math.min(288, Math.max(0, window.innerWidth - 16));
    const minRight = 8;
    const maxRight = Math.max(8, window.innerWidth - panelWidth - 8);
    const rawRight = window.innerWidth - r.right;
    const right = Math.min(Math.max(minRight, rawRight), maxRight);
    const spaceBelow = window.innerHeight - r.bottom - gap - 8;
    const spaceAbove = r.top - gap - 8;
    const openDown = spaceBelow >= 180 || spaceBelow >= spaceAbove;
    const maxHeight = Math.max(140, openDown ? spaceBelow : spaceAbove);
    const top = openDown ? r.bottom + gap : Math.max(8, r.top - maxHeight - gap);
    setIdentityCoords({ top, right, maxHeight });
  }, []);

  useLayoutEffect(() => {
    if (!identityMenuOpen) return;
    updateIdentityCoords();
  }, [identityMenuOpen, updateIdentityCoords]);

  useEffect(() => {
    if (!identityMenuOpen) return;
    const onReposition = () => updateIdentityCoords();
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [identityMenuOpen, updateIdentityCoords]);

  const institutionName =
    (activeTenant.isNeutral
      ? activeTenant.name
      : activeTenant.id !== 'medicaciudad'
        ? activeTenant.name
        : appConfig.hospitalDisplayName || activeTenant.name) || BRAND_NAME;

  const goHome = () => {
    if (allowedSections.includes('inicio')) onSectionChange('inicio');
  };

  return (
    <header
      className="h-app-header bg-[var(--ms-surface)] text-[var(--ms-text)] border-b-2 border-b-[var(--ms-primary)] dark:border-b-[var(--ms-primary-dark,#38BDF8)] flex flex-col shrink-0 pt-[env(safe-area-inset-top,0px)] select-none overflow-visible relative z-[100]"
      role="banner"
    >
      <div className="min-h-[48px] flex items-center justify-between gap-2 px-2 sm:px-3 lg:px-4">
      <span className="sr-only">{institutionName}</span>

      {/* Izquierda: Menú móvil (<768px) + BrandLogo + Flechas < > + Breadcrumb contextual inline */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
        {onOpenMobileNav && (
          <button
            type="button"
            onClick={onOpenMobileNav}
            className={`md:hidden p-2 rounded-[2px] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] border border-[var(--ms-border)] min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0 cursor-pointer touch-manipulation ${FOCUS_RING}`}
            aria-label="Abrir menú de módulos"
            title="Menú lateral"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
        )}

        {/* Marca visible en cabecera en móvil (<768px) y escritorio (>=1024px) */}
        <button
          type="button"
          onClick={goHome}
          className={`flex md:hidden lg:flex items-center rounded-[2px] bg-transparent px-1 py-0.5 hover:bg-[var(--ms-surface-alt)] transition shrink-0 cursor-pointer min-h-[34px] ${FOCUS_RING}`}
          aria-label={`${institutionName}: ir a Inicio`}
          title={`${institutionName} · Ir a Inicio`}
        >
          <BrandLogo className="h-8 max-w-[140px] xl:max-w-[168px] shrink-0 object-contain" alt="" onDark={isDark} plain />
        </button>

        {/* Flechas de navegación Atrás / Adelante */}
        <div className="hidden sm:flex items-center gap-0.5 rounded-[2px] border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] p-0.5 shrink-0">
          <button
            type="button"
            onClick={onGoBack}
            disabled={!canGoBack}
            className={`p-1 rounded-[2px] hover:bg-[var(--ms-surface-alt)] disabled:opacity-35 disabled:hover:bg-transparent text-[var(--ms-text)] transition cursor-pointer disabled:cursor-not-allowed min-h-[28px] min-w-[28px] flex items-center justify-center ${FOCUS_RING}`}
            title="Atrás"
            aria-label="Atrás"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onGoForward}
            disabled={!canGoForward}
            className={`p-1 rounded-[2px] hover:bg-[var(--ms-surface-alt)] disabled:opacity-35 disabled:hover:bg-transparent text-[var(--ms-text)] transition cursor-pointer disabled:cursor-not-allowed min-h-[28px] min-w-[28px] flex items-center justify-center ${FOCUS_RING}`}
            title="Adelante"
            aria-label="Adelante"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Ruta Breadcrumb inline */}
        <Breadcrumbs
          inline
          activeSection={activeSection}
          patient={activePatient}
          clinicalTab={clinicalTab}
          onNavigateSection={onSectionChange}
          onClearPatient={onClearPatient}
        />
      </div>

      {/* Centro: Buscador global recto (Ctrl+K) en >= 1024px */}
      {onOpenUniversalSearch && (
        <button
          type="button"
          onClick={onOpenUniversalSearch}
          className={`hidden lg:flex flex-[0_1_250px] xl:flex-[0_1_320px] min-w-[180px] h-8 px-3 rounded-[2px] border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-muted)] hover:text-[var(--ms-text)] items-center gap-2 text-xs transition cursor-pointer ${FOCUS_RING}`}
          title="Buscar pacientes o módulos (Ctrl+K)"
        >
          <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate flex-1 text-left">Buscar paciente, folio o estudio…</span>
          <kbd
            aria-hidden="true"
            className="inline-flex items-center px-1.5 py-0.5 rounded-[2px] border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[10px] font-mono text-[var(--ms-muted)] shrink-0"
          >
            Ctrl+K
          </kbd>
        </button>
      )}

      {/* Derecha: Identidad activa + Estado + Tema + Accesibilidad + CTA + Cuenta */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Buscador compacto en móvil y tablet (<1024px) */}
        {onOpenUniversalSearch && (
          <button
            type="button"
            onClick={onOpenUniversalSearch}
            className={`lg:hidden p-2 rounded-xl bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] text-[var(--ms-text)] transition flex items-center justify-center shrink-0 cursor-pointer min-h-[44px] min-w-[44px] ${FOCUS_RING}`}
            title="Buscar pacientes o módulos (Ctrl+K)"
            aria-label="Buscar pacientes o módulos"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        {/* Píldora de Identidad de Turno activa (siempre visible por seguridad clínica) */}
        {identity && (
          <div className="relative flex items-center shrink-0">
            <button
              ref={identityBtnRef}
              type="button"
              onClick={() => setIdentityMenuOpen((v) => !v)}
              className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border transition min-h-[44px] min-w-[44px] lg:min-h-[38px] lg:min-w-0 cursor-pointer bg-emerald-500/15 border-emerald-600/35 text-emerald-900 hover:bg-emerald-500/20 dark:bg-emerald-500/20 dark:border-emerald-400/45 dark:text-emerald-200 ${FOCUS_RING}`}
              aria-expanded={identityMenuOpen}
              aria-haspopup="menu"
              aria-label={`Turno activo: ${identity.staffNombre}`}
              title={`Turno activo: ${identity.staffNombre}`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
              <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline font-medium max-w-[96px] xl:max-w-[140px] truncate">
                {identity.staffNombre}
              </span>
            </button>
            <OverlayPortal open={identityMenuOpen}>
              <button
                type="button"
                className="fixed inset-0 z-[110] bg-transparent"
                aria-label="Cerrar menú de turno"
                onClick={closeIdentityMenu}
              />
              <div
                ref={identityPanelRef}
                tabIndex={-1}
                style={{
                  top: identityCoords.top,
                  right: identityCoords.right,
                  maxHeight: identityCoords.maxHeight,
                }}
                className="fixed z-[120] w-[min(18rem,calc(100vw-1rem))] overflow-y-auto overscroll-contain rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] shadow-2xl p-3 text-xs space-y-2.5"
                role="menu"
                aria-label="Identidad de turno activa"
              >
                <div className="p-2.5 rounded-xl bg-[var(--ms-surface-alt)] border border-[var(--ms-border)]">
                  <p className="font-semibold text-[var(--ms-text)] truncate">{identity.staffNombre}</p>
                  <p className="text-[11px] text-[var(--ms-muted)] mt-0.5">
                    {identity.especialidad || 'Personal de Turno'}
                  </p>
                </div>
                {onClearIdentity && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      closeIdentityMenu();
                      onClearIdentity();
                    }}
                    className={`w-full py-2 px-3 min-h-[44px] text-xs font-medium rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] transition cursor-pointer ${FOCUS_RING}`}
                  >
                    Restablecer a cuenta titular
                  </button>
                )}
              </div>
            </OverlayPortal>
          </div>
        )}

        {/* Estado de sincronización durable AcheSwift */}
        {acheSyncStatus && (
          <AcheSwiftSyncStatusPill
            syncStatus={acheSyncStatus}
            canRetry={canCreatePatient || isAdminAccount}
          />
        )}

        {/* Estado de conexión discreto */}
        <div
          className="hidden xl:flex items-center gap-1.5 text-xs text-[var(--ms-muted)] px-2.5 h-9 rounded-full bg-[var(--ms-bg-canvas)] border border-[var(--ms-border)] shrink-0 select-none"
          title={
            connectionError ??
            (connectionStatus === 'connected'
              ? `Conexión hospitalaria activa · ${patientCount} pacientes`
              : 'Modo fuera de línea')
          }
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              connectionStatus === 'connected' ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
            aria-hidden="true"
          />
          <span className="whitespace-nowrap font-medium">
            {loadingPatients && patientCount === 0
              ? 'Cargando catálogo…'
              : `${connectionStatus === 'connected' ? 'En vivo' : 'Local'}${showPatientCount ? ` · ${patientCount} pac.` : ''}`}
          </span>
        </div>

        {/* Toggle rápido Tema Claro / Oscuro */}
        <button
          type="button"
          onClick={onToggleTheme}
          className={`hidden md:flex items-center justify-center min-h-[44px] min-w-[44px] lg:min-h-[38px] lg:min-w-[38px] rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] transition shrink-0 cursor-pointer ${FOCUS_RING}`}
          title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro Obsidian'}
          aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro Obsidian'}
        >
          {isDark ? (
            <Sun className="w-4 h-4 text-amber-300" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4 text-[var(--ms-muted)]" aria-hidden="true" />
          )}
        </button>

        {/* Botón Accesibilidad */}
        {onOpenAccessibility && (
          <button
            type="button"
            onClick={onOpenAccessibility}
            className={`hidden sm:flex items-center justify-center gap-1.5 px-2.5 min-h-[44px] min-w-[44px] lg:min-h-[38px] lg:min-w-[38px] rounded-xl bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] text-xs font-medium text-[var(--ms-text)] transition shrink-0 cursor-pointer ${FOCUS_RING}`}
            title="Opciones de Accesibilidad y Apariencia"
            aria-label="Accesibilidad"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--ms-muted)] shrink-0" aria-hidden="true" />
            <span className="hidden 2xl:inline">Accesibilidad</span>
          </button>
        )}

        {/* Único botón primario (CTA): + Nuevo paciente / Ingreso */}
        {canCreatePatient && (
          <button
            type="button"
            onClick={onNewPatient}
            className={`his-btn-primary !min-h-[44px] lg:!min-h-[38px] !min-w-[44px] lg:!min-w-0 !px-2.5 sm:!px-3 !py-1.5 !text-xs !rounded-xl flex items-center justify-center gap-1.5 font-semibold shrink-0 cursor-pointer ${FOCUS_RING}`}
            title="Nuevo paciente / Ingreso"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
            <span className="sr-only sm:hidden">Nuevo paciente</span>
            <span className="hidden sm:inline xl:hidden">Ingreso</span>
            <span className="hidden xl:inline">Nuevo paciente</span>
          </button>
        )}

        {/* Menú de Usuario */}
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
      </div>

      {/* Barra de navegación horizontal desktop (>= 1024px) */}
      <nav
        aria-label="Navegación principal"
        className="hidden lg:flex items-center justify-between gap-2 px-3 lg:px-4 py-1 border-t border-[var(--ms-border)] bg-[var(--ms-surface)]"
      >
        <div className="flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar">
          {opNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            const alert = sectionAlerts[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSectionChange(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[28px] rounded-[2px] text-[11px] uppercase tracking-wider font-semibold whitespace-nowrap transition cursor-pointer shrink-0 ${FOCUS_RING} ${
                  isActive
                    ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary,#ffffff)] dark:bg-[var(--ms-primary-dark,#38BDF8)] dark:text-[var(--ms-on-primary-dark,#082F49)]'
                    : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                {item.badge > 0 && (
                  <span className="px-1 rounded-[2px] bg-amber-500/20 text-amber-900 dark:bg-amber-400/25 dark:text-amber-200 text-[10px] font-mono tabular-nums">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
                {alert && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${ATTENTION_DOT_CLASS[alert]}`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}

          {mgmtNavItems.length > 0 && (
            <div ref={gestionRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setGestionOpen((v) => !v)}
                aria-expanded={gestionOpen}
                aria-haspopup="menu"
                className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[28px] rounded-[2px] text-[11px] uppercase tracking-wider font-semibold whitespace-nowrap transition cursor-pointer ${FOCUS_RING} ${
                  mgmtActive
                    ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary,#ffffff)] dark:bg-[var(--ms-primary-dark,#38BDF8)] dark:text-[var(--ms-on-primary-dark,#082F49)]'
                    : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)]'
                }`}
              >
                <span>Gestión</span>
                <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
              {gestionOpen && (
                <div
                  role="menu"
                  className="fixed z-[130] mt-1 w-52 rounded-[2px] border border-[var(--ms-border)] bg-[var(--ms-surface)] shadow-lg py-1"
                >
                  {mgmtNavItems.map((it) => {
                    const Icon = it.icon;
                    const active = activeSection === it.id;
                    return (
                      <button
                        key={it.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setGestionOpen(false);
                          onSectionChange(it.id);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[32px] text-xs font-medium text-left cursor-pointer ${FOCUS_RING} ${
                          active
                            ? 'bg-[var(--ms-brand-soft)] text-[var(--ms-primary-ink)] font-semibold'
                            : 'text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 truncate">
                          <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{it.label}</span>
                        </span>
                        {it.badge > 0 && (
                          <span className="px-1.5 py-0.5 rounded-[2px] bg-amber-500/20 text-amber-900 dark:text-amber-200 text-[10px] font-mono tabular-nums">
                            {it.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {canSwitchTenant && (
          <div ref={tenantRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setTenantOpen((v) => !v)}
              aria-expanded={tenantOpen}
              aria-haspopup="menu"
              title="Cambiar sede hospitalaria"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[28px] rounded-[2px] border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[11px] font-semibold text-[var(--ms-text)] whitespace-nowrap cursor-pointer ${FOCUS_RING}`}
            >
              <Building2 className="w-3.5 h-3.5 text-[var(--ms-muted)] shrink-0" aria-hidden="true" />
              <span className="max-w-[160px] truncate">{activeTenant.name}</span>
              <ChevronDown className="w-3 h-3 text-[var(--ms-muted)] shrink-0" aria-hidden="true" />
            </button>
            {tenantOpen && (
              <div
                role="menu"
                className="fixed right-4 z-[130] mt-1 w-64 rounded-[2px] border border-[var(--ms-border)] bg-[var(--ms-surface)] shadow-lg py-1 max-h-72 overflow-y-auto"
              >
                {fleet.map((t) => {
                  const selected = t.id === activeTenant.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setTenantOpen(false);
                        switchTenant(t.id);
                      }}
                      className={`w-full flex flex-col items-start px-3 py-2 min-h-[34px] text-xs text-left cursor-pointer ${FOCUS_RING} ${
                        selected
                          ? 'bg-[var(--ms-brand-soft)] text-[var(--ms-primary-ink)] font-semibold'
                          : 'text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)]'
                      }`}
                    >
                      <span className="truncate w-full">{t.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </nav>
    </header>
  );
}
