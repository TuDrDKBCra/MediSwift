import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS } from '../../constants/navigation';

interface Props {
  activeSection: AppSection;
  allowedSections: AppSection[];
  unreadMessages?: number;
  pharmacyPending?: number;
  onSectionChange: (s: AppSection) => void;
}

/** Orden priorizado para acceso rápido en móvil (urgencias primero). */
const MOBILE_PRIORITY: AppSection[] = [
  'inicio',
  'urgencias',
  'pacientes',
  'farmacia',
  'comunicacion',
  'aseguradoras',
  'reportes',
  'usuarios',
];

export function MobileBottomNav({
  activeSection,
  allowedSections,
  unreadMessages = 0,
  pharmacyPending = 0,
  onSectionChange,
}: Props) {
  const byId = new Map(APP_SECTIONS.map((s) => [s.id, s]));
  const sections = MOBILE_PRIORITY.map((id) => byId.get(id))
    .filter((s): s is (typeof APP_SECTIONS)[number] => !!s && allowedSections.includes(s.id));

  if (sections.length <= 1) return null;

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-mdc-navy border-t border-slate-600 safe-area-bottom shadow-[0_-4px_20px_rgba(0,0,0,0.25)]"
      aria-label="Navegación principal"
    >
      <div className="flex items-stretch overflow-x-auto no-scrollbar px-1">
        {sections.map((s) => {
          const Icon = s.icon;
          const active = activeSection === s.id;
          const badge =
            (s.id === 'comunicacion' && unreadMessages > 0) ||
            (s.id === 'farmacia' && pharmacyPending > 0);
          const badgeCount = s.id === 'farmacia' ? pharmacyPending : unreadMessages;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSectionChange(s.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 flex-1 min-w-[4.25rem] py-2 min-h-[60px] px-1 transition ${
                active ? 'text-mdc-teal bg-white/5' : 'text-slate-100'
              }`}
              aria-current={active ? 'page' : undefined}
              aria-label={s.label}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
              {badge ? (
                <span className="absolute top-1.5 right-2 min-w-[16px] h-4 rounded-full bg-mdc-teal text-mdc-navy text-[9px] font-bold flex items-center justify-center px-1">
                  {badgeCount > 9 ? '9+' : badgeCount}
                </span>
              ) : null}
              <span className="text-[10px] font-semibold leading-tight text-center max-w-full truncate px-0.5">
                {s.shortLabel ?? s.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
