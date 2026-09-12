import { useState, useEffect } from 'react';
import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS, PRIMARY_NAV, SECONDARY_NAV } from '../../constants/navigation';
import { MODULOS_HIS, MODULOS_SEGUROS, type SegurosSubTab } from '../../constants/catalogs';
import { MODULE_ICONS, ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from '../../constants/icons';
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
  // Navegación clínica integrada en la barra vertical
  activeTab?: string;
  allowedTabs?: ClinicalTabId[];
  onTabChange?: (tab: string) => void;
  hasActivePatient?: boolean;
  missingHistoriaClinica?: boolean;
  tabAlerts?: Partial<Record<ClinicalTabId, AttentionPriority | null>>;
  // Submódulos de Seguros y Finanzas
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
  activeTab = 'nota',
  allowedTabs = [],
  onTabChange,
  hasActivePatient = false,
  missingHistoriaClinica = false,
  tabAlerts = {},
  activeSegurosTab = 'cobranza',
  onSegurosTabChange,
}: Props) {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved !== null) return saved === 'true';
      // En tablets o pantallas medianas (< 1200px), colapsar por defecto para dar espacio al contenido
      return typeof window !== 'undefined' && window.innerWidth < 1200;
    } catch {
      return false;
    }
  });

  // Control colapsable individual para los grupos de submódulos
  const [isUrgenciasOpen, setIsUrgenciasOpen] = useState<boolean>(true);
  const [isSegurosOpen, setIsSegurosOpen] = useState<boolean>(true);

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
      className={`hidden md:flex flex-col shrink-0 transition-all duration-200 select-none border-r z-20 ${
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
          className={`p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${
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
      <nav className="flex-1 overflow-y-auto py-2 px-1.5 space-y-1 no-scrollbar">
        {visiblePrimary.map((s) => {
          const Icon = s.icon;
          const active = activeSection === s.id;
          const badgeCount = s.id === 'farmacia' ? pharmacyPending : s.id === 'comunicacion' ? unreadMessages : 0;
          const hasBadge = badgeCount > 0;
          const alertPriority = sectionAlerts[s.id] ?? null;

          const isUrgencias = s.id === 'urgencias';
          const showClinicalSubtabs = isUrgencias && (active || hasActivePatient) && allowedTabs.length > 0;
          const clinicalTabs = MODULOS_HIS.filter((t) => allowedTabs.includes(t.id as ClinicalTabId));

          return (
            <div key={s.id} className="space-y-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSectionChange(s.id)}
                  className={`relative flex-1 flex items-center gap-3 rounded-xl transition font-semibold text-xs min-h-[42px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 focus-visible:-outline-offset-1 ${
                    collapsed ? 'justify-center px-2 py-2' : 'px-3 py-2'
                  } ${
                    active
                      ? 'bg-blue-600 text-white font-bold shadow-sm ring-1 ring-white/30 border-l-4 border-teal-300'
                      : 'text-slate-200 hover:text-white hover:bg-white/10'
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

                  {/* Badge numérico de pendientes */}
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

                  {/* Punto de alerta de atención médica */}
                  {alertPriority && (
                    <span
                      className={`absolute top-1 right-1 w-2 h-2 rounded-full ring-2 ring-[#091728] ${ATTENTION_DOT_CLASS[alertPriority]}`}
                      aria-hidden
                    />
                  )}
                </button>

                {/* Botón toggle Chevron para submódulos cuando no está colapsado el sidebar */}
                {!collapsed && isUrgencias && showClinicalSubtabs && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsUrgenciasOpen((prev) => !prev);
                    }}
                    className="p-1 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition"
                    title={isUrgenciasOpen ? 'Ocultar expediente médico' : 'Mostrar expediente médico'}
                    aria-label={isUrgenciasOpen ? 'Ocultar expediente médico' : 'Mostrar expediente médico'}
                  >
                    {isUrgenciasOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                )}

                {!collapsed && s.id === 'aseguradoras' && active && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsSegurosOpen((prev) => !prev);
                    }}
                    className="p-1 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition"
                    title={isSegurosOpen ? 'Ocultar apartados de seguros' : 'Mostrar apartados de seguros'}
                    aria-label={isSegurosOpen ? 'Ocultar apartados de seguros' : 'Mostrar apartados de seguros'}
                  >
                    {isSegurosOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>

              {/* Sub-módulos clínicos anidados bajo Urgencias */}
              {showClinicalSubtabs && isUrgenciasOpen && (
                <div
                  className={`${
                    collapsed
                      ? 'flex flex-col items-center py-1 space-y-1 border-l-2 border-teal-500/40 ml-4 pl-1'
                      : 'ml-3 pl-2.5 border-l-2 border-teal-500/40 py-1 space-y-1'
                  }`}
                  role="group"
                  aria-label="Sub-encabezados del expediente clínico"
                >
                  {!collapsed && (
                    <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-wider text-teal-300/80 px-1 py-0.5">
                      <span>Expediente Médico</span>
                    </div>
                  )}
                  {clinicalTabs.map((ct) => {
                    const SubIcon = MODULE_ICONS[ct.iconKey];
                    const isTabActive = active && activeTab === ct.id;
                    const warn = ct.id === 'nota' && missingHistoriaClinica;
                    const subAlert = tabAlerts[ct.id as ClinicalTabId] ?? (warn ? 'high' : null);

                    return (
                      <button
                        key={ct.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!active) onSectionChange('urgencias');
                          onTabChange?.(ct.id);
                        }}
                        className={`relative w-full flex items-center gap-2 rounded-lg text-xs transition min-h-[34px] ${
                          collapsed ? 'justify-center p-1.5' : 'px-2 py-1.5'
                        } ${
                          isTabActive
                            ? 'bg-teal-500/30 text-teal-100 font-bold border-l-4 border-teal-300 shadow-xs'
                            : warn
                              ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40 hover:bg-amber-500/30 font-bold'
                              : 'text-slate-300 hover:text-white hover:bg-white/5 font-medium'
                        }`}
                        title={`${ct.label}${ct.shortcut ? ` (${ct.shortcut})` : ''}${warn ? ' (Falta HC)' : ''}`}
                        aria-current={isTabActive ? 'true' : undefined}
                      >
                        {SubIcon && <SubIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />}

                        {!collapsed && (
                          <span className="truncate flex-1 text-left text-[11px]">
                            {ct.label}
                          </span>
                        )}

                        {!collapsed && ct.shortcut && (
                          <kbd className="text-[9px] font-mono opacity-70 px-1 py-0.5 rounded bg-black/30 border border-white/15 shrink-0">
                            {ct.shortcut}
                          </kbd>
                        )}

                        {warn && (
                          <span
                            className={`text-[9px] font-black uppercase rounded px-1 py-0.2 shrink-0 ${
                              collapsed ? 'absolute top-0 right-0 text-amber-300' : 'bg-amber-400 text-slate-950'
                            }`}
                            title="Falta Nota Médica / Historia Clínica Inicial"
                          >
                            !
                          </span>
                        )}

                        {subAlert && !warn && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full ring-1 ring-slate-900 shrink-0 ${ATTENTION_DOT_CLASS[subAlert]}`}
                            aria-hidden
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Sub-módulos de Seguros anidados bajo Aseguradoras */}
              {s.id === 'aseguradoras' && active && isSegurosOpen && (
                <div
                  className={`${
                    collapsed
                      ? 'flex flex-col items-center py-1 space-y-1 border-l-2 border-sky-500/40 ml-4 pl-1'
                      : 'ml-3 pl-2.5 border-l-2 border-sky-500/40 py-1 space-y-1'
                  }`}
                  role="group"
                  aria-label="Sub-encabezados del módulo de seguros"
                >
                  {!collapsed && (
                    <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-wider text-sky-300/80 px-1 py-0.5">
                      <span>Apartados</span>
                    </div>
                  )}
                  {MODULOS_SEGUROS.map((st) => {
                    const SubIcon = MODULE_ICONS[st.iconKey];
                    const isTabActive = activeSegurosTab === st.id;

                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!active) onSectionChange('aseguradoras');
                          onSegurosTabChange?.(st.id);
                        }}
                        className={`relative w-full flex items-center gap-2 rounded-lg text-xs transition min-h-[34px] ${
                          collapsed ? 'justify-center p-1.5' : 'px-2 py-1.5'
                        } ${
                          isTabActive
                            ? 'bg-sky-500/30 text-sky-100 font-bold border-l-4 border-sky-300 shadow-xs'
                            : 'text-slate-300 hover:text-white hover:bg-white/5 font-medium'
                        }`}
                        title={st.label}
                        aria-current={isTabActive ? 'true' : undefined}
                      >
                        {SubIcon && <SubIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />}

                        {!collapsed && (
                          <span className="truncate flex-1 text-left text-[11px]">
                            {st.label}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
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
                  className={`relative w-full flex items-center gap-3 rounded-xl transition font-semibold text-xs min-h-[42px] ${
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
    </aside>
  );
}
