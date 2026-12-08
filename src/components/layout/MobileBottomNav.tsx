import { useCallback, useRef, useState } from 'react';
import { useExclusiveOverlay } from '../../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useTheme } from '../../contexts/ThemeContext';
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

/** Foco sólido WCAG 1.4.11 adaptado a superficie clara y oscura Obsidian. */
const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-blue-700 dark:focus-visible:outline-sky-300';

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
  const { isDark } = useTheme();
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

  const getActiveStyle = (active: boolean, withTopRule = false): React.CSSProperties | undefined => {
    if (!active) return undefined;
    if (isDark) {
      const darkTint = 'var(--ms-primary-dark, var(--ms-accent, #38BDF8))';
      return {
        backgroundColor: `color-mix(in srgb, ${darkTint} 22%, transparent)`,
        color: 'var(--ms-primary-ink, #E0F2FE)',
        ...(withTopRule ? { borderTopColor: 'var(--ms-primary-ink, #38BDF8)' } : { borderColor: `color-mix(in srgb, ${darkTint} 40%, transparent)` }),
      };
    }
    return {
      backgroundColor: 'var(--ms-brand-soft)',
      color: 'var(--ms-primary-ink, var(--ms-primary))',
      ...(withTopRule ? { borderTopColor: 'var(--ms-primary-ink, var(--ms-primary))' } : { borderColor: 'color-mix(in srgb, var(--ms-primary-ink, var(--ms-primary)) 32%, transparent)' }),
    };
  };

  return (
    <>
      <OverlayPortal open={moreOpen && hasMore}>
        <button
          type="button"
          className="md:hidden fixed inset-0 z-[105] bg-slate-950/55 backdrop-blur-xs transition-opacity"
          aria-label="Cerrar menú de módulos"
          onClick={closeMore}
        />
        <div
          ref={morePanelRef}
          tabIndex={-1}
          className="md:hidden fixed inset-x-0 z-[110] bg-[var(--ms-surface)] text-[var(--ms-text)] border-t border-[var(--ms-border)] rounded-t-3xl p-4 shadow-[0_-12px_32px_rgba(15,23,42,0.14)] dark:shadow-[0_-12px_32px_rgba(0,0,0,0.55)] animate-in slide-in-from-bottom duration-200 max-h-[min(70vh,calc(100dvh-5rem))] flex flex-col min-h-0"
          style={{ bottom: 'calc(3.75rem + env(safe-area-inset-bottom, 0px))' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-more-title"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[var(--ms-border)] mb-3">
            <div>
              <p id="mobile-more-title" className="text-xs font-semibold uppercase tracking-wider text-[var(--ms-text)]">
                Más · módulos del hospital
              </p>
              <p className="text-[11px] text-[var(--ms-muted)] mt-0.5">
                Seguros, chat, reportes y ajustes
              </p>
            </div>
            <button
              type="button"
              onClick={closeMore}
              className={`p-2 rounded-full text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-4 pr-1">
            {/* Sección 1: Operación del turno */}
            {turnoItems.length > 0 && (
              <div>
                <span className="text-[11px] uppercase font-medium tracking-wider text-[var(--ms-muted)] px-1 block mb-1.5">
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
                        style={getActiveStyle(active)}
                        className={`relative flex items-center gap-2.5 p-3 min-h-[44px] rounded-xl border text-left transition cursor-pointer ${FOCUS_RING} ${
                          active
                            ? 'font-semibold'
                            : 'bg-[var(--ms-surface-alt)] border-[var(--ms-border)] hover:opacity-90 text-[var(--ms-text)] font-medium'
                        }`}
                      >
                        <div className={`p-2 rounded-lg shrink-0 ${active ? 'bg-white/60 dark:bg-white/10' : 'bg-[var(--ms-surface)] border border-[var(--ms-border)]'}`}>
                          <Icon className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-medium block truncate leading-tight">
                            {s.label}
                          </span>
                          <span className={`text-[11px] block truncate ${active ? 'opacity-85' : 'text-[var(--ms-muted)]'}`}>
                            {MORE_HINTS[s.id] || 'Abrir módulo'}
                          </span>
                          {count > 0 && (
                            <span className="inline-block mt-0.5 text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 font-semibold tabular-nums">
                              {count} pendientes
                            </span>
                          )}
                        </div>
                        {alertPriority && (
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${ATTENTION_DOT_CLASS[alertPriority]}`}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Acceso directo a subpestañas de Seguros */}
            {shortcutItems.length > 0 && (
              <div role="group" aria-label="Seguros: accesos directos">
                <span className="text-[11px] uppercase font-medium tracking-wider text-[var(--ms-muted)] px-1 block mb-1.5">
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
                        style={getActiveStyle(active)}
                        aria-label={sc.label}
                        aria-describedby={`seguros-sc-${sc.tab}-hint`}
                        aria-current={active ? 'page' : undefined}
                        className={`relative flex items-center gap-2.5 p-3 min-h-[44px] rounded-xl border text-left transition cursor-pointer ${FOCUS_RING} ${
                          active
                            ? 'font-semibold'
                            : 'bg-[var(--ms-surface-alt)] border-[var(--ms-border)] hover:opacity-90 text-[var(--ms-text)] font-medium'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-medium block leading-tight">{sc.label}</span>
                          <span
                            id={`seguros-sc-${sc.tab}-hint`}
                            className={`text-[11px] block leading-tight mt-0.5 ${active ? 'opacity-85' : 'text-[var(--ms-muted)]'}`}
                          >
                            {sc.hint}
                          </span>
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
                <span className="text-[11px] uppercase font-medium tracking-wider text-[var(--ms-muted)] px-1 block mb-1.5">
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
                        style={getActiveStyle(active)}
                        className={`relative flex items-center gap-2.5 p-3 min-h-[44px] rounded-xl border text-left transition cursor-pointer ${FOCUS_RING} ${
                          active
                            ? 'font-semibold'
                            : 'bg-[var(--ms-surface-alt)] border-[var(--ms-border)] hover:opacity-90 text-[var(--ms-text)] font-medium'
                        }`}
                      >
                        <div className={`p-2 rounded-lg shrink-0 ${active ? 'bg-white/60 dark:bg-white/10' : 'bg-[var(--ms-surface)] border border-[var(--ms-border)]'}`}>
                          <Icon className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-medium block truncate leading-tight">
                            {s.label}
                          </span>
                          <span className={`text-[11px] block truncate ${active ? 'opacity-85' : 'text-[var(--ms-muted)]'}`}>
                            {MORE_HINTS[s.id] || 'Abrir módulo'}
                          </span>
                        </div>
                        {alertPriority && (
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${ATTENTION_DOT_CLASS[alertPriority]}`}
                            aria-hidden="true"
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
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--ms-surface)] text-[var(--ms-text)] border-t border-[var(--ms-border)] safe-area-bottom shadow-[0_-4px_20px_rgba(15,23,42,0.06)] dark:shadow-[0_-8px_24px_rgba(0,0,0,0.45)]"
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
                style={getActiveStyle(active, true)}
                className={`relative flex flex-col items-center justify-center gap-0.5 flex-1 min-w-0 py-2 min-h-[58px] px-1 transition cursor-pointer ${FOCUS_RING} ${
                  active
                    ? 'font-semibold border-t-2 -mt-[1px]'
                    : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] font-medium'
                }`}
                aria-current={active ? 'page' : undefined}
                aria-label={sectionAccessibleName(s)}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.15 : 1.75} aria-hidden="true" />
                {count > 0 && (
                  <span className="absolute top-1 right-[18%] min-w-[16px] h-4 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-[10px] font-semibold flex items-center justify-center px-1 tabular-nums">
                    {count > 99 ? '99+' : count}
                  </span>
                )}
                {alertPriority && (
                  <span
                    className={`absolute top-1 right-[22%] w-2 h-2 rounded-full ${ATTENTION_DOT_CLASS[alertPriority]}`}
                    aria-hidden="true"
                  />
                )}
                <span className="text-[11px] leading-tight text-center max-w-full truncate px-0.5">
                  {(s as { shortLabel?: string }).shortLabel ?? s.label}
                </span>
              </button>
            );
          })}

          {hasMore && (
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              style={getActiveStyle(isMoreActive || moreOpen, true)}
              className={`relative flex flex-col items-center justify-center gap-0.5 flex-1 min-w-0 py-2 min-h-[58px] px-1 transition cursor-pointer ${FOCUS_RING} ${
                isMoreActive || moreOpen
                  ? 'font-semibold border-t-2 -mt-[1px]'
                  : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] font-medium'
              }`}
              aria-expanded={moreOpen}
              aria-label="Más módulos del hospital"
            >
              <MoreHorizontal className="w-5 h-5" strokeWidth={isMoreActive || moreOpen ? 2.15 : 1.75} aria-hidden="true" />
              {(turnoItems.some((s) => badgeFor(s.id) > 0) || [...turnoItems, ...adminItems].some((s) => sectionAlerts[s.id])) && (
                <span className="absolute top-1 right-[18%] w-2 h-2 rounded-full bg-red-500 ring-1 ring-[var(--ms-surface)]" aria-hidden="true" />
              )}
              <span className="text-[11px] leading-tight">Más</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
