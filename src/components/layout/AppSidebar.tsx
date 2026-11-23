import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { AppSection } from '../../constants/navigation';
import {
  Pin,
  PinOff,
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
  Wallet,
  DollarSign,
  FileText,
  X,
} from 'lucide-react';
import type { ClinicalTabId } from '../../types/auth';
import type { AttentionPriority } from '../../constants/attention';
import { ATTENTION_DOT_CLASS } from '../../constants/attention';
import { MODULOS_SEGUROS, type SegurosSubTab } from '../../constants/catalogs';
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

type BranchKey = 'diagnostico' | 'gestion' | 'seguros';

function useDesktopHover() {
  const [canHover, setCanHover] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 768px)');
    const sync = () => setCanHover(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return canHover;
}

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
  mobileOpen = false,
  onCloseMobile,
}: Props) {
  const canHoverDesktop = useDesktopHover();

  // Auto-abatible por defecto: solo permanece fija si el usuario la ancla
  const [isPinned, setIsPinned] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PIN_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [isHovered, setIsHovered] = useState(false);
  const railLeaveTimer = useRef<number | null>(null);

  const isExpandedDesktop = isPinned || isHovered;

  const togglePin = () => {
    setIsPinned((v) => {
      const next = !v;
      try {
        localStorage.setItem(PIN_STORAGE_KEY, String(next));
      } catch {}
      if (!next) setIsHovered(false);
      return next;
    });
  };

  useEffect(() => {
    try {
      localStorage.setItem(PIN_STORAGE_KEY, String(isPinned));
    } catch {}
  }, [isPinned]);

  // Estado de ramas manuales (mobile/click/sección activa) + ramas por hover
  const [openAccordions, setOpenAccordions] = useState<Record<BranchKey, boolean>>(() => ({
    diagnostico: activeSection === 'laboratorio' || activeSection === 'imagenologia',
    gestion: activeSection === 'aseguradoras' || activeSection === 'compras' || activeSection === 'reportes' || activeSection === 'ceo_console',
    seguros: activeSection === 'aseguradoras',
  }));

  const [hoveredBranch, setHoveredBranch] = useState<Record<BranchKey, boolean>>({
    diagnostico: false,
    gestion: false,
    seguros: false,
  });

  const suppressedHoverRef = useRef<Partial<Record<BranchKey, boolean>>>({});
  const branchTimers = useRef<Partial<Record<BranchKey, number>>>({});

  const openBranchHover = (key: BranchKey) => {
    if (!canHoverDesktop) return;
    if (suppressedHoverRef.current[key]) return;
    if (branchTimers.current[key]) {
      window.clearTimeout(branchTimers.current[key]);
    }
    setHoveredBranch((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const closeBranchHover = (key: BranchKey, delayMs = 190) => {
    suppressedHoverRef.current[key] = false;
    if (!canHoverDesktop) return;
    if (branchTimers.current[key]) {
      window.clearTimeout(branchTimers.current[key]);
    }
    branchTimers.current[key] = window.setTimeout(() => {
      setHoveredBranch((prev) => (!prev[key] ? prev : { ...prev, [key]: false }));
    }, delayMs);
  };

  const handleRailEnter = () => {
    if (!canHoverDesktop) return;
    if (railLeaveTimer.current) {
      window.clearTimeout(railLeaveTimer.current);
      railLeaveTimer.current = null;
    }
    setIsHovered(true);
  };

  const handleRailLeave = () => {
    if (!canHoverDesktop) return;
    if (railLeaveTimer.current) window.clearTimeout(railLeaveTimer.current);
    railLeaveTimer.current = window.setTimeout(() => {
      setIsHovered(false);
      setHoveredBranch({ diagnostico: false, gestion: false, seguros: false });
    }, 180);
  };

  // Auto-desplegar grupo si la sección activa pertenece a él
  useEffect(() => {
    if (activeSection === 'laboratorio' || activeSection === 'imagenologia') {
      setOpenAccordions((prev) => ({ ...prev, diagnostico: true }));
    } else if (
      activeSection === 'aseguradoras' ||
      activeSection === 'compras' ||
      activeSection === 'reportes' ||
      activeSection === 'ceo_console'
    ) {
      setOpenAccordions((prev) => ({
        ...prev,
        gestion: true,
        seguros: activeSection === 'aseguradoras' ? true : prev.seguros,
      }));
    }
  }, [activeSection]);

  const toggleAccordion = (id: BranchKey) => {
    const currentlyOpen = openAccordions[id] || hoveredBranch[id];
    if (currentlyOpen) {
      suppressedHoverRef.current[id] = true;
      setOpenAccordions((prev) => ({ ...prev, [id]: false }));
      setHoveredBranch((prev) => ({ ...prev, [id]: false }));
    } else {
      suppressedHoverRef.current[id] = false;
      setOpenAccordions((prev) => ({ ...prev, [id]: true }));
    }
  };

  const closeMobileDrawer = useCallback(() => {
    onCloseMobile?.();
  }, [onCloseMobile]);

  const mobilePanelRef = useRef<HTMLDivElement>(null);
  useExclusiveOverlay('app-sidebar-mobile', Boolean(mobileOpen), closeMobileDrawer);
  useFocusTrap(Boolean(mobileOpen), mobilePanelRef, { onEscape: closeMobileDrawer });

  const clinicalItems = useMemo(() => {
    const items: Array<{
      id: AppSection;
      label: string;
      shortLabel: string;
      icon: LucideIcon;
      badge?: number;
      alert?: AttentionPriority | null;
    }> = [
      { id: 'urgencias', label: 'Admisión', shortLabel: 'Admisión', icon: Activity, alert: sectionAlerts['urgencias'] },
      { id: 'pacientes', label: 'Pacientes y Camas', shortLabel: 'Pacientes', icon: Users, alert: sectionAlerts['pacientes'] },
      { id: 'agenda', label: 'Agenda Quirúrgica', shortLabel: 'Agenda', icon: Calendar, alert: sectionAlerts['agenda'] },
      { id: 'farmacia', label: 'Farmacia Hospitalaria', shortLabel: 'Farmacia', icon: Pill, badge: pharmacyPending, alert: sectionAlerts['farmacia'] },
    ];
    return items.filter((it) => allowedSections.includes(it.id));
  }, [allowedSections, pharmacyPending, sectionAlerts]);

  const diagnosticItems = useMemo(() => {
    const items: Array<{
      id: AppSection;
      label: string;
      icon: LucideIcon;
      alert?: AttentionPriority | null;
    }> = [
      { id: 'laboratorio', label: 'Laboratorio Clínico', icon: FlaskConical, alert: sectionAlerts['laboratorio'] },
      { id: 'imagenologia', label: 'Imagenología y Rayos X', icon: ImageIcon, alert: sectionAlerts['imagenologia'] },
    ];
    return items.filter((it) => allowedSections.includes(it.id));
  }, [allowedSections, sectionAlerts]);

  const managementItems = useMemo(() => {
    const items: Array<{
      id: AppSection;
      label: string;
      icon: LucideIcon;
      alert?: AttentionPriority | null;
    }> = [
      { id: 'aseguradoras', label: 'Seguros y Convenios', icon: ShieldCheck, alert: sectionAlerts['aseguradoras'] },
      { id: 'compras', label: 'Compras y Almacén', icon: ShoppingCart, alert: sectionAlerts['compras'] },
      { id: 'reportes', label: 'Reportes y Analítica', icon: BarChart3, alert: sectionAlerts['reportes'] },
      { id: 'ceo_console', label: 'Consola CEO MediSwift', icon: ShieldCheck },
    ];
    return items.filter((it) => allowedSections.includes(it.id));
  }, [allowedSections, sectionAlerts]);

  const generalItems = useMemo(() => {
    const items: Array<{
      id: AppSection;
      label: string;
      shortLabel: string;
      icon: LucideIcon;
      badge?: number;
      alert?: AttentionPriority | null;
    }> = [
      { id: 'inicio', label: 'Inicio / Resumen', shortLabel: 'Inicio', icon: Home, alert: sectionAlerts['inicio'] },
      { id: 'comunicacion', label: 'Comunicación', shortLabel: 'Chat', icon: MessageSquare, badge: unreadMessages, alert: sectionAlerts['comunicacion'] },
    ];
    return items.filter((it) => allowedSections.includes(it.id));
  }, [allowedSections, unreadMessages, sectionAlerts]);

  const isDiagnosticActive = diagnosticItems.some((it) => it.id === activeSection);
  const isManagementActive = managementItems.some((it) => it.id === activeSection);

  const isDiagBranchOpen = openAccordions.diagnostico || hoveredBranch.diagnostico;
  const isGestionBranchOpen = openAccordions.gestion || hoveredBranch.gestion || hoveredBranch.seguros;
  const isSegurosBranchOpen = openAccordions.seguros || hoveredBranch.seguros;

  const navigateAndClose = (section: AppSection, isMobileMode: boolean) => {
    onSectionChange(section);
    if (isMobileMode) closeMobileDrawer();
  };

  const renderItemButton = (
    id: AppSection,
    label: string,
    Icon: LucideIcon,
    isActive: boolean,
    isExpanded: boolean,
    isMobileMode: boolean,
    badge?: number,
    alert?: AttentionPriority | null,
    isSubItem = false,
  ) => (
    <button
      key={id}
      type="button"
      onClick={() => navigateAndClose(id, isMobileMode)}
      className={`relative w-full flex items-center transition font-semibold rounded-xl text-xs min-h-[42px] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${
        !isExpanded
          ? 'justify-center px-2 py-2'
          : isSubItem
          ? 'pl-5 pr-3 py-2 text-[11px]'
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
        className={`${isSubItem ? 'w-3.5 h-3.5 opacity-85' : 'w-4 h-4'} shrink-0`}
        strokeWidth={isActive ? 2.25 : 1.85}
        aria-hidden
      />

      {isExpanded && <span className="truncate flex-1 text-left ml-3">{label}</span>}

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

  const renderSidebarBody = (isExpanded: boolean, isMobileMode: boolean) => (
    <div
      className={`h-full flex flex-col select-none border-r min-h-0 overflow-hidden transition-all duration-200 ease-out ${
        isDark
          ? 'bg-[#091728] border-slate-800 text-slate-200'
          : 'bg-[#0e2138] border-slate-700 text-slate-100 shadow-md'
      } ${
        isMobileMode
          ? 'w-72 max-w-[86vw] shadow-2xl'
          : isExpanded
          ? 'w-60 shadow-2xl'
          : 'w-16'
      }`}
      aria-label="Navegación principal de módulos"
    >
      {/* Cabecera */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/10 min-h-[44px] shrink-0">
        {isExpanded && (
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)] shrink-0" />
            <span className="text-[10px] font-black uppercase tracking-[0.16em] text-sky-300 truncate">
              Centro de Comando
            </span>
          </div>
        )}
        {isMobileMode ? (
          <button
            type="button"
            onClick={closeMobileDrawer}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
            aria-label="Cerrar menú lateral"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={togglePin}
            className={`p-1.5 rounded-lg hover:bg-white/10 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 min-h-[38px] min-w-[38px] flex items-center justify-center cursor-pointer ${
              isPinned ? 'text-cyan-300 bg-white/10' : 'text-slate-300 hover:text-white'
            } ${!isExpanded ? 'mx-auto' : ''}`}
            title={isPinned ? 'Desanclar menú (modo abatible al pasar el cursor)' : 'Anclar menú lateral fijo'}
            aria-label={isPinned ? 'Desanclar menú lateral' : 'Anclar menú lateral fijo'}
            aria-pressed={isPinned}
          >
            {isPinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Navegación ordenada con ramificación por hover / tap */}
      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain py-2 px-1.5 space-y-3 no-scrollbar">
        {/* 1. SERVICIOS MÉDICOS */}
        {clinicalItems.length > 0 && (
          <div className="space-y-1">
            {isExpanded && (
              <div className="px-2.5 pt-1 pb-0.5 text-[9px] font-black uppercase tracking-wider text-slate-300 select-none">
                Servicios Médicos
              </div>
            )}
            {clinicalItems.map((s) =>
              renderItemButton(s.id, s.label, s.icon, activeSection === s.id, isExpanded, isMobileMode, s.badge, s.alert),
            )}
          </div>
        )}

        {!isExpanded && <div className="border-t border-white/10 w-8 mx-auto my-1" />}

        {/* 2. SERVICIOS DIAGNÓSTICOS (rama al pasar el cursor o tocar) */}
        {diagnosticItems.length > 0 && (
          <div
            className="space-y-1"
            onMouseEnter={() => openBranchHover('diagnostico')}
            onMouseLeave={() => closeBranchHover('diagnostico')}
            onFocus={() => openBranchHover('diagnostico')}
          >
            {isExpanded && (
              <div className="px-2.5 pt-1 pb-0.5 text-[9px] font-black uppercase tracking-wider text-slate-400 select-none">
                Diagnóstico y Apoyo
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                if (!isExpanded) {
                  navigateAndClose(diagnosticItems[0].id, isMobileMode);
                } else {
                  toggleAccordion('diagnostico');
                  if (!isDiagnosticActive && !isMobileMode) {
                    onSectionChange(diagnosticItems[0].id);
                  }
                }
              }}
              className={`relative w-full flex items-center transition font-semibold rounded-xl text-xs min-h-[42px] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${
                !isExpanded ? 'justify-center px-2 py-2' : 'px-3 py-2'
              } ${
                isDiagnosticActive
                  ? 'bg-blue-600/90 text-white font-bold ring-1 ring-white/20 shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
              title="Servicios Diagnósticos (Laboratorio / Rayos X)"
              aria-expanded={isDiagBranchOpen}
            >
              <FlaskConical className="w-4 h-4 shrink-0" strokeWidth={isDiagnosticActive ? 2.25 : 1.85} />
              {isExpanded && (
                <>
                  <span className="truncate flex-1 text-left ml-3">Diagnóstico</span>
                  {isDiagBranchOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 opacity-80 transition-transform" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 opacity-70 transition-transform" />
                  )}
                </>
              )}
            </button>

            {isExpanded && (
              <div
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                  isDiagBranchOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="overflow-hidden min-h-0">
                  <div className="space-y-0.5 pt-0.5 border-l border-white/15 ml-3.5 my-0.5 pl-1">
                    {diagnosticItems.map((s) =>
                      renderItemButton(s.id, s.label, s.icon, activeSection === s.id, true, isMobileMode, undefined, s.alert, true),
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {!isExpanded && <div className="border-t border-white/10 w-8 mx-auto my-1" />}

        {/* 3. GESTIÓN HOSPITALARIA (con rama anidada de Seguros) */}
        {managementItems.length > 0 && (
          <div
            className="space-y-1"
            onMouseEnter={() => openBranchHover('gestion')}
            onMouseLeave={() => closeBranchHover('gestion')}
            onFocus={() => openBranchHover('gestion')}
          >
            {isExpanded && (
              <div className="px-2.5 pt-1 pb-0.5 text-[9px] font-black uppercase tracking-wider text-slate-400 select-none">
                Gestión Hospitalaria
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                if (!isExpanded) {
                  navigateAndClose(managementItems[0].id, isMobileMode);
                } else {
                  toggleAccordion('gestion');
                  if (!isManagementActive && !isMobileMode) {
                    onSectionChange(managementItems[0].id);
                  }
                }
              }}
              className={`relative w-full flex items-center transition font-semibold rounded-xl text-xs min-h-[42px] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${
                !isExpanded ? 'justify-center px-2 py-2' : 'px-3 py-2'
              } ${
                isManagementActive
                  ? 'bg-blue-600/90 text-white font-bold ring-1 ring-white/20 shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
              title="Gestión Hospitalaria (Seguros / Compras / Reportes)"
              aria-expanded={isGestionBranchOpen}
            >
              <Building2 className="w-4 h-4 shrink-0" strokeWidth={isManagementActive ? 2.25 : 1.85} />
              {isExpanded && (
                <>
                  <span className="truncate flex-1 text-left ml-3">Gestión</span>
                  {isGestionBranchOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 opacity-80 transition-transform" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 opacity-70 transition-transform" />
                  )}
                </>
              )}
            </button>

            {isExpanded && (
              <div
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                  isGestionBranchOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="overflow-hidden min-h-0">
                  <div className="space-y-0.5 pt-0.5 border-l border-white/15 ml-3.5 my-0.5 pl-1">
                    {managementItems.map((s) =>
                      s.id === 'aseguradoras' ? (
                        <div
                          key={s.id}
                          className="space-y-0.5"
                          onMouseEnter={() => {
                            openBranchHover('gestion');
                            openBranchHover('seguros');
                          }}
                          onMouseLeave={() => closeBranchHover('seguros')}
                          onFocus={() => {
                            openBranchHover('gestion');
                            openBranchHover('seguros');
                          }}
                        >
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (isMobileMode && !isSegurosBranchOpen) {
                                  toggleAccordion('seguros');
                                } else {
                                  navigateAndClose('aseguradoras', isMobileMode);
                                }
                              }}
                              className={`relative flex-1 flex items-center transition font-semibold rounded-xl text-[11px] min-h-[40px] pl-4 pr-2 py-2 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${
                                activeSection === 'aseguradoras'
                                  ? 'bg-blue-600 text-white font-black shadow-md border-l-4 border-cyan-400 ring-1 ring-white/20'
                                  : 'text-slate-300 hover:text-white hover:bg-white/10'
                              }`}
                              title={s.label}
                              aria-current={activeSection === 'aseguradoras' ? 'page' : undefined}
                            >
                              <ShieldCheck className="w-3.5 h-3.5 shrink-0 opacity-85" aria-hidden />
                              <span className="truncate flex-1 text-left ml-2.5">{s.label}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleAccordion('seguros')}
                              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 min-h-[36px] min-w-[30px] flex items-center justify-center cursor-pointer"
                              aria-label="Subopciones de Seguros"
                              aria-expanded={isSegurosBranchOpen}
                            >
                              {isSegurosBranchOpen ? (
                                <ChevronDown className="w-3.5 h-3.5 opacity-80" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 opacity-70" />
                              )}
                            </button>
                          </div>

                          <div
                            className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                              isSegurosBranchOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                            }`}
                          >
                            <div className="overflow-hidden min-h-0">
                              <div className="space-y-0.5 pl-2.5 border-l border-cyan-400/35 ml-3.5 my-0.5">
                                {MODULOS_SEGUROS.filter((st) => segurosTabs.includes(st.id)).map((st) => {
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
                                      onClick={() => {
                                        onSectionChange('aseguradoras');
                                        onSegurosTabChange?.(st.id);
                                        if (isMobileMode) closeMobileDrawer();
                                      }}
                                      aria-current={subActive ? 'page' : undefined}
                                      className={`w-full flex items-center gap-2 pl-3 pr-2 py-2 rounded-xl text-[11px] font-semibold transition min-h-[38px] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${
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
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div key={s.id}>
                          {renderItemButton(s.id, s.label, s.icon, activeSection === s.id, true, isMobileMode, undefined, s.alert, true)}
                        </div>
                      ),
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {!isExpanded && <div className="border-t border-white/10 w-8 mx-auto my-1" />}

        {/* 4. GENERAL Y SISTEMA */}
        {generalItems.length > 0 && (
          <div className="space-y-1 pt-1">
            {isExpanded && (
              <div className="px-2.5 pt-1 pb-0.5 text-[9px] font-black uppercase tracking-wider text-slate-400 select-none">
                Sistema
              </div>
            )}
            {generalItems.map((s) =>
              renderItemButton(s.id, s.label, s.icon, activeSection === s.id, isExpanded, isMobileMode, s.badge, s.alert),
            )}
          </div>
        )}
      </nav>
    </div>
  );

  return (
    <>
      {/* Escritorio (md+): abatible automático (colapsado en 64px y se despliega flotante al pasar el cursor) */}
      <aside
        className={`hidden md:block shrink-0 transition-[width] duration-200 relative z-[60] min-h-0 self-stretch ${
          isPinned ? 'w-60' : 'w-16'
        }`}
        aria-label="Contenedor de barra lateral"
        onMouseEnter={handleRailEnter}
        onMouseLeave={handleRailLeave}
        onFocus={handleRailEnter}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            handleRailLeave();
          }
        }}
      >
        <div className={isPinned ? 'h-full w-60' : 'absolute inset-y-0 left-0 h-full'}>
          {renderSidebarBody(isExpandedDesktop, false)}
        </div>
      </aside>

      {/* Móvil (< md): Drawer deslizable accesible con ramificaciones táctiles */}
      <OverlayPortal open={Boolean(mobileOpen)}>
        <div className="md:hidden fixed inset-0 z-[120] flex" role="dialog" aria-modal="true" aria-label="Menú lateral de módulos">
          <button
            type="button"
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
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
    </>
  );
}
