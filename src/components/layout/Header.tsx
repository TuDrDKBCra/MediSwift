import type { ConnectionStatus } from '../../hooks/useAuth';
import type { ThemeMode } from '../../hooks/useThemeMode';
import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS, PRIMARY_NAV } from '../../constants/navigation';
import type { UserProfile } from '../../types/auth';
import type { SessionIdentity } from '../../types/comms';
import { BrandLogo } from '../BrandLogo';
import { Plus, Menu } from '../../constants/icons';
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

  return (
    <header
      className="h-app-header min-h-12 bg-mdc-navy text-white flex items-center justify-between gap-2 px-2 sm:px-3 lg:px-5 shrink-0 border-b border-slate-600 pt-[env(safe-area-inset-top,0px)]"
      role="banner"
    >
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
        {showSidebarToggle && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="p-2.5 rounded-lg hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-mdc-teal min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Abrir o cerrar lista de pacientes"
          >
            <Menu className="w-5 h-5" strokeWidth={1.75} aria-hidden />
          </button>
        )}

        <BrandLogo className="h-8 sm:h-9" onDark />
        <div className="min-w-0 border-l border-slate-600 pl-2 hidden sm:block max-w-[10rem] lg:max-w-none">
          <h1 className="text-xs sm:text-sm font-bold tracking-wide truncate">{BRAND_NAME}</h1>
          <p className="text-[10px] text-slate-300 truncate hidden lg:block">HIS Urgencias</p>
        </div>
      </div>

      <nav
        className="hidden md:flex items-center gap-0.5 text-xs flex-1 min-w-0 overflow-x-auto mx-2 py-1 no-scrollbar"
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
              className={`relative flex items-center gap-1.5 px-3 py-2 rounded-lg transition min-h-[40px] shrink-0 ${
                active
                  ? 'bg-mdc-blue text-white font-semibold shadow-sm'
                  : 'text-slate-100 hover:text-white hover:bg-slate-700'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden />
              <span>{s.label}</span>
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
          className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-100 px-2 py-1 rounded-lg bg-slate-800/60 border border-slate-600"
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
          <span className="whitespace-nowrap">
            {statusLabel}
            {showPatientCount ? ` · ${patientCount} pac.` : ''}
          </span>
        </div>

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
