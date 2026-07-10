import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS } from '../../constants/navigation';

interface Props {
  activeSection: AppSection;
  allowedSections: AppSection[];
  onSectionChange: (s: AppSection) => void;
}

export function MobileBottomNav({ activeSection, allowedSections, onSectionChange }: Props) {
  const sections = APP_SECTIONS.filter((s) => allowedSections.includes(s.id));

  if (sections.length <= 1) return null;

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-mdc-navy border-t border-slate-700 safe-area-bottom"
      aria-label="Navegación principal"
    >
      <div className="flex items-stretch justify-around px-1">
        {sections.map((s) => {
          const Icon = s.icon;
          const active = activeSection === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSectionChange(s.id)}
              className={`flex flex-col items-center justify-center gap-0.5 flex-1 py-2 min-h-[56px] transition ${
                active ? 'text-mdc-teal' : 'text-slate-400'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2 : 1.75} />
              <span className="text-[10px] font-semibold leading-tight">{s.shortLabel ?? s.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}