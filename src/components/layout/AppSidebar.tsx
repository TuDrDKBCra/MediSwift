import { useState, useEffect, useMemo } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { AppSection } from '../../constants/navigation';
import { 
  PanelLeftClose,
  PanelLeftOpen,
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
  Home,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import type { ClinicalTabId } from '../../types/auth';
import type { AttentionPriority } from '../../constants/attention';
import { ATTENTION_DOT_CLASS } from '../../constants/attention';
import { MODULOS_SEGUROS, type SegurosSubTab } from '../../constants/catalogs';
import { Wallet, DollarSign, FileText } from 'lucide-react';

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
  activeSegurosTab = 'cobranza',
  onSegurosTabChange,
  segurosTabs = ['cobranza', 'informes', 'tarifario'],
}: Props) {
  const [isExpanded, setIsExpanded] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved !== null) return saved === 'false';
      return false;
    } catch {
      return false;
    }
  });

  const toggleSidebar = () => {
    setIsExpanded((v) => {
      const next = !v;
      try {
        localStorage.setItem(STORAGE_KEY, String(!next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(!isExpanded));
    } catch {}
  }, [isExpanded]);

  // Estado de apertura de grupos secundarios
  const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>(() => ({
    diagnostico: activeSection === 'laboratorio' || activeSection === 'imagenologia',
    gestion: activeSection === 'aseguradoras' || activeSection === 'compras' || activeSection === 'reportes',
  }));

  // Auto-desplegar grupo si la sección activa pertenece a él
  useEffect(() => {
    if (activeSection === 'laboratorio' || activeSection === 'imagenologia') {
      setOpenAccordions((prev) => ({ ...prev, diagnostico: true }));
    } else if (
      activeSection === 'aseguradoras' ||
      activeSection === 'compras' ||
      activeSection === 'reportes'
    ) {
      setOpenAccordions((prev) => ({ ...prev, gestion: true }));
    }
  }, [activeSection]);

  const toggleAccordion = (id: string) => {
    setOpenAccordions((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // 1. VISTAS INDISPENSABLES: ATENCIÓN CLÍNICA DIRECTA
  const clinicalItems = useMemo(() => {
    const items: Array<{
      id: AppSection;
      label: string;
      shortLabel: string;
      icon: LucideIcon;
      badge?: number;
      alert?: AttentionPriority | null;
    }> = [
      {
        id: 'urgencias',
        label: 'Admisión',
        shortLabel: 'Admisión',
        icon: Activity,
        alert: sectionAlerts['urgencias'],
      },
      {
        id: 'pacientes',
        label: 'Pacientes y Camas',
        shortLabel: 'Pacientes',
        icon: Users,
        alert: sectionAlerts['pacientes'],
      },
      {
        id: 'agenda',
        label: 'Agenda Quirúrgica',
        shortLabel: 'Agenda',
        icon: Calendar,
        alert: sectionAlerts['agenda'],
      },
      {
        id: 'farmacia',
        label: 'Farmacia Hospitalaria',
        shortLabel: 'Farmacia',
        icon: Pill,
        badge: pharmacyPending,
        alert: sectionAlerts['farmacia'],
      },
    ];
    return items.filter((it) => allowedSections.includes(it.id));
  }, [allowedSections, pharmacyPending, sectionAlerts]);

  // 2. SERVICIOS DIAGNÓSTICOS / AUXILIARES
  const diagnosticItems = useMemo(() => {
    const items: Array<{
      id: AppSection;
      label: string;
      icon: LucideIcon;
      alert?: AttentionPriority | null;
    }> = [
      {
        id: 'laboratorio',
        label: 'Laboratorio Clínico',
        icon: FlaskConical,
        alert: sectionAlerts['laboratorio'],
      },
      {
        id: 'imagenologia',
        label: 'Imagenología y Rayos X',
        icon: ImageIcon,
        alert: sectionAlerts['imagenologia'],
      },
    ];
    return items.filter((it) => allowedSections.includes(it.id));
  }, [allowedSections, sectionAlerts]);

  // 3. GESTIÓN HOSPITALARIA Y OPERACIONES
  const managementItems = useMemo(() => {
    const items: Array<{
      id: AppSection;
      label: string;
      icon: LucideIcon;
      alert?: AttentionPriority | null;
    }> = [
      {
        id: 'aseguradoras',
        label: 'Seguros y Convenios',
        icon: ShieldCheck,
        alert: sectionAlerts['aseguradoras'],
      },
      {
        id: 'compras',
        label: 'Compras y Almacén',
        icon: ShoppingCart,
        alert: sectionAlerts['compras'],
      },
      {
        id: 'reportes',
        label: 'Reportes y Analítica',
        icon: BarChart3,
        alert: sectionAlerts['reportes'],
      },
      {
        id: 'ceo_console',
        label: 'Consola CEO MediSwift',
        icon: ShieldCheck,
      },
    ];
    return items.filter((it) => allowedSections.includes(it.id));
  }, [allowedSections, sectionAlerts]);

  // 4. GENERAL Y SISTEMA
  const generalItems = useMemo(() => {
    const items: Array<{
      id: AppSection;
      label: string;
      shortLabel: string;
      icon: LucideIcon;
      badge?: number;
      alert?: AttentionPriority | null;
    }> = [
      {
        id: 'inicio',
        label: 'Inicio / Resumen',
        shortLabel: 'Inicio',
        icon: Home,
        alert: sectionAlerts['inicio'],
      },
      {
        id: 'comunicacion',
        label: 'Comunicación',
        shortLabel: 'Chat',
        icon: MessageSquare,
        badge: unreadMessages,
        alert: sectionAlerts['comunicacion'],
      },
    ];
    return items.filter((it) => allowedSections.includes(it.id));
  }, [allowedSections, unreadMessages, sectionAlerts]);

  const isDiagnosticActive = diagnosticItems.some((it) => it.id === activeSection);
  const isManagementActive = managementItems.some((it) => it.id === activeSection);

  // Renderizador ergonómico de botón principal (un solo control por acción)
  const renderItemButton = (
    id: AppSection,
    label: string,
    Icon: LucideIcon,
    isActive: boolean,
    badge?: number,
    alert?: AttentionPriority | null,
    isSubItem = false,
  ) => (
    <button
      key={id}
      type="button"
      onClick={() => onSectionChange(id)}
      className={`relative w-full flex items-center transition font-semibold rounded-xl text-xs min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${
        !isExpanded
          ? 'justify-center px-2 py-2'
          : isSubItem
          ? 'pl-7 pr-3 py-2 text-[11px]'
          : 'px-3 py-2'
      } ${
        isActive
          ? 'bg-blue-600 text-white font-black shadow-md border-l-4 border-cyan-400 ring-1 ring-white/20'
          : isSubItem
          ? 'text-slate-300 hover:text-white hover:bg-white/10'
          : 'text-slate-200 hover:text-white hover:bg-white/10'
      }`}
      title={label}
      aria-current={isActive ? 'page' : undefined}
      aria-label={label}
    >
      <Icon
        className={`${isSubItem ? 'w-3.5 h-3.5 opacity-80' : 'w-4 h-4'} shrink-0`}
        strokeWidth={isActive ? 2.25 : 1.85}
        aria-hidden
      />

      {isExpanded && (
        <span className="truncate flex-1 text-left ml-3">
          {label}
        </span>
      )}

      {badge !== undefined && badge > 0 && (
        <span
          className={`${
            !isExpanded
              ? 'absolute top-1.5 right-1.5 min-w-[16px] h-[16px] text-[9px]'
              : 'min-w-[18px] h-[18px] text-[10px]'
          } rounded-full bg-amber-400 text-slate-950 font-black flex items-center justify-center px-1 shadow-xs`}
          aria-label={`${badge} pendientes`}
        >
          {badge > 9 ? '9+' : badge}
        </span>
      )}

      {alert && (
        <span
          className={`absolute top-1 right-1 w-2 h-2 rounded-full ring-2 ring-[#091728] ${ATTENTION_DOT_CLASS[alert]}`}
          aria-hidden
        />
      )}
    </button>
  );

  return (
    <aside
      className={`hidden md:block shrink-0 transition-[width] duration-200 relative z-20 min-h-0 self-stretch ${
        isExpanded ? 'w-52 lg:w-56' : 'w-16'
      }`}
      aria-label="Contenedor de barra lateral"
    >
      <div 
        className={`h-full flex flex-col transition-[width] duration-200 select-none border-r min-h-0 overflow-hidden ${
          isDark
            ? 'bg-[#091728] border-slate-800 text-slate-200'
            : 'bg-[#0e2138] border-slate-700 text-slate-100 shadow-md'
        } ${isExpanded ? 'w-52 lg:w-56' : 'w-16'}`}
        aria-label="Navegación principal de módulos"
      >
        {/* Cabecera con título del HIS y control de colapsar/expandir */}
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/10 min-h-[44px]">
          {isExpanded && (
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)] shrink-0" />
              <span className="text-[10px] font-black uppercase tracking-[0.16em] text-sky-300 truncate">
                Centro de Comando
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={toggleSidebar}
            className={`p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 min-h-[38px] min-w-[38px] flex items-center justify-center cursor-pointer ${
              !isExpanded ? 'mx-auto' : ''
            }`}
            title={isExpanded ? 'Colapsar barra lateral' : 'Expandir barra lateral'}
            aria-label={isExpanded ? 'Colapsar barra lateral' : 'Expandir barra lateral'}
            aria-expanded={isExpanded}
          >
            {isExpanded ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>
        </div>

        {/* Lista ordenada por categorías clínicas y operativas */}
        <nav className="flex-1 min-h-0 overflow-y-auto overscroll-none py-2 px-1.5 space-y-3 no-scrollbar">

          {/* 1. SERVICIOS MÉDICOS (Vistas indispensables de trabajo diario) */}
          {clinicalItems.length > 0 && (
            <div className="space-y-1">
              {isExpanded && (
                <div className="px-2.5 pt-1 pb-0.5 text-[9px] font-black uppercase tracking-wider text-slate-300 select-none">
                  Servicios Médicos
                </div>
              )}
              {clinicalItems.map((s) =>
                renderItemButton(s.id, s.label, s.icon, activeSection === s.id, s.badge, s.alert)
              )}
            </div>
          )}

          {/* Divisor en modo icono */}
          {!isExpanded && <div className="border-t border-white/10 w-8 mx-auto my-1" />}

          {/* 2. SERVICIOS DIAGNÓSTICOS (Laboratorio e Imagenología) */}
          {diagnosticItems.length > 0 && (
            <div className="space-y-1">
              {isExpanded && (
                <div className="px-2.5 pt-1 pb-0.5 text-[9px] font-black uppercase tracking-wider text-slate-400 select-none">
                  Diagnóstico y Apoyo
                </div>
              )}

              {/* Botón principal del grupo */}
              <button
                type="button"
                onClick={() => {
                  if (!isExpanded) {
                    // En modo colapsado abre el primer servicio diagnóstico permitido
                    onSectionChange(diagnosticItems[0].id);
                  } else {
                    toggleAccordion('diagnostico');
                    if (!isDiagnosticActive) {
                      onSectionChange(diagnosticItems[0].id);
                    }
                  }
                }}
                className={`relative w-full flex items-center transition font-semibold rounded-xl text-xs min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${
                  !isExpanded ? 'justify-center px-2 py-2' : 'px-3 py-2'
                } ${
                  isDiagnosticActive
                    ? 'bg-blue-600/90 text-white font-bold ring-1 ring-white/20 shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
                title="Servicios Diagnósticos (Laboratorio / Rayos X)"
                aria-expanded={openAccordions.diagnostico}
              >
                <FlaskConical className="w-4 h-4 shrink-0" strokeWidth={isDiagnosticActive ? 2.25 : 1.85} />
                {isExpanded && (
                  <>
                    <span className="truncate flex-1 text-left ml-3">
                      Diagnóstico
                    </span>
                    {openAccordions.diagnostico ? (
                      <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 opacity-70" />
                    )}
                  </>
                )}
              </button>

              {/* Sub-items desplegados */}
              {isExpanded && openAccordions.diagnostico && (
                <div className="space-y-0.5 pt-0.5 border-l border-white/10 ml-3.5 my-0.5">
                  {diagnosticItems.map((s) =>
                    renderItemButton(s.id, s.label, s.icon, activeSection === s.id, undefined, s.alert, true)
                  )}
                </div>
              )}
            </div>
          )}

          {/* Divisor en modo icono */}
          {!isExpanded && <div className="border-t border-white/10 w-8 mx-auto my-1" />}

          {/* 3. GESTIÓN HOSPITALARIA (Seguros, Compras, Reportes) */}
          {managementItems.length > 0 && (
            <div className="space-y-1">
              {isExpanded && (
                <div className="px-2.5 pt-1 pb-0.5 text-[9px] font-black uppercase tracking-wider text-slate-400 select-none">
                  Gestión Hospitalaria
                </div>
              )}

              {/* Botón principal del grupo */}
              <button
                type="button"
                onClick={() => {
                  if (!isExpanded) {
                    onSectionChange(managementItems[0].id);
                  } else {
                    toggleAccordion('gestion');
                    if (!isManagementActive) {
                      onSectionChange(managementItems[0].id);
                    }
                  }
                }}
                className={`relative w-full flex items-center transition font-semibold rounded-xl text-xs min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${
                  !isExpanded ? 'justify-center px-2 py-2' : 'px-3 py-2'
                } ${
                  isManagementActive
                    ? 'bg-blue-600/90 text-white font-bold ring-1 ring-white/20 shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
                title="Gestión Hospitalaria (Seguros / Compras / Reportes)"
                aria-expanded={openAccordions.gestion}
              >
                <Building2 className="w-4 h-4 shrink-0" strokeWidth={isManagementActive ? 2.25 : 1.85} />
                {isExpanded && (
                  <>
                    <span className="truncate flex-1 text-left ml-3">
                      Gestión
                    </span>
                    {openAccordions.gestion ? (
                      <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 opacity-70" />
                    )}
                  </>
                )}
              </button>

              {/* Sub-items desplegados */}
              {isExpanded && openAccordions.gestion && (
                <div className="space-y-0.5 pt-0.5 border-l border-white/10 ml-3.5 my-0.5">
                  {managementItems.map((s) => (
                    <div key={s.id} className="space-y-0.5">
                      {renderItemButton(s.id, s.label, s.icon, activeSection === s.id, undefined, s.alert, true)}
                      {s.id === 'aseguradoras' && activeSection === 'aseguradoras' && (
                        <div className="space-y-0.5 pl-3 border-l border-cyan-400/30 ml-4 my-0.5">
                          {MODULOS_SEGUROS.filter((st) => segurosTabs.includes(st.id)).map((st) => {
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
                                }}
                                aria-current={subActive ? 'page' : undefined}
                                className={`w-full flex items-center gap-2 pl-4 pr-2.5 py-2 rounded-xl text-[11px] font-semibold transition min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${
                                  subActive
                                    ? 'bg-cyan-500/20 text-cyan-200 font-bold ring-1 ring-cyan-400/40'
                                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                                }`}
                              >
                                <SubIcon className="w-3.5 h-3.5 shrink-0 opacity-90" strokeWidth={subActive ? 2.25 : 1.85} aria-hidden />
                                <span className="truncate text-left">{st.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Divisor en modo icono */}
          {!isExpanded && <div className="border-t border-white/10 w-8 mx-auto my-1" />}

          {/* 4. GENERAL Y SISTEMA (Inicio y Comunicación) */}
          {generalItems.length > 0 && (
            <div className="space-y-1 pt-1">
              {isExpanded && (
                <div className="px-2.5 pt-1 pb-0.5 text-[9px] font-black uppercase tracking-wider text-slate-400 select-none">
                  Sistema
                </div>
              )}
              {generalItems.map((s) =>
                renderItemButton(s.id, s.label, s.icon, activeSection === s.id, s.badge, s.alert)
              )}
            </div>
          )}

        </nav>
      </div>
    </aside>
  );
}
