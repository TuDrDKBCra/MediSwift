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
          onTabChange(tabs[currentIndex + 1].id);
        } else if (deltaX < 0 && currentIndex > 0) {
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

  return (
    <nav
      className="shrink-0 bg-[var(--ms-surface)] border-b border-[var(--ms-border)] select-none"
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
      <div className="flex items-center justify-between px-2.5 sm:px-3 lg:px-4 py-1 gap-2 min-w-0">
        <div className="inline-flex items-center gap-1 p-0.5 rounded-full bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] overflow-x-auto no-scrollbar max-w-full touch-pan-x">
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
                className={`relative flex items-center gap-1.5 px-3 py-1 rounded-full text-xs whitespace-nowrap transition min-h-[44px] lg:min-h-[30px] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ms-primary)] dark:focus-visible:outline-sky-300 ${
                  active
                    ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)] font-semibold shadow-xs'
                    : warn
                      ? 'text-amber-800 dark:text-amber-200 bg-amber-500/12 hover:bg-amber-500/20 font-medium'
                      : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface)]/80 font-medium'
                }`}
                title={warn ? 'Falta nota médica inicial / historia clínica' : `${name}${shortcutHint}`}
                aria-label={warn ? `${name}, pendiente de completar` : `${name}${shortcutHint}`}
              >
                {Icon && (
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${active ? 'opacity-100' : 'opacity-80'}`}
                    strokeWidth={active ? 2 : 1.75}
                    aria-hidden
                  />
                )}
                <span>{name}</span>

                {mod.shortcut && (
                  <kbd
                    className={`hidden xl:inline-flex items-center justify-center font-mono text-[10px] px-1.5 py-0.2 rounded border ${
                      active
                        ? 'bg-black/15 border-white/25 text-current'
                        : 'bg-[var(--ms-surface)] border-[var(--ms-border)] text-[var(--ms-muted)]'
                    }`}
                  >
                    {mod.shortcut}
                  </kbd>
                )}

                {warn && (
                  <span
                    className={`text-[10px] font-semibold px-1.5 rounded-full ${
                      active
                        ? 'bg-amber-300 text-slate-950'
                        : 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                    }`}
                    aria-hidden
                  >
                    !
                  </span>
                )}

                {alertPriority && !warn && (
                  <span
                    className={`w-2 h-2 rounded-full ring-2 ring-[var(--ms-surface)] ${ATTENTION_DOT_CLASS[alertPriority]}`}
                    aria-hidden
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="hidden 2xl:flex items-center gap-1.5 text-[11px] font-normal text-[var(--ms-muted)] shrink-0">
          <span>Atajos 1–5</span>
        </div>
      </div>
    </nav>
  );
}
