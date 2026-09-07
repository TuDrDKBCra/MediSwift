import type { ConnectionStatus } from '../../hooks/useAuth';
import type { ThemeMode } from '../../hooks/useThemeMode';
import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS, PRIMARY_NAV } from '../../constants/navigation';
import type { UserProfile } from '../../types/auth';
import type { SessionIdentity } from '../../types/comms';
import { BrandLogo } from '../BrandLogo';
import { Plus, Menu, ChevronLeft, ChevronRight, Eye } from '../../constants/icons';
import { UserAccountMenu } from '../UserAccountMenu';
import { BRAND_NAME, BRAND_SHORT, BRAND_LOCATION } from '../../constants/brandMeta';
import { HomeClock } from './HomeClock';
import { HeaderAttention } from './HeaderAttention';
import type { AttentionItem, AttentionPriority } from '../../constants/attention';
import { ATTENTION_DOT_CLASS } from '../../constants/attention';
import type { Notification } from '../../types';
import type { RolePreviewState } from '../AdminRolePreviewModal';
import { ROLE_LABELS } from '../../constants/permissions';
import { useAppConfig } from '../../hooks/useAppConfig';
import { Search } from '../../constants/icons';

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
  rolePreview?: RolePreviewState | null;
  onExitRolePreview?: () => void;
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
  onOpenUniversalSearch?: () => void;
  showPatientCount?: boolean;
  attentionItems?: AttentionItem[];
  attentionFlash?: AttentionItem | null;
  sectionAlerts?: Partial<Record<AppSection, AttentionPriority | null>>;
  onOpenAttentionItem?: (item: AttentionItem) => void;
  onDismissAttentionItem?: (item: AttentionItem) => void;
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
  onOpenUniversalSearch,
  showPatientCount = true,
  attentionItems = [],
  attentionFlash = null,
  sectionAlerts = {},
  onOpenAttentionItem,
  onDismissAttentionItem,
  notification = null,
}: Props) {
  const { config: appConfig } = useAppConfig();
  const institutionName = appConfig.hospitalDisplayName || BRAND_NAME;
  const institutionShort = appConfig.hospitalDisplayName || BRAND_SHORT;
  const institutionLocation = (appConfig as { hospitalLocation?: string }).hospitalLocation || BRAND_LOCATION;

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
      className="h-app-header min-h-12 sm:min-h-14 bg-mdc-navy text-white flex items-center justify-between gap-2 px-2 sm:px-3 lg:px-4 shrink-0 border-b border-slate-700/80 pt-[env(safe-area-inset-top,0px)] select-none"
      role="banner"
    >
      <h1 className="sr-only">{institutionName}</h1>
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink-0">
        {showSidebarToggle && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="p-2 rounded-lg hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-mdc-teal min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-200 hover:text-white transition"
            aria-label="Abrir o cerrar lista de pacientes"
          >
            <Menu className="w-5 h-5" strokeWidth={1.75} aria-hidden />
          </button>
        )}

        {/* Flechas de Navegación del Sistema (Retroceder / Avanzar) */}
        <div className="flex items-center gap-0.5 bg-white/10 p-0.5 rounded-xl border border-white/15">
          <button
            type="button"
            onClick={onGoBack}
            disabled={!canGoBack}
            className="p-1.5 rounded-lg hover:bg-white/20 disabled:opacity-25 disabled:hover:bg-transparent transition text-white flex items-center justify-center min-w-[30px] min-h-[30px]"
            title="Retroceder al menú previo (Alt + Flecha Izquierda)"
            aria-label="Retroceder al menú previo"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={2.5} />
          </button>
          <button
            type="button"
            onClick={onGoForward}
            disabled={!canGoForward}
            className="p-1.5 rounded-lg hover:bg-white/20 disabled:opacity-25 disabled:hover:bg-transparent transition text-white flex items-center justify-center min-w-[30px] min-h-[30px]"
            title="Volver hacia adelante (Alt + Flecha Derecha)"
            aria-label="Volver hacia adelante"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={2.5} />
          </button>
        </div>

        {/* Identificador institucional unificado: Logotipo + Nombre oficial */}
        <button
          type="button"
          onClick={goHome}
          className="flex items-center gap-2 rounded-xl px-1.5 py-1 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-mdc-teal min-h-[44px] transition text-left shrink-0"
          aria-label={`${institutionName}: ir a Inicio`}
          title={`${institutionName} · Ir a Inicio`}
        >
          <BrandLogo className="h-8 sm:h-9 lg:h-10 max-w-[min(26vw,6.5rem)] lg:max-w-[8.5rem] shrink-0" alt="" plain />
          <div className="hidden sm:flex flex-col justify-center leading-tight border-l border-white/20 pl-2.5 min-w-0">
            <span className="text-xs lg:text-sm font-bold text-white tracking-tight truncate max-w-[9rem] md:max-w-[13rem] xl:max-w-[16rem]">
              {institutionShort}
            </span>
            <span className="text-[9px] font-medium text-slate-300 tracking-wider">
              {institutionLocation}
            </span>
          </div>
        </button>
      </div>

      {/* Menú principal centrado con los 5 módulos operativos esenciales */}
      <nav
        className="hidden md:flex items-center justify-center gap-1 lg:gap-1.5 text-xs flex-1 min-w-0 overflow-x-auto mx-2 py-1 no-scrollbar"
        aria-label="Módulos esenciales del sistema"
      >
        {visibleSections.map((s) => {
          const Icon = s.icon;
          const active = activeSection === s.id;
          const badge =
            (s.id === 'comunicacion' && unreadMessages > 0) ||
            (s.id === 'farmacia' && pharmacyPending > 0);
          const badgeCount = s.id === 'farmacia' ? pharmacyPending : unreadMessages;
          const alertPriority = sectionAlerts[s.id] ?? null;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSectionChange(s.id)}
              className={`relative flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-xl transition min-h-[38px] shrink-0 ${
                active
                  ? 'bg-blue-600 text-white font-bold shadow-sm ring-1 ring-white/30'
                  : 'text-slate-100 hover:text-white hover:bg-white/15 font-semibold'
              }`}
              aria-current={active ? 'page' : undefined}
              aria-label={s.label}
              title={s.label}
            >
              <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden />
              <span className="whitespace-nowrap font-semibold text-xs">
                {s.label}
              </span>
              {badge ? (
                <span
                  className="ml-0.5 min-w-[18px] h-[18px] rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center px-1"
                  aria-label={`${badgeCount} pendientes`}
                >
                  {badgeCount > 9 ? '9+' : badgeCount}
                </span>
              ) : null}
              {alertPriority ? (
                <span
                  className={`absolute top-0.5 right-0.5 w-2 h-2 rounded-full ring-2 ring-mdc-navy ${ATTENTION_DOT_CLASS[alertPriority]}`}
                  aria-hidden
                />
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Controles del extremo derecho */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Buscador Global Rápido (Ctrl+K / Cmd+K) */}
        {onOpenUniversalSearch && (
          <button
            type="button"
            onClick={onOpenUniversalSearch}
            className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-100 hover:text-white border border-white/15 transition text-xs font-semibold shadow-xs min-h-[36px]"
            title="Buscar paciente o folio... (Ctrl+K)"
            aria-label="Buscar paciente o folio... (Ctrl+K)"
          >
            <Search className="w-3.5 h-3.5 text-mdc-teal shrink-0" />
            <span className="hidden xl:inline text-slate-200">Buscar paciente o folio...</span>
            <kbd className="hidden sm:inline-flex items-center font-mono text-[10px] bg-black/30 border border-white/20 px-1.5 py-0.5 rounded text-slate-300">
              Ctrl+K
            </kbd>
          </button>
        )}

        <HomeClock variant="header" />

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

        <div
          className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-200 px-1.5 py-1 rounded-lg"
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
          <span className="whitespace-nowrap hidden lg:inline font-medium">
            {statusLabel}
            {showPatientCount ? ` · ${patientCount} pac.` : ''}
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
            flash={attentionFlash}
            onOpenItem={onOpenAttentionItem}
            onDismissItem={onDismissAttentionItem}
          />
        )}

        {/* Buscador Universal Rápido (Ctrl+K) */}
        {onOpenUniversalSearch && (
          <button
            type="button"
            onClick={onOpenUniversalSearch}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white border border-white/15 transition min-h-[38px]"
            title="Buscar paciente por nombre o folio (Ctrl + K / Cmd + K)"
          >
            <Search className="w-3.5 h-3.5 text-teal-300" />
            <span className="hidden xl:inline">Buscar...</span>
            <kbd className="text-[10px] font-mono bg-black/30 text-teal-200 px-1.5 py-0.5 rounded border border-white/10">
              Ctrl K
            </kbd>
          </button>
        )}

        {canCreatePatient && (
          <button
            type="button"
            onClick={onNewPatient}
            className="his-btn-ingreso text-xs px-2.5 sm:px-3 py-1.5 rounded-xl min-h-[38px] flex items-center gap-1 font-bold shadow-xs transition"
            aria-label="Registrar nuevo ingreso de paciente"
            title="Ingreso de paciente"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} aria-hidden />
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
          sectionAlerts={sectionAlerts}
        />
      </div>
    </header>
  );
}
