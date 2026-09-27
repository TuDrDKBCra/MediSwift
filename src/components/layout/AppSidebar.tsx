import { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { LucideIcon } from 'lucide-react';
import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS, PRIMARY_NAV, SECONDARY_NAV } from '../../constants/navigation';
import { MODULOS_SEGUROS, type SegurosSubTab } from '../../constants/catalogs';
import { MODULE_ICONS } from '../../constants/icons';
import { 
  ChevronLeft,
  Menu, 
  ChevronRight,
  Home,
  Calendar,
  ClipboardList,
  Users,
  Pill,
  ShoppingCart,
  FlaskConical,
  Image,
  Wallet,
  BarChart3,
  UserCog,
  FileText,
  Activity,
  CheckCircle,
  Building2,
  Clock
} from 'lucide-react';
import type { ClinicalTabId } from '../../types/auth';
import type { AttentionPriority } from '../../constants/attention';
import { ATTENTION_DOT_CLASS } from '../../constants/attention';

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
}

interface SubMenuItem {
  id: string;
  label: string;
  icon?: LucideIcon;
  action: () => void;
  isActive?: boolean;
}

const STORAGE_KEY = 'mediswift_app_sidebar_collapsed';

export function AppSidebar({
  activeSection,
  allowedSections,
  unreadMessages = 0,
  pharmacyPending = 0,
  sectionAlerts = {},
  onSectionChange,
  isDark = true,
  activeTab = 'nota',
  allowedTabs: _allowedTabs = [],
  onTabChange,
  hasActivePatient = false,
  missingHistoriaClinica: _missingHistoriaClinica = false,
  tabAlerts: _tabAlerts = {},
  activeSegurosTab = 'cobranza',
  onSegurosTabChange,
}: Props) {
  const [isPinned, setIsPinned] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved !== null) return saved === 'false';
      return false;
    } catch {
      return false;
    }
  });

  const [isHovered, setIsHovered] = useState(false);
  const isExpanded = isPinned || isHovered;

  const togglePin = () => {
    setIsPinned((v) => {
      const next = !v;
      localStorage.setItem(STORAGE_KEY, String(!next));
      return next;
    });
  };

  const [activeFlyout, setActiveFlyout] = useState<AppSection | null>(null);
  const [flyoutPos, setFlyoutPos] = useState({ top: 0, left: 0 });
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const flyoutCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openFlyout = (section: AppSection) => {
    if (flyoutCloseTimer.current) {
      clearTimeout(flyoutCloseTimer.current);
      flyoutCloseTimer.current = null;
    }
    const el = itemRefs.current[section];
    if (el) {
      const r = el.getBoundingClientRect();
      const menuH = 320;
      const top = Math.max(8, Math.min(r.top, window.innerHeight - menuH - 8));
      setFlyoutPos({ top, left: r.right + 6 });
    }
    setActiveFlyout(section);
  };

  const scheduleCloseFlyout = () => {
    if (flyoutCloseTimer.current) clearTimeout(flyoutCloseTimer.current);
    flyoutCloseTimer.current = setTimeout(() => setActiveFlyout(null), 160);
  };

  useEffect(() => {
    return () => {
      if (flyoutCloseTimer.current) clearTimeout(flyoutCloseTimer.current);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(!isPinned));
    } catch {}
  }, [isPinned]);

  // Definición de submenús modulares para cada sección
  const sectionSubmenus = useMemo<Partial<Record<AppSection, { title: string; items: SubMenuItem[] }>>>(() => {
    return {
      inicio: {
        title: 'Inicio y Urgencias',
        items: [
          {
            id: 'split',
            label: 'Censo y Pacientes de Hoy',
            icon: Home,
            action: () => {
              onSectionChange('inicio');
              window.dispatchEvent(new CustomEvent('mediswift:set-home-tab', { detail: 'split' }));
              localStorage.setItem('mediswift_home_tab', 'split');
            },
          },
          {
            id: 'itinerario',
            label: 'Itinerario de Consultas',
            icon: Clock,
            action: () => {
              onSectionChange('inicio');
              window.dispatchEvent(new CustomEvent('mediswift:set-home-tab', { detail: 'itinerario' }));
              localStorage.setItem('mediswift_home_tab', 'itinerario');
            },
          },
          {
            id: 'agenda-home',
            label: 'Agenda Completa',
            icon: Calendar,
            action: () => {
              onSectionChange('inicio');
              window.dispatchEvent(new CustomEvent('mediswift:set-home-tab', { detail: 'agenda' }));
              localStorage.setItem('mediswift_home_tab', 'agenda');
            },
          },
        ],
      },
      agenda: {
        title: 'Agenda Quirúrgica',
        items: [
          {
            id: 'agenda-full',
            label: 'Calendario Mensual',
            icon: Calendar,
            action: () => {
              onSectionChange('agenda');
              window.dispatchEvent(new CustomEvent('mediswift:set-agenda-filter', { detail: 'todas' }));
            },
          },
          {
            id: 'cirugias',
            label: 'Cirugías Programadas',
            icon: Activity,
            action: () => {
              onSectionChange('agenda');
              window.dispatchEvent(new CustomEvent('mediswift:set-agenda-filter', { detail: 'cirugia' }));
            },
          },
          {
            id: 'citas',
            label: 'Citas de Consulta',
            icon: Clock,
            action: () => {
              onSectionChange('agenda');
              window.dispatchEvent(new CustomEvent('mediswift:set-agenda-filter', { detail: 'cita' }));
            },
          },
        ],
      },
      urgencias: {
        title: 'Admisión / Triage',
        items: [
          {
            id: 'censo-camas',
            label: 'Censo Activo de Camas',
            icon: Building2,
            action: () => {
              onSectionChange('pacientes');
              setTimeout(() => window.dispatchEvent(new CustomEvent('mediswift:open-bed-census')), 50);
            },
          },
          {
            id: 'nueva-admision',
            label: 'Nueva Admisión de Paciente',
            icon: Users,
            action: () => {
              onSectionChange('urgencias');
              window.dispatchEvent(new CustomEvent('mediswift:open-new-patient'));
            },
          },
        ],
      },
      pacientes: {
        title: hasActivePatient ? 'Expediente Activo' : 'Expediente / Pacientes',
        items: [
          {
            id: 'pacientes-censo',
            label: 'Censo General de Pacientes',
            icon: Users,
            action: () => onSectionChange('pacientes'),
            isActive: activeSection === 'pacientes',
          },
          {
            id: 'nota',
            label: 'Notas Médicas y Evolución',
            icon: FileText,
            action: () => {
              onSectionChange('urgencias');
              onTabChange?.('nota');
            },
            isActive: activeSection === 'urgencias' && activeTab === 'nota',
          },
          {
            id: 'signos',
            label: 'Signos Vitales',
            icon: Activity,
            action: () => {
              onSectionChange('urgencias');
              onTabChange?.('signos');
            },
            isActive: activeSection === 'urgencias' && activeTab === 'signos',
          },
          {
            id: 'receta',
            label: 'Receta Médica',
            icon: Pill,
            action: () => {
              onSectionChange('urgencias');
              onTabChange?.('receta');
            },
            isActive: activeSection === 'urgencias' && activeTab === 'receta',
          },
          {
            id: 'laboratorio',
            label: 'Laboratorio Clínico',
            icon: FlaskConical,
            action: () => {
              onSectionChange('urgencias');
              onTabChange?.('laboratorio');
            },
            isActive: activeSection === 'urgencias' && activeTab === 'laboratorio',
          },
          {
            id: 'imagenologia',
            label: 'Imagenología y Rayos X',
            icon: Image,
            action: () => {
              onSectionChange('urgencias');
              onTabChange?.('imagenologia');
            },
            isActive: activeSection === 'urgencias' && activeTab === 'imagenologia',
          },
          {
            id: 'interconsultas',
            label: 'Interconsultas',
            icon: Users,
            action: () => {
              onSectionChange('urgencias');
              onTabChange?.('interconsultas');
            },
            isActive: activeSection === 'urgencias' && activeTab === 'interconsultas',
          },
          {
            id: 'resultados',
            label: 'Resultados LIS / PACS',
            icon: CheckCircle,
            action: () => {
              onSectionChange('urgencias');
              onTabChange?.('resultados');
            },
            isActive: activeSection === 'urgencias' && activeTab === 'resultados',
          },
          {
            id: 'historia',
            label: 'Historia Clínica (NOM-004)',
            icon: ClipboardList,
            action: () => {
              onSectionChange('urgencias');
              onTabChange?.('historia');
            },
            isActive: activeSection === 'urgencias' && activeTab === 'historia',
          },
          {
            id: 'consentimiento',
            label: 'Consentimientos Informados',
            icon: FileText,
            action: () => {
              onSectionChange('urgencias');
              onTabChange?.('consentimiento');
            },
            isActive: activeSection === 'urgencias' && activeTab === 'consentimiento',
          },
        ],
      },
      farmacia: {
        title: 'Farmacia Hospitalaria',
        items: [
          {
            id: 'farmacia-surtido',
            label: 'Surtido de Solicitudes',
            icon: Pill,
            action: () => {
              onSectionChange('farmacia');
              window.dispatchEvent(new CustomEvent('mediswift:set-pharmacy-filter', { detail: 'all' }));
            },
          },
          {
            id: 'farmacia-catalogo',
            label: 'Catálogo e Inventario',
            icon: ClipboardList,
            action: () => {
              onSectionChange('farmacia');
              window.dispatchEvent(new CustomEvent('mediswift:set-pharmacy-filter', { detail: 'all' }));
            },
          },
          {
            id: 'farmacia-lotes',
            label: 'Lotes y Caducidades',
            icon: Clock,
            action: () => {
              onSectionChange('farmacia');
              window.dispatchEvent(new CustomEvent('mediswift:set-pharmacy-filter', { detail: 'near' }));
            },
          },
        ],
      },
      compras: {
        title: 'Compras y Abastecimiento',
        items: [
          {
            id: 'compras-ordenes',
            label: 'Órdenes de Compra',
            icon: ShoppingCart,
            action: () => {
              onSectionChange('compras');
              window.dispatchEvent(new CustomEvent('mediswift:set-purchases-tab', { detail: 'ordenes' }));
            },
          },
          {
            id: 'compras-provs',
            label: 'Directorio de Proveedores',
            icon: Building2,
            action: () => {
              onSectionChange('compras');
              window.dispatchEvent(new CustomEvent('mediswift:set-purchases-tab', { detail: 'proveedores' }));
            },
          },
        ],
      },
      laboratorio: {
        title: 'Laboratorio',
        items: [
          {
            id: 'lab-solicitudes',
            label: 'Solicitudes y Catálogo',
            icon: FlaskConical,
            action: () => onSectionChange('laboratorio'),
          },
        ],
      },
      imagenologia: {
        title: 'Imagenología',
        items: [
          {
            id: 'img-estudios',
            label: 'Estudios y Visor DICOM',
            icon: Image,
            action: () => onSectionChange('imagenologia'),
          },
        ],
      },
      aseguradoras: {
        title: 'Seguros y Convenios',
        items: MODULOS_SEGUROS.map((st) => {
          const SubIcon = MODULE_ICONS[st.iconKey] || Wallet;
          return {
            id: st.id,
            label: st.label,
            icon: SubIcon,
            isActive: activeSection === 'aseguradoras' && activeSegurosTab === st.id,
            action: () => {
              onSectionChange('aseguradoras');
              onSegurosTabChange?.(st.id);
            },
          };
        }),
      },
      reportes: {
        title: 'Reportes y Analítica',
        items: [
          {
            id: 'rep-censo',
            label: 'Censo y Ocupación',
            icon: BarChart3,
            action: () => {
              onSectionChange('reportes');
              window.dispatchEvent(new CustomEvent('mediswift:set-reports-tab', { detail: 'triage' }));
            },
          },
          {
            id: 'rep-cockpit',
            label: 'Dashboard Analítico Ejecutivo',
            icon: Activity,
            action: () => {
              onSectionChange('reportes');
              window.dispatchEvent(new CustomEvent('mediswift:set-reports-tab', { detail: 'cockpit' }));
            },
          },
        ],
      },
      usuarios: {
        title: 'Personal y Usuarios',
        items: [
          {
            id: 'usr-dir',
            label: 'Directorio de Personal Médico',
            icon: Users,
            action: () => onSectionChange('usuarios'),
          },
          {
            id: 'usr-cuentas',
            label: 'Cuentas de Acceso y Roles',
            icon: UserCog,
            action: () => onSectionChange('usuarios'),
          },
        ],
      },
    };
  }, [activeSection, activeTab, activeSegurosTab, hasActivePatient, onSectionChange, onTabChange, onSegurosTabChange]);

  // Secciones primarias visibles
  const visiblePrimary = APP_SECTIONS.filter(
    (s) => PRIMARY_NAV.includes(s.id) && allowedSections.includes(s.id),
  );

  // Secciones secundarias disponibles para el usuario
  const visibleSecondary = APP_SECTIONS.filter(
    (s) => SECONDARY_NAV.includes(s.id) && allowedSections.includes(s.id),
  );

  const activeSubmenuConfig = activeFlyout ? sectionSubmenus[activeFlyout] : null;

  return (
    <aside
      className={`hidden md:block shrink-0 transition-[width] duration-200 relative z-40 min-h-0 self-stretch ${isPinned ? 'w-52 lg:w-56' : 'w-16'}`}
      aria-label="Contenedor de barra lateral"
    >
      <div 
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`absolute top-0 left-0 bottom-0 flex flex-col transition-[width] duration-200 select-none border-r z-50 min-h-0 overflow-hidden ${
          isDark
            ? 'bg-[#091728] border-slate-800 text-slate-200'
            : 'bg-[#0e2138] border-slate-700 text-slate-100 shadow-md'
        } ${isExpanded ? 'w-52 lg:w-56 shadow-2xl' : 'w-16'}`}
        aria-label="Navegación principal de módulos"
      >
      {/* Botón toggle de expansión/colapso en la parte superior */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/10 min-h-[44px]">
        {isExpanded && (
          <span className="text-[10px] font-black uppercase tracking-widest text-teal-300 truncate">
            Módulos HIS
          </span>
        )}
        <button
          type="button"
          onClick={togglePin}
          className={`p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 min-h-[44px] min-w-[44px] flex items-center justify-center ${
            !isExpanded ? 'mx-auto' : ''
          }`}
          title={!isExpanded ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
          aria-label={!isExpanded ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
          aria-expanded={isExpanded}
        >
          <Menu className="w-4 h-4" />
        </button>
      </div>

      {/* Lista de módulos principales con scroll si es necesario */}
      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-none py-2 px-1.5 space-y-1 no-scrollbar">
        {visiblePrimary.map((s) => {
          const Icon = s.icon;
          const active = activeSection === s.id;
          const badgeCount = s.id === 'farmacia' ? pharmacyPending : s.id === 'comunicacion' ? unreadMessages : 0;
          const hasBadge = badgeCount > 0;
          const alertPriority = sectionAlerts[s.id] ?? null;
          const hasSubmenu = Boolean(sectionSubmenus[s.id]);

          return (
            <div
              key={s.id}
              ref={(el) => {
                itemRefs.current[s.id] = el;
              }}
              className="space-y-1"
              onMouseEnter={() => hasSubmenu && openFlyout(s.id)}
              onMouseLeave={() => hasSubmenu && scheduleCloseFlyout()}
              onFocus={() => hasSubmenu && openFlyout(s.id)}
              onBlur={() => hasSubmenu && scheduleCloseFlyout()}
            >
              <button
                type="button"
                onClick={() => onSectionChange(s.id)}
                className={`relative w-full flex items-center gap-3 rounded-xl transition font-semibold text-xs min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 focus-visible:-outline-offset-1 ${
                  !isExpanded ? 'justify-center px-2 py-2' : 'px-3 py-2'
                } ${
                  active
                    ? 'bg-blue-600 text-white font-black shadow-md border-l-4 border-cyan-400 ring-1 ring-white/20'
                    : 'text-slate-200 hover:text-white hover:bg-white/10'
                }`}
                title={s.label}
                aria-current={active ? 'page' : undefined}
                aria-label={s.label}
                aria-haspopup={hasSubmenu ? 'menu' : undefined}
                aria-expanded={hasSubmenu ? activeFlyout === s.id : undefined}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={active ? 2.25 : 1.85} aria-hidden />

                {isExpanded && (
                  <span className="truncate flex-1 text-left">
                    {s.label}
                  </span>
                )}

                {hasSubmenu && isExpanded && (
                  <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-70" aria-hidden />
                )}

                {hasBadge && (
                  <span
                    className={`${
                      !isExpanded
                        ? 'absolute top-1.5 right-1.5 min-w-[16px] h-[16px] text-[9px]'
                        : 'min-w-[18px] h-[18px] text-[10px]'
                    } rounded-full bg-amber-400 text-slate-950 font-black flex items-center justify-center px-1 shadow-xs`}
                    aria-label={`${badgeCount} pendientes`}
                  >
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                )}

                {alertPriority && (
                  <span
                    className={`absolute top-1 right-1 w-2 h-2 rounded-full ring-2 ring-[#091728] ${ATTENTION_DOT_CLASS[alertPriority]}`}
                    aria-hidden
                  />
                )}
              </button>
            </div>
          );
        })}

        {/* Separador de secciones secundarias si existen */}
        {visibleSecondary.length > 0 && (
          <div className="pt-2 mt-2 border-t border-white/10 space-y-1">
            {isExpanded && (
              <div className="px-3 py-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Gestión
              </div>
            )}
            {visibleSecondary.map((s) => {
              const Icon = s.icon;
              const active = activeSection === s.id;
              const badgeCount = s.id === 'comunicacion' ? unreadMessages : 0;
              const hasBadge = badgeCount > 0;
              const alertPriority = sectionAlerts[s.id] ?? null;
              const hasSubmenu = Boolean(sectionSubmenus[s.id]);

              return (
                <div
                  key={s.id}
                  ref={(el) => {
                    itemRefs.current[s.id] = el;
                  }}
                  className="space-y-1"
                  onMouseEnter={() => hasSubmenu && openFlyout(s.id)}
                  onMouseLeave={() => hasSubmenu && scheduleCloseFlyout()}
                  onFocus={() => hasSubmenu && openFlyout(s.id)}
                  onBlur={() => hasSubmenu && scheduleCloseFlyout()}
                >
                  <button
                    type="button"
                    onClick={() => onSectionChange(s.id)}
                    className={`relative w-full flex items-center gap-3 rounded-xl transition font-semibold text-xs min-h-[44px] ${
                      !isExpanded ? 'justify-center px-2 py-2' : 'px-3 py-2'
                    } ${
                      active
                        ? 'bg-blue-600 text-white font-bold shadow-sm ring-1 ring-white/30 border-l-4 border-teal-300'
                        : 'text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                    title={s.label}
                    aria-current={active ? 'page' : undefined}
                    aria-label={s.label}
                    aria-haspopup={hasSubmenu ? 'menu' : undefined}
                    aria-expanded={hasSubmenu ? activeFlyout === s.id : undefined}
                  >
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.85} aria-hidden />

                    {isExpanded && (
                      <span className="truncate flex-1 text-left">
                        {s.label}
                      </span>
                    )}

                    {hasSubmenu && isExpanded && (
                      <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-70" aria-hidden />
                    )}

                    {hasBadge && (
                      <span
                        className={`${
                          !isExpanded
                            ? 'absolute top-1.5 right-1.5 min-w-[16px] h-[16px] text-[9px]'
                            : 'min-w-[18px] h-[18px] text-[10px]'
                        } rounded-full bg-amber-400 text-slate-950 font-black flex items-center justify-center px-1 shadow-xs`}
                        aria-label={`${badgeCount} pendientes`}
                      >
                        {badgeCount > 9 ? '9+' : badgeCount}
                      </span>
                    )}

                    {alertPriority && (
                      <span
                        className={`absolute top-1 right-1 w-2 h-2 rounded-full ring-2 ring-[#091728] ${ATTENTION_DOT_CLASS[alertPriority]}`}
                        aria-hidden
                      />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </nav>

      {/* Flyout Submenú Portal Unificado para todas las secciones */}
      {activeFlyout && activeSubmenuConfig &&
        createPortal(
          <div
            role="menu"
            aria-label={`Submenú de ${activeSubmenuConfig.title}`}
            className="fixed z-[85] w-56 max-h-[calc(100vh-16px)] overflow-y-auto rounded-2xl border border-white/20 bg-[#0b1c30] shadow-2xl py-2 px-1.5 backdrop-blur-md animate-in fade-in zoom-in-95 duration-150 space-y-0.5 no-scrollbar"
            style={{ top: flyoutPos.top, left: flyoutPos.left }}
            onMouseEnter={() => {
              setIsHovered(true);
              if (flyoutCloseTimer.current) {
                clearTimeout(flyoutCloseTimer.current);
                flyoutCloseTimer.current = null;
              }
            }}
            onMouseLeave={() => {
              setIsHovered(false);
              scheduleCloseFlyout();
            }}
          >
            <div className="px-2.5 py-1 mb-1 border-b border-white/10 flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-wider text-teal-300">
                {activeSubmenuConfig.title}
              </p>
              <span className="text-[9px] text-slate-400 font-bold">
                {activeSubmenuConfig.items.length} vistas
              </span>
            </div>
            {activeSubmenuConfig.items.map((it) => {
              const SubIcon = it.icon;
              return (
                <button
                  key={it.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    it.action();
                    setActiveFlyout(null);
                  }}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs min-h-[40px] transition text-left cursor-pointer ${
                    it.isActive
                      ? 'bg-blue-600/35 text-cyan-200 font-bold border border-cyan-400/40 shadow-xs'
                      : 'text-slate-200 hover:text-white hover:bg-white/10 font-medium'
                  }`}
                >
                  {SubIcon && <SubIcon className="w-3.5 h-3.5 shrink-0 opacity-80" strokeWidth={1.8} />}
                  <span className="truncate flex-1">{it.label}</span>
                </button>
              );
            })}
          </div>,
          document.body,
        )}
      </div>
    </aside>
  );
}
