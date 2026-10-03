import { useCallback, useRef, useState } from 'react';
import { useExclusiveOverlay } from '../../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { OverlayPortal } from '../ui/OverlayPortal';
import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS, ACCOUNT_SECTIONS, sectionAccessibleName } from '../../constants/navigation';
import { MoreHorizontal, X } from '../../constants/icons';
import type { AttentionPriority } from '../../constants/attention';
import { ATTENTION_DOT_CLASS } from '../../constants/attention';
import type { SegurosShortcut, SegurosShortcutTab } from '../../utils/segurosShortcuts';

interface Props {
  activeSection: AppSection;
  allowedSections: AppSection[];
  unreadMessages?: number;
  pharmacyPending?: number;
  sectionAlerts?: Partial<Record<AppSection, AttentionPriority | null>>;
  onSectionChange: (s: AppSection) => void;
  /** Accesos directos a Seguros > Informes / Plantillas (ya filtrados por rol). */
  segurosShortcuts?: SegurosShortcut[];
  activeSegurosTab?: string;
  onSegurosShortcut?: (tab: SegurosShortcutTab) => void;
}

/** Foco de 3 px sobre el azul marino de la barra (el anillo azul del motor no se ve sobre fondo oscuro). */
const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-cyan-300';

/** 4 destinos principales en la barra inferior fija */
const PRIMARY_MOBILE_SECTIONS: AppSection[] = [
  'inicio',
  'urgencias',
  'pacientes',
  'farmacia',
];

/** Módulos clasificados para el panel "Más" */
const TURNO_SECTIONS: AppSection[] = [
  'aseguradoras',
  'comunicacion',
];

const ADMIN_SECTIONS: AppSection[] = [
  'reportes',
  'usuarios',
  'apariencia',
  'configuracion',
];

