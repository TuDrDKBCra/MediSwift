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
  tabAlerts?: Partial<Record<ClinicalTabId, AttentionPriority>>;
}

export function HisModuleNav({
  activeTab,
  allowedTabs,
  onTabChange,
  missingHistoriaClinica,
  tabAlerts,
}: Props) {
  const tabs = MODULOS_HIS.filter((t) => allowedTabs.includes(t.id as ClinicalTabId));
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

  return (
    <nav
      className="shrink-0 bg-[#0B2F64] border-b border-slate-700/80 select-none shadow-xs"
      role="tablist"
      aria-label="Pills clínicas del expediente del paciente"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="flex items-center justify-between px-2 py-1 overflow-x-auto no-scrollbar gap-1 touch-pan-x">
        <div className="flex items-center gap-1.5 min-w-max">
          {tabs.map((tab) => {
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
                className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs whitespace-nowrap transition-all font-bold min-h-[38px] ${
                  active
                    ? 'bg-blue-600 text-white shadow-md ring-1 ring-white/30 border-b-2 border-cyan-300 scale-102'
                    : warn
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40 hover:bg-amber-500/30'
                      : 'text-slate-200 hover:text-white hover:bg-white/10'
                }`}
                title={
                  warn
                    ? 'Falta nota médica inicial / historia clínica'
                    : tab.shortcut
                      ? `${tab.label} (Atajo: ${tab.shortcut})`
                      : undefined
                }
              >
                {Icon && (
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-300 opacity-90'}`}
                    strokeWidth={active ? 2.25 : 1.8}
                  />
                )}
                <span>{tab.label}</span>

                {/* Atajos 1-5 visibles en escritorio */}
                {tab.shortcut && (
                  <kbd
                    className={`hidden sm:inline-block font-mono font-black text-[10px] px-1.5 py-0.2 rounded border shadow-2xs ${
                      active
                        ? 'bg-black/40 text-cyan-300 border-white/20'
                        : 'bg-black/30 text-slate-300 border-white/10'
                    }`}
                  >
                    {tab.shortcut}
                  </kbd>
                )}

                {/* Alerta de HC pendiente */}
                {warn && (
                  <span className="text-[10px] font-black uppercase bg-amber-400 text-slate-950 px-1 rounded shadow-2xs">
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
