import { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { AppSection } from '../../constants/navigation';
import {
  ChevronRight,
  ChevronDown,
  Calendar,
  Users,
  Pill,
  ShoppingCart,
  FlaskConical,
  Image as ImageIcon,
  BarChart3,
  Activity,
  Building2,
  Building,
  Crown,
  Home,
  MessageSquare,
  ShieldCheck,
  Wallet,
  DollarSign,
  FileText,
  Palette,
  Settings2,
  PanelLeftClose,
  PanelLeftOpen,
  Check,
  ChevronsUpDown,
  X,
} from 'lucide-react';
import type { ClinicalTabId } from '../../types/auth';
import type { AttentionPriority } from '../../constants/attention';
import { ATTENTION_DOT_CLASS } from '../../constants/attention';
import { MODULOS_SEGUROS, type SegurosSubTab } from '../../constants/catalogs';
import { BRAND_NAME, BRAND_SHORT } from '../../constants/brandMeta';
import { useAppConfig } from '../../hooks/useAppConfig';
import { useTenant } from '../../hooks/useTenant';
import { isOriginLockedToSingleTenant } from '../../utils/bootBrandingSync';
import { clinicalInstitutionService } from '../../services/clinicalInstitutionService';
import { BrandLogo } from '../BrandLogo';
import { OverlayPortal } from '../ui/OverlayPortal';
import { useExclusiveOverlay } from '../../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../../hooks/useFocusTrap';

interface Props {
  activeSection: AppSection;
  allowedSections: AppSection[];
  unreadMessages?: number;
  pharmacyPending?: number;
  sectionAlerts?: Partial<Record<AppSection, AttentionPriority | null>>;
  onSectionChange: (section: AppSection) => void;
  isDark?: boolean;
  activeTab?: string;
  allowedTabs?: ClinicalTabId[];
  onTabChange?: (tab: string) => void;
  hasActivePatient?: boolean;
  missingHistoriaClinica?: boolean;
  tabAlerts?: Partial<Record<ClinicalTabId, AttentionPriority | null>>;
  activeSegurosTab?: SegurosSubTab;
  onSegurosTabChange?: (subTab: SegurosSubTab) => void;
  segurosTabs?: readonly SegurosSubTab[];
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const PIN_STORAGE_KEY = 'mediswift_app_sidebar_pinned_v2';

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-700 dark:focus-visible:outline-sky-300';

interface NavItemDef {
  id: AppSection;
  label: string;
  icon: LucideIcon;
  badge?: number;
  alert?: AttentionPriority | null;
}

function readInitialPinned(): boolean {
  try {
    const saved = localStorage.getItem(PIN_STORAGE_KEY);
    if (saved === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function AppSidebar({
  activeSection,
  allowedSections,
  unreadMessages = 0,
  pharmacyPending = 0,
  sectionAlerts = {},
  onSectionChange,
  isDark = false,
  activeSegurosTab = 'cobranza',
  onSegurosTabChange,
  segurosTabs = ['cobranza', 'informes', 'tarifario'],
  mobileOpen = false,
  onCloseMobile,
}: Props) {
  const { config: appConfig } = useAppConfig();
  const { activeTenant, fleet, switchTenant } = useTenant();
  const originLocked = isOriginLockedToSingleTenant();

  const [isWideDesktop, setIsWideDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(min-width: 1024px)').matches;
  });

  // Expandida (224px) por defecto en desktop >= 1024px; auto-colapsada (68px) en tablet 768-1023px
  const [isPinned, setIsPinned] = useState<boolean>(readInitialPinned);
  const [tabletExpanded, setTabletExpanded] = useState<boolean>(false);
  const [gestionOpen, setGestionOpen] = useState<boolean>(true);
  const [tenantMenuOpen, setTenantMenuOpen] = useState<boolean>(false);
  const [tenantAnchor, setTenantAnchor] = useState<{ left: number; bottom: number }>({
    left: 232,
    bottom: 16,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (ev: MediaQueryListEvent) => {
      setIsWideDesktop(ev.matches);
      if (!ev.matches) {
        setTabletExpanded(false);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const isExpandedDesktop = isWideDesktop ? isPinned : tabletExpanded;

  const toggleDesktopCollapse = useCallback(() => {
    if (isWideDesktop) {
      setIsPinned((prev) => {
        const next = !prev;
        try {
          localStorage.setItem(PIN_STORAGE_KEY, String(next));
        } catch {
          /* storage unavailable */
        }
        return next;
      });
    } else {
      setTabletExpanded((prev) => !prev);
    }
  }, [isWideDesktop]);

  const closeMobileDrawer = useCallback(() => {
    onCloseMobile?.();
  }, [onCloseMobile]);

  const mobilePanelRef = useRef<HTMLDivElement>(null);
  useExclusiveOverlay('app-sidebar-mobile', Boolean(mobileOpen), closeMobileDrawer);
  useFocusTrap(Boolean(mobileOpen), mobilePanelRef, { onEscape: closeMobileDrawer });

  const closeTenantMenu = useCallback(() => setTenantMenuOpen(false), []);
  const tenantPanelRef = useRef<HTMLDivElement>(null);
  useExclusiveOverlay('sidebar-tenant-menu', tenantMenuOpen, closeTenantMenu);
  useFocusTrap(tenantMenuOpen, tenantPanelRef, { onEscape: closeTenantMenu });

  const institutionName =
    (activeTenant.isNeutral
      ? activeTenant.name
      : activeTenant.id !== 'medicaciudad'
        ? activeTenant.name
        : appConfig.hospitalDisplayName || activeTenant.name) || BRAND_NAME;

  const institutionShort =
    (activeTenant.isNeutral
      ? activeTenant.shortName
      : activeTenant.id !== 'medicaciudad'
        ? activeTenant.shortName
        : appConfig.hospitalDisplayName || activeTenant.shortName) || BRAND_SHORT;

  const institutionLocation = activeTenant.isNeutral
    ? activeTenant.location
    : activeTenant.id !== 'medicaciudad'
      ? activeTenant.location
      : (appConfig as { hospitalLocation?: string }).hospitalLocation || activeTenant.location;

  const canSwitchTenant = !originLocked && fleet.length > 1;

  const openTenantPopoverFrom = useCallback((el: HTMLElement | null) => {
    if (!canSwitchTenant) return;
    if (el) {
      const r = el.getBoundingClientRect();
      const left = Math.min(r.right + 8, Math.max(8, window.innerWidth - 336));
      const bottom = Math.max(12, window.innerHeight - r.bottom);
      setTenantAnchor({ left, bottom });
    }
    setTenantMenuOpen((v) => !v);
  }, [canSwitchTenant]);

  // 1. Grupo Operación
  const operationItems = useMemo<NavItemDef[]>(() => {
    const items: NavItemDef[] = [
      { id: 'inicio', label: 'Inicio', icon: Home, alert: sectionAlerts['inicio'] },
      { id: 'urgencias', label: 'Admisión', icon: Activity, alert: sectionAlerts['urgencias'] },
      { id: 'agenda', label: 'Agenda', icon: Calendar, alert: sectionAlerts['agenda'] },
      { id: 'pacientes', label: 'Pacientes', icon: Users, alert: sectionAlerts['pacientes'] },
      { id: 'laboratorio', label: 'Laboratorio', icon: FlaskConical, alert: sectionAlerts['laboratorio'] },
      { id: 'imagenologia', label: 'Imagenología', icon: ImageIcon, alert: sectionAlerts['imagenologia'] },
      { id: 'farmacia', label: 'Farmacia', icon: Pill, badge: pharmacyPending, alert: sectionAlerts['farmacia'] },
      { id: 'aseguradoras', label: 'Seguros y Caja', icon: ShieldCheck, alert: sectionAlerts['aseguradoras'] },
    ];
    return items.filter((it) => allowedSections.includes(it.id));
  }, [allowedSections, pharmacyPending, sectionAlerts]);

  // 2. Grupo Gestión
  const managementItems = useMemo<NavItemDef[]>(() => {
    const items: NavItemDef[] = [
      { id: 'compras', label: 'Compras', icon: ShoppingCart, alert: sectionAlerts['compras'] },
      { id: 'reportes', label: 'Reportes', icon: BarChart3, alert: sectionAlerts['reportes'] },
      { id: 'comunicacion', label: 'Comunicación', icon: MessageSquare, badge: unreadMessages, alert: sectionAlerts['comunicacion'] },
      { id: 'usuarios', label: 'Usuarios', icon: Users, alert: sectionAlerts['usuarios'] },
      { id: 'ceo_console', label: 'Consola CEO', icon: Crown, alert: sectionAlerts['ceo_console'] },
    ];
    return items.filter((it) => allowedSections.includes(it.id));
  }, [allowedSections, unreadMessages, sectionAlerts]);

  // 3. Grupo Cuenta
  const accountItems = useMemo<NavItemDef[]>(() => {
    const items: NavItemDef[] = [
      { id: 'apariencia', label: 'Apariencia', icon: Palette, alert: sectionAlerts['apariencia'] },
      { id: 'configuracion', label: 'Configuración general', icon: Settings2, alert: sectionAlerts['configuracion'] },
    ];
    return items.filter((it) => allowedSections.includes(it.id));
  }, [allowedSections, sectionAlerts]);

  const isManagementActive = managementItems.some((it) => it.id === activeSection);
  const isGestionExpanded = gestionOpen || isManagementActive;
  const segurosSubItems = MODULOS_SEGUROS.filter((st) => segurosTabs.includes(st.id));

  const navigateAndClose = (section: AppSection, isMobileMode: boolean) => {
    onSectionChange(section);
    if (isMobileMode) closeMobileDrawer();
  };

  const goHomeOrFirst = (isMobileMode: boolean) => {
    const target = allowedSections.includes('inicio') ? 'inicio' : allowedSections[0];
    if (target) navigateAndClose(target, isMobileMode);
  };

  const getActiveItemStyle = (isActive: boolean): React.CSSProperties | undefined => {
    if (!isActive) return undefined;
    if (isDark) {
      return {
        backgroundColor: 'color-mix(in srgb, var(--ms-primary-dark, var(--ms-accent, #38BDF8)) 18%, transparent)',
        color: 'color-mix(in srgb, var(--ms-primary-dark, var(--ms-accent, #38BDF8)) 42%, #F8FAFC)',
      };
    }
    return {
      backgroundColor: 'var(--ms-brand-soft)',
      color: 'var(--ms-primary)',
    };
  };

  const renderNavItem = (item: NavItemDef, isExpanded: boolean, isMobileMode: boolean) => {
    const Icon = item.icon;
    const isActive = activeSection === item.id;
    const badge = item.badge;
    const alert = item.alert;

    return (
      <div key={item.id} className="space-y-0.5">
        <button
          type="button"
          onClick={() => navigateAndClose(item.id, isMobileMode)}
          style={getActiveItemStyle(isActive)}
          className={`relative w-full flex items-center rounded-xl text-xs min-h-[44px] transition cursor-pointer ${FOCUS_RING} ${
            isExpanded ? 'px-3 py-2 gap-2.5 justify-start' : 'px-2 py-2 justify-center'
          } ${
            isActive
              ? 'font-semibold'
              : 'font-medium text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)]'
          }`}
          title={!isExpanded ? item.label : undefined}
          aria-current={isActive ? 'page' : undefined}
          aria-label={item.label}
        >
          <Icon
            className="w-4 h-4 shrink-0"
            strokeWidth={isActive ? 2.1 : 1.75}
            aria-hidden="true"
          />

          {isExpanded && <span className="truncate flex-1 text-left">{item.label}</span>}

          {badge !== undefined && badge > 0 && (
            <span
              className={`${
                !isExpanded
                  ? 'absolute top-1.5 right-1.5 min-w-[16px] h-[16px] text-[9px]'
                  : 'min-w-[20px] h-[20px] text-[11px]'
              } rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 font-semibold tabular-nums flex items-center justify-center px-1.5`}
              aria-label={`${badge} pendientes`}
            >
              {badge > 99 ? '99+' : badge}
            </span>
          )}

          {alert && (
            <span
              className={`absolute top-2 right-2 w-2 h-2 rounded-full ring-2 ring-[var(--ms-surface)] ${ATTENTION_DOT_CLASS[alert]}`}
              aria-hidden="true"
            />
          )}
        </button>

        {/* Sub-rutas discretas de Seguros cuando está activo y expandido (sin cajitas apiladas) */}
        {item.id === 'aseguradoras' && isActive && isExpanded && segurosSubItems.length > 0 && (
          <div className="ml-5 pl-2.5 border-l border-[var(--ms-border)] space-y-0.5 py-0.5">
            {segurosSubItems.map((st) => {
              const SubIcon =
                st.id === 'cobranza'
                  ? Wallet
                  : st.id === 'tarifario'
                    ? DollarSign
                    : st.id === 'plantillas'
                      ? FileText
                      : ShieldCheck;
              const subActive = activeSegurosTab === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    onSectionChange('aseguradoras');
                    onSegurosTabChange?.(st.id);
                    if (isMobileMode) closeMobileDrawer();
                  }}
                  aria-current={subActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs min-h-[44px] lg:min-h-[38px] transition cursor-pointer ${FOCUS_RING} ${
                    subActive
                      ? 'font-semibold text-[var(--ms-text)] bg-[var(--ms-surface-alt)]'
                      : 'font-normal text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)]'
                  }`}
                >
                  <SubIcon className="w-3.5 h-3.5 shrink-0 opacity-85" strokeWidth={1.75} aria-hidden="true" />
                  <span className="truncate text-left">{st.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderSidebarBody = (isExpanded: boolean, isMobileMode: boolean) => (
    <div
      className={`h-full flex flex-col select-none bg-[var(--ms-surface)] text-[var(--ms-text)] border-r border-[var(--ms-border)] min-h-0 overflow-hidden transition-[width] duration-200 ease-out ${
        isMobileMode
          ? 'w-[260px] max-w-[85vw] shadow-2xl'
          : isExpanded
            ? 'w-[224px]'
            : 'w-[68px]'
      }`}
      aria-label="Navegación principal de módulos"
    >
      {/* Cabecera: BrandLogo Zero-Box */}
      <div
        className={`flex items-center border-b border-[var(--ms-border)] h-14 min-h-[56px] shrink-0 ${
          isExpanded ? 'justify-between px-3 gap-2' : 'justify-center px-2'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            if (!isExpanded && canSwitchTenant && !isMobileMode) {
              openTenantPopoverFrom(e.currentTarget);
            } else {
              goHomeOrFirst(isMobileMode);
            }
          }}
          className={`flex items-center gap-2 rounded-xl bg-transparent hover:bg-[var(--ms-surface-alt)] transition min-h-[44px] lg:min-h-[40px] cursor-pointer ${FOCUS_RING} ${
            isExpanded ? 'px-1.5 py-1 min-w-0 flex-1 justify-start' : 'p-1.5 justify-center'
          }`}
          aria-label={
            !isExpanded && canSwitchTenant
              ? `${institutionName}: cambiar sede`
              : `${institutionName}: ir a Inicio`
          }
          title={
            !isExpanded && canSwitchTenant
              ? `${institutionShort} · Clic para cambiar sede`
              : `${institutionName} · Ir a Inicio`
          }
        >
          <BrandLogo
            iconOnly={!isExpanded}
            plain
            onDark={isDark}
            className={isExpanded ? 'h-8 max-w-[144px]' : 'h-8 w-8'}
            alt=""
          />
        </button>

        {isMobileMode ? (
          <button
            type="button"
            onClick={closeMobileDrawer}
            className={`p-2 rounded-xl text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] transition min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
            aria-label="Cerrar menú lateral"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        ) : isExpanded ? (
          <button
            type="button"
            onClick={toggleDesktopCollapse}
            className={`p-1.5 rounded-lg text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] transition min-h-[44px] min-w-[44px] lg:min-h-[38px] lg:min-w-[38px] flex items-center justify-center cursor-pointer shrink-0 ${FOCUS_RING}`}
            title="Contraer barra lateral (68px)"
            aria-label="Contraer barra lateral"
            aria-expanded={true}
          >
            <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Navegación principal: Operación / Gestión / Cuenta */}
      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain py-3 px-2 space-y-4 no-scrollbar">
        {/* 1. Operación */}
        {operationItems.length > 0 && (
          <div className="space-y-0.5">
            {isExpanded && (
              <div className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wider text-[var(--ms-muted)]">
                Operación
              </div>
            )}
            {operationItems.map((item) => renderNavItem(item, isExpanded, isMobileMode))}
          </div>
        )}

        {/* 2. Gestión */}
        {managementItems.length > 0 && (
          <div className="space-y-0.5 pt-2 border-t border-[var(--ms-border)]">
            {isExpanded ? (
              <button
                type="button"
                onClick={() => setGestionOpen((v) => !v)}
                className={`w-full flex items-center justify-between px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-lg text-[11px] font-medium uppercase tracking-wider text-[var(--ms-muted)] hover:text-[var(--ms-text)] transition cursor-pointer ${FOCUS_RING}`}
                aria-expanded={isGestionExpanded}
              >
                <span>Gestión</span>
                {isGestionExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
                )}
              </button>
            ) : null}

            {(!isExpanded || isGestionExpanded) &&
              managementItems.map((item) => renderNavItem(item, isExpanded, isMobileMode))}
          </div>
        )}

        {/* 3. Cuenta */}
        {accountItems.length > 0 && (
          <div className="space-y-0.5 pt-2 border-t border-[var(--ms-border)]">
            {isExpanded && (
              <div className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wider text-[var(--ms-muted)]">
                Cuenta
              </div>
            )}
            {accountItems.map((item) => renderNavItem(item, isExpanded, isMobileMode))}
          </div>
        )}
      </nav>

      {/* Pie fijo: ficha de clínica/sede + botón expandir cuando está colapsada */}
      <div className="p-2 border-t border-[var(--ms-border)] space-y-1.5 shrink-0 bg-[var(--ms-surface)]">
        {!isExpanded && !isMobileMode && (
          <button
            type="button"
            onClick={toggleDesktopCollapse}
            className={`w-full min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] transition cursor-pointer ${FOCUS_RING}`}
            title="Expandir barra lateral (224px)"
            aria-label="Expandir barra lateral"
            aria-expanded={false}
          >
            <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        {isExpanded ? (
          canSwitchTenant ? (
            <button
              type="button"
              onClick={(e) => openTenantPopoverFrom(e.currentTarget)}
              className={`w-full flex items-center gap-2.5 p-2.5 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-left transition cursor-pointer min-h-[44px] ${FOCUS_RING}`}
              aria-expanded={tenantMenuOpen}
              aria-haspopup="dialog"
              title="Cambiar de hospital o sede"
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15 dark:border-white/20"
                style={{ backgroundColor: activeTenant.theme.primary }}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-[var(--ms-text)] truncate">
                  {institutionShort}
                </div>
                <div className="text-[11px] text-[var(--ms-muted)] truncate">
                  {institutionLocation || 'Sede activa'}
                </div>
              </div>
              <ChevronsUpDown className="w-3.5 h-3.5 text-[var(--ms-muted)] shrink-0" aria-hidden="true" />
            </button>
          ) : (
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-left min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15 dark:border-white/20"
                style={{ backgroundColor: activeTenant.theme.primary }}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-[var(--ms-text)] truncate">
                  {institutionShort}
                </div>
                <div className="text-[11px] text-[var(--ms-muted)] truncate">
                  {institutionLocation || 'Sede activa'}
                </div>
              </div>
            </div>
          )
        ) : (
          <button
            type="button"
            onClick={(e) => {
              if (canSwitchTenant) openTenantPopoverFrom(e.currentTarget);
            }}
            disabled={!canSwitchTenant}
            className={`w-full min-h-[44px] rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] flex items-center justify-center transition ${
              canSwitchTenant
                ? 'hover:bg-[var(--ms-surface-alt)] cursor-pointer'
                : 'cursor-default opacity-90'
            } ${FOCUS_RING}`}
            title={
              canSwitchTenant
                ? `${institutionShort} · Cambiar sede`
                : `${institutionShort}${institutionLocation ? ` · ${institutionLocation}` : ''}`
            }
            aria-label={canSwitchTenant ? `Cambiar sede (${institutionShort})` : institutionShort}
          >
            <Building2 className="w-4 h-4 text-[var(--ms-muted)]" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Escritorio y Tablet (>= 768px): zona izquierda del shell global */}
      <aside className="hidden md:flex shrink-0 h-full min-h-0" aria-label="Barra lateral de navegación">
        {renderSidebarBody(isExpandedDesktop, false)}
      </aside>

      {/* Móvil (< 768px): Drawer deslizable */}
      <OverlayPortal open={Boolean(mobileOpen)}>
        <div
          className="md:hidden fixed inset-0 z-[120] flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menú lateral de módulos"
        >
          <button
            type="button"
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs transition-opacity"
            aria-label="Cerrar menú lateral"
            onClick={closeMobileDrawer}
          />
          <div
            ref={mobilePanelRef}
            tabIndex={-1}
            className="relative z-10 h-full max-h-[100dvh] flex animate-in slide-in-from-left duration-200"
          >
            {renderSidebarBody(true, true)}
          </div>
        </div>
      </OverlayPortal>

      {/* Popover conmutador de sede / hospital */}
      <OverlayPortal open={tenantMenuOpen && canSwitchTenant}>
        <button
          type="button"
          className="fixed inset-0 z-[130] bg-transparent"
          aria-label="Cerrar selector de sede"
          onClick={closeTenantMenu}
        />
        <div
          ref={tenantPanelRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Marcas y sedes clínicas"
          style={{ left: tenantAnchor.left, bottom: tenantAnchor.bottom }}
          className="fixed z-[135] w-80 max-w-[calc(100vw-1rem)] rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] shadow-2xl p-2.5 space-y-2"
        >
          <div className="px-2.5 py-2 border-b border-[var(--ms-border)] flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ms-muted)] flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-[var(--ms-primary)] dark:text-sky-400" aria-hidden="true" />
              Marcas y sedes
            </span>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[var(--ms-surface-alt)] text-[var(--ms-muted)] border border-[var(--ms-border)]">
              Multi-sede
            </span>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ms-muted)] px-2 flex items-center gap-1">
              <Crown className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
              Mi Marca Propia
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
                      closeTenantMenu();
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-left transition text-xs cursor-pointer min-h-[44px] ${FOCUS_RING} ${
                      isCurrent
                        ? 'bg-[var(--ms-surface-alt)] font-semibold border border-[var(--ms-border)]'
                        : 'hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-black/15 dark:border-white/25"
                        style={{ backgroundColor: t.theme.primary }}
                        aria-hidden="true"
                      />
                      <div className="truncate">
                        <p className="font-medium truncate">{t.name}</p>
                        <p className="text-[11px] text-[var(--ms-muted)] truncate">
                          Plataforma independiente · Datos aislados
                        </p>
                      </div>
                    </div>
                    {isCurrent && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                  </button>
                );
              })}
          </div>

          {fleet.some((t) => !t.isNeutral && t.id !== 'mediswift-flagship') && (
            <div className="pt-1.5 border-t border-[var(--ms-border)] space-y-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ms-muted)] px-2 flex items-center gap-1">
                <Building className="w-3.5 h-3.5" aria-hidden="true" />
                Hospitales y sedes ({fleet.filter((t) => !t.isNeutral && t.id !== 'mediswift-flagship').length})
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
                          closeTenantMenu();
                        }}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-left transition text-xs cursor-pointer min-h-[44px] ${FOCUS_RING} ${
                          isCurrent
                            ? 'bg-[var(--ms-surface-alt)] font-semibold border border-[var(--ms-border)]'
                            : 'hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0 border border-black/15 dark:border-white/25"
                            style={{ backgroundColor: t.theme.primary }}
                            aria-hidden="true"
                          />
                          <div className="truncate">
                            <p className="font-medium truncate">
                              {t.name || appConfig.hospitalDisplayName || BRAND_NAME}
                            </p>
                            <p className="text-[11px] text-[var(--ms-muted)] truncate">
                              {t.location || 'Sede Principal'} · Base segregada
                            </p>
                          </div>
                        </div>
                        {isCurrent && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {allowedSections.includes('ceo_console') && (
            <div className="pt-2 border-t border-[var(--ms-border)]">
              <button
                type="button"
                onClick={() => {
                  onSectionChange('ceo_console');
                  closeTenantMenu();
                }}
                className={`w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-[var(--ms-surface-alt)] hover:opacity-90 border border-[var(--ms-border)] transition cursor-pointer min-h-[44px] ${FOCUS_RING}`}
              >
                <ShieldCheck className="w-4 h-4 text-[var(--ms-primary)] dark:text-sky-400" aria-hidden="true" />
                Consola CEO MediSwift
              </button>
            </div>
          )}
        </div>
      </OverlayPortal>
    </>
  );
}
