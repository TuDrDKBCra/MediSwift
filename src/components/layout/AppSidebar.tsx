import { useState, useEffect } from 'react';
import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS, PRIMARY_NAV, SECONDARY_NAV } from '../../constants/navigation';
import { ChevronLeft, ChevronRight } from '../../constants/icons';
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
}: Props) {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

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
          className={`p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition ${
            collapsed ? 'mx-auto' : ''
          }`}
          title={collapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
          aria-label={collapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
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

          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSectionChange(s.id)}
              className={`relative w-full flex items-center gap-3 rounded-xl transition font-semibold text-xs min-h-[42px] ${
                collapsed ? 'justify-center px-2 py-2' : 'px-3 py-2'
              } ${
                active
                  ? 'bg-blue-600 text-white font-bold shadow-sm ring-1 ring-white/30'
                  : 'text-slate-200 hover:text-white hover:bg-white/10'
              }`}
              title={collapsed ? s.label : undefined}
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
                      ? 'bg-blue-600 text-white font-bold shadow-sm ring-1 ring-white/30'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                  title={collapsed ? s.label : undefined}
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
