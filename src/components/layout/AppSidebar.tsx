import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS, PRIMARY_NAV, SECONDARY_NAV } from '../../constants/navigation';
import { MODULOS_SEGUROS, type SegurosSubTab } from '../../constants/catalogs';
import { MODULE_ICONS, ChevronLeft, ChevronRight } from '../../constants/icons';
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

const STORAGE_KEY = 'mediswift_app_sidebar_collapsed';

export function AppSidebar({
  activeSection,
  allowedSections,
  unreadMessages = 0,
  pharmacyPending = 0,
  sectionAlerts = {},
  onSectionChange,
  isDark = true,
  activeTab: _activeTab = 'nota',
  allowedTabs: _allowedTabs = [],
  onTabChange: _onTabChange,
  hasActivePatient: _hasActivePatient = false,
  missingHistoriaClinica: _missingHistoriaClinica = false,
  tabAlerts: _tabAlerts = {},
  activeSegurosTab = 'cobranza',
  onSegurosTabChange,
}: Props) {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved !== null) return saved === 'true';
      return typeof window !== 'undefined' && window.innerWidth < 1200;
    } catch {
      return false;
    }
  });

  const [segurosMenuOpen, setSegurosMenuOpen] = useState(false);
  const [segurosMenuPos, setSegurosMenuPos] = useState({ top: 0, left: 0 });
  const segurosWrapRef = useRef<HTMLDivElement>(null);
  const segurosCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openSegurosMenu = () => {
    if (segurosCloseTimer.current) {
      clearTimeout(segurosCloseTimer.current);
      segurosCloseTimer.current = null;
    }
    const el = segurosWrapRef.current;
    if (el) {
      const r = el.getBoundingClientRect();
      const menuH = 168;
      const top = Math.max(8, Math.min(r.top, window.innerHeight - menuH - 8));
      setSegurosMenuPos({ top, left: r.right + 6 });
    }
    setSegurosMenuOpen(true);
  };

  const scheduleCloseSegurosMenu = () => {
    if (segurosCloseTimer.current) clearTimeout(segurosCloseTimer.current);
    segurosCloseTimer.current = setTimeout(() => setSegurosMenuOpen(false), 160);
  };

  useEffect(() => {
    return () => {
      if (segurosCloseTimer.current) clearTimeout(segurosCloseTimer.current);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(collapsed));
    } catch {}
  }, [collapsed]);

  // Secciones primarias visibles
  const visiblePrimary = APP_SECTIONS.filter(
    (s) => PRIMARY_NAV.includes(s.id) && allowedSections.includes(s.id),
  );

  // Secciones secundarias disponibles para el usuario
  const visibleSecondary = APP_SECTIONS.filter(
    (s) => SECONDARY_NAV.includes(s.id) && allowedSections.includes(s.id),
  );

  return (
    <aside
      className={`hidden md:flex flex-col shrink-0 transition-all duration-200 select-none border-r z-20 min-h-0 self-stretch ${
        isDark
          ? 'bg-[#091728] border-slate-800 text-slate-200'
          : 'bg-[#0e2138] border-slate-700 text-slate-100 shadow-md'
      } ${collapsed ? 'w-16' : 'w-52 lg:w-56'}`}
      aria-label="Navegación principal de módulos"
    >
      {/* Botón toggle de expansión/colapso en la parte superior */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/10 min-h-[44px]">
        {!collapsed && (
          <span className="text-[10px] font-black uppercase tracking-widest text-teal-300 truncate">
            Módulos HIS
          </span>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className={`p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 min-h-[44px] min-w-[44px] flex items-center justify-center ${
            collapsed ? 'mx-auto' : ''
          }`}
          title={collapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
          aria-label={collapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
          aria-expanded={!collapsed}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Lista de módulos principales con scroll si es necesario */}
      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain py-2 px-1.5 space-y-1 no-scrollbar">
        {visiblePrimary.map((s) => {
          const Icon = s.icon;
          const active = activeSection === s.id;
          const badgeCount = s.id === 'farmacia' ? pharmacyPending : s.id === 'comunicacion' ? unreadMessages : 0;
          const hasBadge = badgeCount > 0;
          const alertPriority = sectionAlerts[s.id] ?? null;

          const isSeguros = s.id === 'aseguradoras';

          return (
            <div
              key={s.id}
              ref={isSeguros ? segurosWrapRef : undefined}
              className="space-y-1"
              onMouseEnter={isSeguros ? openSegurosMenu : undefined}
              onMouseLeave={isSeguros ? scheduleCloseSegurosMenu : undefined}
              onFocus={isSeguros ? openSegurosMenu : undefined}
              onBlur={isSeguros ? scheduleCloseSegurosMenu : undefined}
            >
              <button
                type="button"
                onClick={() => onSectionChange(s.id)}
                className={`relative w-full flex items-center gap-3 rounded-xl transition font-semibold text-xs min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 focus-visible:-outline-offset-1 ${
                  collapsed ? 'justify-center px-2 py-2' : 'px-3 py-2'
                } ${
                  active
                    ? 'bg-blue-600 text-white font-black shadow-md border-l-4 border-cyan-400 ring-1 ring-white/20'
                    : 'text-slate-200 hover:text-white hover:bg-white/10'
                }`}
                title={isSeguros ? `${s.label}: Cobranza, Informes, Tarifario` : s.label}
                aria-current={active ? 'page' : undefined}
                aria-label={s.label}
                aria-haspopup={isSeguros ? 'menu' : undefined}
                aria-expanded={isSeguros ? segurosMenuOpen : undefined}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={active ? 2.25 : 1.85} aria-hidden />

                {!collapsed && (
                  <span className="truncate flex-1 text-left">
                    {s.label}
                  </span>
                )}

                {isSeguros && !collapsed && (
                  <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-70" aria-hidden />
                )}

                {hasBadge && (
                  <span
                    className={`${
                      collapsed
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
            {!collapsed && (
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

              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSectionChange(s.id)}
                  className={`relative w-full flex items-center gap-3 rounded-xl transition font-semibold text-xs min-h-[44px] ${
                    collapsed ? 'justify-center px-2 py-2' : 'px-3 py-2'
                  } ${
                    active
                      ? 'bg-blue-600 text-white font-bold shadow-sm ring-1 ring-white/30 border-l-4 border-teal-300'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                  title={s.label}
                  aria-current={active ? 'page' : undefined}
                  aria-label={s.label}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.85} aria-hidden />

                  {!collapsed && (
                    <span className="truncate flex-1 text-left">
                      {s.label}
                    </span>
                  )}

                  {hasBadge && (
                    <span
                      className={`${
                        collapsed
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
              );
            })}
          </div>
        )}
      </nav>

      {segurosMenuOpen &&
        createPortal(
          <div
            role="menu"
            aria-label="Apartados de Seguros"
            className="fixed z-[80] w-52 rounded-xl border border-white/15 bg-[#0b1c30] shadow-2xl py-1.5 px-1"
            style={{ top: segurosMenuPos.top, left: segurosMenuPos.left }}
            onMouseEnter={openSegurosMenu}
            onMouseLeave={scheduleCloseSegurosMenu}
          >
            <p className="px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-sky-300/80">
              Seguros
            </p>
            {MODULOS_SEGUROS.map((st) => {
              const SubIcon = MODULE_ICONS[st.iconKey];
              const isTabActive = activeSection === 'aseguradoras' && activeSegurosTab === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onSectionChange('aseguradoras');
                    onSegurosTabChange?.(st.id);
                    setSegurosMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs min-h-[40px] transition ${
                    isTabActive
                      ? 'bg-sky-500/30 text-sky-100 font-bold'
                      : 'text-slate-200 hover:text-white hover:bg-white/10 font-medium'
                  }`}
                >
                  {SubIcon && <SubIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />}
                  <span className="truncate">{st.label}</span>
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </aside>
  );
}
