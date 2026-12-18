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
  SlidersHorizontal,
  Sun,
  Moon,
} from 'lucide-react';

interface Props {
  connectionStatus: ConnectionStatus;
  connectionError: string | null;
  patientCount: number;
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
  const { activeTenant } = useTenant();
  const { isDark } = useTheme();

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
      className="h-app-header h-14 min-h-[56px] bg-[var(--ms-surface)] text-[var(--ms-text)] border-b border-[var(--ms-border)] flex items-center justify-between gap-2 px-2 sm:px-3 lg:px-4 shrink-0 pt-[env(safe-area-inset-top,0px)] select-none overflow-visible relative z-[100]"
      role="banner"
    >
      <h1 className="sr-only">{institutionName}</h1>

      {/* Izquierda: Menú móvil (<768px) + BrandLogo móvil + Flechas < > + Breadcrumb contextual inline */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 md:min-w-[196px]">
        {onOpenMobileNav && (
          <button
            type="button"
            onClick={onOpenMobileNav}
            className={`md:hidden p-2 rounded-xl bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] border border-[var(--ms-border)] min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0 cursor-pointer touch-manipulation ${FOCUS_RING}`}
            aria-label="Abrir menú de módulos"
            title="Menú lateral"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
        )}

        {/* Marca visible en cabecera únicamente en móvil (<768px); en desktop vive en AppSidebar */}
        <button
          type="button"
          onClick={goHome}
          className={`md:hidden flex items-center rounded-xl bg-transparent px-1 py-0.5 hover:bg-[var(--ms-surface-alt)] transition shrink-0 cursor-pointer min-h-[44px] ${FOCUS_RING}`}
          aria-label={`${institutionName}: ir a Inicio`}
          title={`${institutionName} · Ir a Inicio`}
        >
          <BrandLogo className="h-9 max-w-[150px] sm:max-w-[180px] shrink-0 object-contain" alt="" onDark={isDark} plain />
        </button>

        {/* Flechas de navegación Atrás / Adelante */}
        <div className="hidden sm:flex items-center gap-0.5 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] p-0.5 shrink-0">
          <button
            type="button"
            onClick={onGoBack}
            disabled={!canGoBack}
            className={`p-1.5 rounded-lg hover:bg-[var(--ms-surface-alt)] disabled:opacity-35 disabled:hover:bg-transparent text-[var(--ms-text)] transition cursor-pointer disabled:cursor-not-allowed min-h-[44px] min-w-[44px] lg:min-h-[34px] lg:min-w-[32px] flex items-center justify-center ${FOCUS_RING}`}
            title="Atrás"
            aria-label="Atrás"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onGoForward}
            disabled={!canGoForward}
            className={`p-1.5 rounded-lg hover:bg-[var(--ms-surface-alt)] disabled:opacity-35 disabled:hover:bg-transparent text-[var(--ms-text)] transition cursor-pointer disabled:cursor-not-allowed min-h-[44px] min-w-[44px] lg:min-h-[34px] lg:min-w-[32px] flex items-center justify-center ${FOCUS_RING}`}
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

      {/* Centro: Buscador global tipo píldora (Ctrl+K) en >= 1024px */}
      {onOpenUniversalSearch && (
        <button
          type="button"
          onClick={onOpenUniversalSearch}
          className={`hidden lg:flex flex-[1_1_160px] min-w-[120px] max-w-[220px] xl:max-w-[300px] 2xl:max-w-md h-9 px-3.5 rounded-full border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-muted)] hover:text-[var(--ms-text)] items-center gap-2 text-xs transition cursor-pointer ${FOCUS_RING}`}
          title="Buscar pacientes o módulos (Ctrl+K)"
        >
          <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate flex-1 text-left">
            <span className="hidden xl:inline">Buscar paciente, folio o estudio…</span>
            <span className="xl:hidden">Buscar paciente o folio…</span>
          </span>
          <kbd
            aria-hidden="true"
            className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded-md border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[10px] font-mono text-[var(--ms-muted)] shrink-0"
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
            {connectionStatus === 'connected' ? 'En vivo' : 'Local'}
            {showPatientCount ? ` · ${patientCount} pac.` : ''}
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
    </header>
  );
}