export function MobileBottomNav({
  activeSection,
  allowedSections,
  unreadMessages = 0,
  pharmacyPending = 0,
  sectionAlerts = {},
  onSectionChange,
  segurosShortcuts = [],
  activeSegurosTab,
  onSegurosShortcut,
}: Props) {
  const [moreOpen, setMoreOpen] = useState(false);
  const closeMore = useCallback(() => setMoreOpen(false), []);
  const morePanelRef = useRef<HTMLDivElement>(null);
  useExclusiveOverlay('mobile-more', moreOpen, closeMore);
  const allSections = [...APP_SECTIONS, ...ACCOUNT_SECTIONS];
  const byId = new Map(allSections.map((s) => [s.id, s]));

  // 4 destinos principales permitidos
  const primary = PRIMARY_MOBILE_SECTIONS
    .map((id) => byId.get(id))
    .filter((s): s is (typeof allSections)[number] => !!s && allowedSections.includes(s.id));

  // Módulos para "Más" agrupados
  const turnoItems = TURNO_SECTIONS
    .map((id) => byId.get(id))
    .filter((s): s is (typeof allSections)[number] => !!s && allowedSections.includes(s.id));

  const adminItems = ADMIN_SECTIONS
    .map((id) => byId.get(id))
    .filter((s): s is (typeof allSections)[number] => !!s && allowedSections.includes(s.id));

  const MORE_HINTS: Partial<Record<AppSection, string>> = {
    aseguradoras: 'Pólizas e informes',
    comunicacion: 'Chat y avisos',
    reportes: 'Indicadores y censo',
    usuarios: 'Personal y accesos',
    apariencia: 'Tema visual',
    configuracion: 'Hospital y catálogos',
  };
  const shortcutItems = onSegurosShortcut ? segurosShortcuts : [];
  const hasMore = turnoItems.length > 0 || adminItems.length > 0 || shortcutItems.length > 0;
  useFocusTrap(moreOpen && hasMore, morePanelRef, { onEscape: closeMore });
  const isMoreActive = [...turnoItems, ...adminItems].some((s) => s.id === activeSection);

  const badgeFor = (id: AppSection) => {
    if (id === 'comunicacion' && unreadMessages > 0) return unreadMessages;
    if (id === 'farmacia' && pharmacyPending > 0) return pharmacyPending;
    return 0;
  };

  const go = (id: AppSection) => {
    onSectionChange(id);
    setMoreOpen(false);
  };

  const goShortcut = (tab: SegurosShortcutTab) => {
    onSegurosShortcut?.(tab);
    setMoreOpen(false);
  };

  return (
    <>
      <OverlayPortal open={moreOpen && hasMore}>
          <button
            type="button"
            className="md:hidden fixed inset-0 z-[41] bg-black/60 backdrop-blur-xs transition-opacity"
            aria-label="Cerrar menú de módulos"
            onClick={closeMore}
          />
          <div
            ref={morePanelRef}
            tabIndex={-1}
            className="md:hidden fixed inset-x-0 z-[45] bg-[#0B2F64] border-t border-slate-700 rounded-t-3xl p-4 shadow-[0_-12px_32px_rgba(0,0,0,0.4)] animate-in slide-in-from-bottom duration-200 max-h-[min(70vh,calc(100dvh-5rem))] flex flex-col min-h-0"
            style={{ bottom: 'calc(3.75rem + env(safe-area-inset-bottom, 0px))' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-more-title"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
              <div>
                <p id="mobile-more-title" className="text-xs font-black uppercase tracking-widest text-cyan-300">
                  Más · módulos del hospital
                </p>
                <p className="text-[11px] text-slate-300">Seguros, chat, reportes y ajustes (lo que no cabe abajo)</p>
              </div>
              <button
                type="button"
                onClick={closeMore}
                className={`p-2 rounded-full text-slate-300 hover:text-white hover:bg-white/10 min-h-[44px] min-w-[44px] flex items-center justify-center ${FOCUS_RING}`}
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-4 pr-1">
              {/* Sección 1: Operación del turno */}
              {turnoItems.length > 0 && (
                <div>
                  <span className="text-[11px] uppercase font-bold tracking-wider text-slate-300 px-1 block mb-1.5">
                    Operación del turno
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {turnoItems.map((s) => {
                      const Icon = s.icon;
                      const active = activeSection === s.id;
                      const count = badgeFor(s.id);
                      const alertPriority = sectionAlerts[s.id] ?? null;

                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => go(s.id)}
                          className={`relative flex items-center gap-2.5 p-3 min-h-[44px] rounded-xl text-left transition ${FOCUS_RING} ${
                            active
                              ? 'bg-blue-600 text-white font-bold shadow-sm ring-1 ring-white/30'
                              : 'bg-white/5 hover:bg-white/10 text-white'
                          }`}
                        >
                          <div className={`p-2 rounded-lg ${active ? 'bg-white/20' : 'bg-white/10'}`}>
                            <Icon className="w-4 h-4" strokeWidth={2} aria-hidden />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-xs font-semibold block truncate leading-tight">
                              {s.label}
                            </span>
                            <span className="text-[10px] text-slate-400 block truncate">
                              {MORE_HINTS[s.id] || 'Abrir módulo'}
                            </span>
                            {count > 0 && (
                              <span className="text-[10px] text-amber-300 font-bold">
                                {count} pendientes
                              </span>
                            )}
                          </div>
                          {alertPriority && (
                            <span
                              className={`w-2 h-2 rounded-full ${ATTENTION_DOT_CLASS[alertPriority]}`}
                              aria-hidden
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Acceso directo a subpestañas de Seguros (solo roles con la sección) */}
              {shortcutItems.length > 0 && (
                <div role="group" aria-label="Seguros: accesos directos">
                  <span className="text-[11px] uppercase font-bold tracking-wider text-slate-300 px-1 block mb-1.5">
                    Seguros
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {shortcutItems.map((sc) => {
                      const active = activeSection === 'aseguradoras' && activeSegurosTab === sc.tab;
                      return (
                        <button
                          key={sc.tab}
                          type="button"
                          onClick={() => goShortcut(sc.tab)}
                          aria-label={sc.label}
                          aria-describedby={`seguros-sc-${sc.tab}-hint`}
                          aria-current={active ? 'page' : undefined}
                          className={`relative flex items-center gap-2.5 p-3 min-h-[44px] rounded-xl text-left transition ${FOCUS_RING} ${
                            active
                              ? 'bg-blue-600 text-white font-bold shadow-sm ring-1 ring-white/30'
                              : 'bg-white/5 hover:bg-white/10 text-white'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <span className="text-xs font-semibold block leading-tight">{sc.label}</span>
                            <span id={`seguros-sc-${sc.tab}-hint`} className="text-[11px] text-slate-300 block leading-tight">{sc.hint}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Sección 2: Administración */}
              {adminItems.length > 0 && (
                <div>
                  <span className="text-[11px] uppercase font-bold tracking-wider text-slate-300 px-1 block mb-1.5">
                    Administración
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {adminItems.map((s) => {
                      const Icon = s.icon;
                      const active = activeSection === s.id;
                      const alertPriority = sectionAlerts[s.id] ?? null;

                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => go(s.id)}
                          className={`relative flex items-center gap-2.5 p-3 min-h-[44px] rounded-xl text-left transition ${FOCUS_RING} ${
                            active
                              ? 'bg-blue-600 text-white font-bold shadow-sm ring-1 ring-white/30'
                              : 'bg-white/5 hover:bg-white/10 text-white'
                          }`}
                        >
                          <div className={`p-2 rounded-lg ${active ? 'bg-white/20' : 'bg-white/10'}`}>
                            <Icon className="w-4 h-4" strokeWidth={2} aria-hidden />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-xs font-semibold block truncate leading-tight">
                              {s.label}
                            </span>
                            <span className="text-[10px] text-slate-400 block truncate">
                              {MORE_HINTS[s.id] || 'Abrir módulo'}
                            </span>
                          </div>
                          {alertPriority && (
                            <span
                              className={`w-2 h-2 rounded-full ${ATTENTION_DOT_CLASS[alertPriority]}`}
                              aria-hidden
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
      </OverlayPortal>

      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0B2F64] border-t border-slate-700 safe-area-bottom shadow-[0_-4px_20px_rgba(0,0,0,0.3)]"
        aria-label="Navegación principal móvil"
      >
        <div className="flex items-stretch px-1">
          {primary.map((s) => {
            const Icon = s.icon;
            const active = activeSection === s.id;
            const count = badgeFor(s.id);
            const alertPriority = sectionAlerts[s.id] ?? null;

            return (
              <button
                key={s.id}
                type="button"
                onClick={() => go(s.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 flex-1 min-w-0 py-2 min-h-[58px] px-1 transition ${FOCUS_RING} ${
                  active
                    ? 'text-cyan-300 bg-white/10 font-bold border-t-2 border-cyan-300 -mt-[1px]'
                    : 'text-slate-200 hover:text-white hover:bg-white/5'
                }`}
                aria-current={active ? 'page' : undefined}
                aria-label={sectionAccessibleName(s)}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                {count > 0 && (
                  <span className="absolute top-1 right-[18%] min-w-[16px] h-4 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black flex items-center justify-center px-1">
                    {count > 9 ? '9+' : count}
                  </span>
                )}
                {alertPriority && (
                  <span
                    className={`absolute top-1 right-[22%] w-2 h-2 rounded-full ${ATTENTION_DOT_CLASS[alertPriority]}`}
                    aria-hidden
                  />
                )}
                <span className="text-[10px] font-semibold leading-tight text-center max-w-full truncate px-0.5">
                  {(s as { shortLabel?: string }).shortLabel ?? s.label}
                </span>
              </button>
            );
          })}

          {hasMore && (
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className={`relative flex flex-col items-center justify-center gap-0.5 flex-1 min-w-0 py-2 min-h-[58px] px-1 transition ${FOCUS_RING} ${
                isMoreActive || moreOpen
                  ? 'text-cyan-300 bg-white/10 font-bold border-t-2 border-cyan-300 -mt-[1px]'
                  : 'text-slate-200 hover:text-white hover:bg-white/5'
              }`}
              aria-expanded={moreOpen}
              aria-label="Más módulos del hospital"
            >
              <MoreHorizontal className="w-5 h-5" strokeWidth={isMoreActive || moreOpen ? 2.25 : 1.75} aria-hidden />
              {(turnoItems.some((s) => badgeFor(s.id) > 0) || [...turnoItems, ...adminItems].some((s) => sectionAlerts[s.id])) && (
                <span className="absolute top-1 right-[18%] w-2 h-2 rounded-full bg-red-500 ring-1 ring-white" aria-hidden />
              )}
              <span className="text-[10px] font-semibold leading-tight">Más</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}

