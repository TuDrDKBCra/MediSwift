import { useRef } from 'react';
import { MODULOS_HIS } from '../../constants/catalogs';
import { MODULE_ICONS } from '../../constants/icons';
import type { ClinicalTabId } from '../../types/auth';
import type { AttentionPriority } from '../../constants/attention';
import { ATTENTION_DOT_CLASS } from '../../constants/attention';

interface Props {
  activeTab: string;
  allowedTabs: ClinicalTabId[];
  onTabChange: (id: string) => void;
  /** Resalta "Nota médica" si falta historia clínica inicial. */
  missingHistoriaClinica?: boolean;
  /** Tira horizontal compacta bajo el paciente. */
  strip?: boolean;
  /** Pills horizontales bajo el contexto del paciente (prototipo UI). */
  pills?: boolean;
  tabAlerts?: Partial<Record<ClinicalTabId, AttentionPriority>>;
}

export function HisModuleNav({
  activeTab,
  allowedTabs,
  onTabChange,
  missingHistoriaClinica,
  tabAlerts,
}: Props) {
  const tabs = MODULOS_HIS.filter((t) =>
    allowedTabs.includes(t.id as ClinicalTabId),
  ) as Array<(typeof MODULOS_HIS)[number]>;
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  // Navegación gestual por deslizamiento (Swipe) en móvil
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      touchStartX.current = e.touches[0].clientX;
      touchStartY.current = e.touches[0].clientY;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const deltaX = touchStartX.current - e.changedTouches[0].clientX;
    const deltaY = touchStartY.current - e.changedTouches[0].clientY;

    // Solo activar si el gesto fue predominantemente horizontal y supera el umbral de 40px
    if (Math.abs(deltaX) > 40 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
      const currentIndex = tabs.findIndex((t) => t.id === activeTab);
      if (currentIndex !== -1) {
        if (deltaX > 0 && currentIndex < tabs.length - 1) {
          // Swipe izquierda -> Siguiente pestaña
          onTabChange(tabs[currentIndex + 1].id);
        } else if (deltaX < 0 && currentIndex > 0) {
          // Swipe derecha -> Pestaña previa
          onTabChange(tabs[currentIndex - 1].id);
        }
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  if (!tabs.length) return null;

  const moveTab = (dir: 1 | -1) => {
    const idx = tabs.findIndex((t) => t.id === activeTab);
    if (idx < 0) return;
    const next = tabs[idx + dir];
    if (next) onTabChange(next.id);
  };

<<<<<<< HEAD
=======
  const groupAccent = (_id: HisModuleGroup) => {
    return 'text-mdc-teal';
  };


  if (pills) {
    return (
      <nav
        className="shrink-0 bg-[#eaf2fa] dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-700 overflow-x-auto"
        role="tablist"
        aria-label="Áreas del expediente del paciente"
      >
        <div className="flex min-w-max gap-1.5 px-3 sm:px-4 py-2">
          {tabs.map((tab, idx) => {
            const active = activeTab === tab.id;
            const Icon = MODULE_ICONS[tab.iconKey];
            const warn = tab.id === 'nota' && missingHistoriaClinica;
            const alertPriority = tabAlerts?.[tab.id as ClinicalTabId] ?? (warn ? 'high' : null);
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`panel-${tab.id}`}
                onClick={() => onTabChange(tab.id)}
                className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold whitespace-nowrap rounded-full transition min-h-[40px] touch-manipulation ${
                  active
                    ? 'bg-white text-[#0B2F64] shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-white dark:ring-slate-600'
                    : warn
                      ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                      : 'bg-transparent text-slate-500 hover:bg-white/70 hover:text-[#0B2F64] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
                title={
                  warn
                    ? 'Falta nota médica inicial / historia clínica'
                    : tab.shortcut
                      ? `${tab.label} (${tab.shortcut})`
                      : undefined
                }
              >
                {Icon && <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" strokeWidth={1.75} />}
                <span>
                  {idx + 1}. {tab.label}
                </span>
                {tab.shortcut && (
                  <kbd className="font-mono font-normal opacity-55 text-[10px] ml-0.5">
                    {tab.shortcut}
                  </kbd>
                )}
                {alertPriority ? (
                  <span
                    className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ring-2 ring-[#eaf2fa] dark:ring-slate-900 ${ATTENTION_DOT_CLASS[alertPriority]}`}
                    aria-hidden
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>
    );
  }

  if (strip) {
    return (
      <nav
        className="shrink-0 bg-mdc-navy border-b border-slate-700 overflow-x-auto"
        role="tablist"
        aria-label="Áreas del expediente del paciente"
      >
        <div className="flex min-w-max px-1">
          {tabs.map((tab) => renderTab(tab, true))}
        </div>
      </nav>
    );
  }

>>>>>>> origin/ux/ui-redesign-responsive
  return (
    <nav
      className="shrink-0 bg-[#0B2F64] border-b border-slate-700/80 select-none shadow-xs"
      role="tablist"
      aria-label="Expediente clínico: signos, historia, solicitudes y notas"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          moveTab(1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          moveTab(-1);
        } else if (e.key === 'Home') {
          e.preventDefault();
          if (tabs[0]) onTabChange(tabs[0].id);
        } else if (e.key === 'End') {
          e.preventDefault();
          const last = tabs[tabs.length - 1];
          if (last) onTabChange(last.id);
        }
      }}
    >
      <div className="flex items-center justify-between px-2 py-1 overflow-x-auto no-scrollbar gap-1 touch-pan-x">
        <div className="flex items-center gap-1.5 min-w-max">
          {tabs.map((mod) => {
            const active = activeTab === mod.id;
            const Icon = MODULE_ICONS[mod.iconKey];
            const warn = mod.id === 'nota' && missingHistoriaClinica;
            const alertPriority = tabAlerts?.[mod.id as ClinicalTabId] ?? (warn ? 'high' : null);
            const name = mod.label;
            const shortcutHint = mod.shortcut ? ` (Atajo: ${mod.shortcut})` : '';

            return (
              <button
                key={mod.id}
                type="button"
                role="tab"
                id={`tab-${mod.id}`}
                aria-selected={active}
                aria-controls={`panel-${mod.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => onTabChange(mod.id)}
                className={`relative flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs whitespace-nowrap transition-all font-bold min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  active
                    ? 'bg-blue-600 text-white shadow-md ring-1 ring-white/30 border-b-2 border-cyan-300'
                    : warn
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40 hover:bg-amber-500/30'
                      : 'text-slate-200 hover:text-white hover:bg-white/10'
                }`}
                title={warn ? 'Falta nota médica inicial / historia clínica' : `${name}${shortcutHint}`}
                aria-label={warn ? `${name}, pendiente de completar` : `${name}${shortcutHint}`}
              >
                {Icon && (
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-300 opacity-90'}`}
                    strokeWidth={active ? 2.25 : 1.8}
                    aria-hidden
                  />
                )}
                <span>{name}</span>

                {/* Atajos 1-5 visibles en escritorio */}
                {mod.shortcut && (
                  <kbd
                    className={`hidden sm:inline-block font-mono font-black text-[10px] px-1.5 py-0.2 rounded border shadow-2xs ${
                      active
                        ? 'bg-black/40 text-cyan-300 border-white/20'
                        : 'bg-black/30 text-slate-300 border-white/10'
                    }`}
                  >
                    {mod.shortcut}
                  </kbd>
                )}

                {/* Alerta de HC pendiente */}
                {warn && (
                  <span className="text-[10px] font-black uppercase bg-amber-400 text-slate-950 px-1 rounded shadow-2xs" aria-hidden>
                    !
                  </span>
                )}

                {/* Punto de prioridad de atención */}
                {alertPriority && !warn && (
                  <span
                    className={`w-2 h-2 rounded-full ring-2 ring-[#0B2F64] ${ATTENTION_DOT_CLASS[alertPriority]}`}
                    aria-hidden
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Indicador sutil de navegación por swipe en móvil */}
        <div className="hidden sm:flex items-center gap-2 pr-2 text-[10px] font-semibold text-slate-400">
          <span>Atajos 1–5 para alternar</span>
        </div>
      </div>
    </nav>
  );
}
