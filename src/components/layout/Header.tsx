import type { ConnectionStatus } from '../../hooks/useAuth';
import type { ThemeMode } from '../../hooks/useThemeMode';
import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS, PRIMARY_NAV } from '../../constants/navigation';
import type { UserProfile } from '../../types/auth';
import type { SessionIdentity } from '../../types/comms';
import { BrandLogo } from '../BrandLogo';
import { Plus, Menu, SlidersHorizontal, ChevronLeft, ChevronRight } from '../../constants/icons';
import { UserAccountMenu } from '../UserAccountMenu';
import { BRAND_NAME } from '../../constants/brandMeta';

interface Props {
  connectionStatus: ConnectionStatus;
  connectionError: string | null;
  patientCount: number;
  themeMode: ThemeMode;
  activeSection: AppSection;
  allowedSections: AppSection[];
  profile: UserProfile;
  identity: SessionIdentity | null;
  unreadMessages?: number;
  pharmacyPending?: number;
  isAdminAccount?: boolean;
  canCreatePatient: boolean;
  canGoBack?: boolean;
  canGoForward?: boolean;
  onGoBack?: () => void;
  onGoForward?: () => void;
  onSectionChange: (s: AppSection) => void;
  onToggleSidebar: () => void;
  onNewPatient: () => void;
  onToggleTheme: () => void;
  onLogout: () => void;
  onChangePassword: () => void;
  onAccountSettings: () => void;
  onRolePreview?: () => void;
  canOpenAppearance?: boolean;
  canOpenGeneralSettings?: boolean;
  onOpenAppearance?: () => void;
  onOpenAccessibility?: () => void;
  onOpenGeneralSettings?: () => void;
  onOpenShortcuts?: () => void;
  showPatientCount?: boolean;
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
  unreadMessages = 0,
  pharmacyPending = 0,
  isAdminAccount = false,
  canCreatePatient,
  canGoBack = false,
  canGoForward = false,
  onGoBack,
  onGoForward,
  onSectionChange,
  onToggleSidebar,
  onNewPatient,
  onToggleTheme,
  onLogout,
  onChangePassword,
  onAccountSettings,
  onRolePreview,
  canOpenAppearance,
  canOpenGeneralSettings,
  onOpenAppearance,
  onOpenAccessibility,
  onOpenGeneralSettings,
  onOpenShortcuts,
  showPatientCount = true,
}: Props) {
  const statusLabel =
    connectionStatus === 'connected'
      ? 'En línea'
      : connectionStatus === 'connecting'
        ? 'Conectando'
        : 'Sin conexión';

  const visibleSections = APP_SECTIONS.filter(
    (s) => PRIMARY_NAV.includes(s.id) && allowedSections.includes(s.id),
  );
  const showSidebarToggle =
    activeSection === 'urgencias' && allowedSections.includes('urgencias');

  const goHome = () => {
    if (allowedSections.includes('inicio')) onSectionChange('inicio');
  };

  return (
    <header
      className="h-app-header min-h-14 sm:min-h-16 bg-mdc-navy text-white flex items-center justify-between gap-2 px-2 sm:px-3 lg:px-4 shrink-0 border-b border-slate-600 pt-[env(safe-area-inset-top,0px)]"
      role="banner"
    >
      <h1 className="sr-only">{BRAND_NAME}</h1>
      <div className="flex items-center gap-1 sm:gap-2 min-w-0 shrink-0">
        {showSidebarToggle && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="p-2 rounded-lg hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-mdc-teal min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Abrir o cerrar lista de pacientes"
          >
            <Menu className="w-5 h-5" strokeWidth={1.75} aria-hidden />
          </button>
        )}

        {/* Flechas de Navegación del Sistema (Retroceder / Avanzar) */}
        <div className="flex items-center gap-0.5 bg-white/10 p-0.5 sm:p-1 rounded-xl border border-white/20">
          <button
            type="button"
            onClick={onGoBack}
            disabled={!canGoBack}
            className="p-1.5 rounded-lg hover:bg-white/20 disabled:opacity-30 disabled:hover:bg-transparent transition text-white flex items-center justify-center min-w-[32px] min-h-[32px]"
            title="Retroceder al menú previo (Alt + Flecha Izquierda)"
            aria-label="Retroceder al menú previo"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={2.5} />
          </button>
          <button
            type="button"
            onClick={onGoForward}
            disabled={!canGoForward}
            className="p-1.5 rounded-lg hover:bg-white/20 disabled:opacity-30 disabled:hover:bg-transparent transition text-white flex items-center justify-center min-w-[32px] min-h-[32px]"
            title="Volver hacia adelante (Alt + Flecha Derecha)"
            aria-label="Volver hacia adelante"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={2.5} />
          </button>
        </div>

        <button
          type="button"
          onClick={goHome}
          className="flex items-center gap-2 sm:gap-2.5 rounded-lg px-1 py-0.5 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-mdc-teal min-h-[44px] transition text-left"
          aria-label={`${BRAND_NAME}: ir a Inicio`}
          title="SIRES - Hospital Médica de la Ciudad Mexicali · Ir a Inicio"
        >
          <BrandLogo className="h-9 sm:h-10 lg:h-12 max-w-[min(30vw,7.5rem)] lg:max-w-[13rem] shrink-0" alt="Hospital Médica de la Ciudad" plain />
          <div className="flex flex-col justify-center leading-tight border-l border-white/30 pl-2 sm:pl-2.5">
            <span className="text-[11px] sm:text-xs lg:text-sm font-bold text-white tracking-tight flex items-center gap-1">
              <span className="text-cyan-300 font-black">SIRES</span>
              <span className="text-white/60 font-light">-</span>
              <span className="truncate">Hospital Médica de la Ciudad</span>
            </span>
            <span className="text-[9px] sm:text-[10px] lg:text-[11px] font-semibold text-slate-300 tracking-wider">
              Mexicali
            </span>
          </div>
        </button>
      </div>

      <nav
        className="hidden md:flex items-center justify-center gap-0.5 text-xs flex-1 min-w-0 overflow-x-auto mx-1 lg:mx-3 py-1 no-scrollbar"
        aria-label="Módulos del sistema"
      >
        {visibleSections.map((s) => {
          const Icon = s.icon;
          const active = activeSection === s.id;
          const badge =
            (s.id === 'comunicacion' && unreadMessages > 0) ||
            (s.id === 'farmacia' && pharmacyPending > 0);
          const badgeCount = s.id === 'farmacia' ? pharmacyPending : unreadMessages;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSectionChange(s.id)}
              className={`relative flex items-center gap-1.5 px-2.5 lg:px-3 py-2 rounded-lg transition min-h-[44px] shrink-0 ${
                active
                  ? 'bg-mdc-blue text-white font-semibold shadow-sm'
                  : 'text-slate-100 hover:text-white hover:bg-slate-700'
              }`}
              aria-current={active ? 'page' : undefined}
              aria-label={s.label}
              title={s.label}
            >
              <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden />
              <span className="hidden lg:inline">{s.label}</span>
              {badge ? (
                <span
                  className="ml-0.5 min-w-[18px] h-[18px] rounded-full bg-mdc-teal text-mdc-navy text-[10px] font-bold flex items-center justify-center px-1"
                  aria-label={`${badgeCount} pendientes`}
                >
                  {badgeCount > 9 ? '9+' : badgeCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <div
          className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-200 px-2 py-1 rounded-lg"
          title={connectionError ?? statusLabel}
          role="status"
          aria-live="polite"
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              connectionStatus === 'connected'
                ? 'bg-emerald-400'
                : connectionStatus === 'connecting'
                  ? 'bg-amber-400'
                  : 'bg-red-400'
            }`}
            aria-hidden
          />
          <span className="whitespace-nowrap hidden lg:inline">
            {statusLabel}
            {showPatientCount ? ` · ${patientCount} pac.` : ''}
          </span>
        </div>

        {/* Acceso Rápido a Accesibilidad y Letra */}
        {onOpenAccessibility && (
          <button
            type="button"
            onClick={onOpenAccessibility}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-cyan-200 hover:text-white border border-cyan-400/40 hover:border-cyan-300 transition min-h-[44px] min-w-[44px] flex items-center justify-center gap-1.5 shadow-sm"
            aria-label="Ajustar tamaño de letra, contraste y accesibilidad"
            title="Accesibilidad: tamaño de letra y contraste"
          >
            <SlidersHorizontal className="w-4 h-4 text-cyan-300" strokeWidth={2} aria-hidden />
            <span className="hidden xl:inline text-xs font-bold">Accesibilidad</span>
          </button>
        )}

        {activeSection === 'urgencias' && canCreatePatient && (
          <button
            type="button"
            onClick={onNewPatient}
            className="bg-mdc-teal hover:opacity-90 text-mdc-navy text-xs font-bold px-2.5 sm:px-3 py-2 rounded-lg min-h-[44px] flex items-center gap-1 shadow-sm"
            aria-label="Registrar nuevo ingreso de paciente"
          >
            <Plus className="w-4 h-4" strokeWidth={2} aria-hidden />
            <span className="hidden sm:inline">Ingreso</span>
          </button>
        )}

        <UserAccountMenu
          profile={profile}
          identity={identity}
          themeMode={themeMode}
          onToggleTheme={onToggleTheme}
          onAccountSettings={onAccountSettings}
          onChangePassword={onChangePassword}
          onLogout={onLogout}
          onRolePreview={isAdminAccount ? onRolePreview : undefined}
          canOpenAppearance={canOpenAppearance}
          canOpenGeneralSettings={canOpenGeneralSettings}
          onOpenAppearance={onOpenAppearance}
          onOpenAccessibility={onOpenAccessibility}
          onOpenGeneralSettings={onOpenGeneralSettings}
          onOpenShortcuts={onOpenShortcuts}
          allowedSections={allowedSections}
          onOpenModule={onSectionChange}
          unreadMessages={unreadMessages}
        />
      </div>
    </header>
  );
}
