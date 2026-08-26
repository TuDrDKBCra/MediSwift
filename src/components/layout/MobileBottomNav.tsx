import { useState } from 'react';
import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS } from '../../constants/navigation';
import { MoreHorizontal } from '../../constants/icons';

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
  const [moreOpen, setMoreOpen] = useState(false);
  const byId = new Map(APP_SECTIONS.map((s) => [s.id, s]));
  const sections = MOBILE_PRIORITY.map((id) => byId.get(id)).filter(
    (s): s is (typeof APP_SECTIONS)[number] => !!s && allowedSections.includes(s.id),
  );

  if (sections.length <= 1) return null;

  const overflow = sections.length > 5;
  const primary = overflow ? sections.slice(0, 4) : sections;
  const extra = overflow ? sections.slice(4) : [];
  const extraActive = extra.some((s) => s.id === activeSection);

  const badgeFor = (id: AppSection) => {
    if (id === 'comunicacion' && unreadMessages > 0) return unreadMessages;
    if (id === 'farmacia' && pharmacyPending > 0) return pharmacyPending;
    return 0;
  };

  const go = (id: AppSection) => {
    onSectionChange(id);
    setMoreOpen(false);
  };

  return (
    <>
      {moreOpen && extra.length > 0 && (
        <>
          <button
            type="button"
            className="md:hidden fixed inset-0 z-40 bg-black/40"
            aria-label="Cerrar más módulos"
            onClick={() => setMoreOpen(false)}
          />
          <div
            className="md:hidden fixed inset-x-0 z-50 bg-mdc-navy border-t border-slate-500 rounded-t-2xl px-3 pt-3 shadow-[0_-8px_24px_rgba(0,0,0,0.35)]"
            style={{ bottom: 'calc(3.75rem + env(safe-area-inset-bottom, 0px))' }}
            role="dialog"
            aria-label="Más módulos"
          >
            <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold px-1 mb-2">
              Más módulos
            </p>
            <div className="grid grid-cols-3 gap-2 pb-3">
              {extra.map((s) => {
                const Icon = s.icon;
                const active = activeSection === s.id;
                const count = badgeFor(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => go(s.id)}
                    className={`relative flex flex-col items-center justify-center gap-1 min-h-[64px] rounded-xl px-2 py-2 ${
                      active ? 'bg-white/10 text-mdc-teal' : 'text-slate-100'
                    }`}
                  >
                    <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                    {count > 0 && (
                      <span className="absolute top-1.5 right-3 min-w-[16px] h-4 rounded-full bg-mdc-teal text-mdc-navy text-[9px] font-bold flex items-center justify-center px-1">
                        {count > 9 ? '9+' : count}
                      </span>
                    )}
                    <span className="text-[11px] font-semibold text-center">{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-mdc-navy border-t border-slate-600 safe-area-bottom shadow-[0_-4px_20px_rgba(0,0,0,0.25)]"
        aria-label="Navegación principal"
      >
        <div className="flex items-stretch px-1">
          {primary.map((s) => {
            const Icon = s.icon;
            const active = activeSection === s.id;
            const count = badgeFor(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => go(s.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 flex-1 min-w-0 py-2 min-h-[60px] px-1 transition ${
                  active ? 'text-mdc-teal bg-white/5' : 'text-slate-100'
                }`}
                aria-current={active ? 'page' : undefined}
                aria-label={s.label}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                {count > 0 && (
                  <span className="absolute top-1.5 right-[18%] min-w-[16px] h-4 rounded-full bg-mdc-teal text-mdc-navy text-[9px] font-bold flex items-center justify-center px-1">
                    {count > 9 ? '9+' : count}
                  </span>
                )}
                <span className="text-[10px] font-semibold leading-tight text-center max-w-full truncate px-0.5">
                  {s.shortLabel ?? s.label}
                </span>
              </button>
            );
          })}
          {overflow && (
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className={`relative flex flex-col items-center justify-center gap-0.5 flex-1 min-w-0 py-2 min-h-[60px] px-1 transition ${
                extraActive || moreOpen ? 'text-mdc-teal bg-white/5' : 'text-slate-100'
              }`}
              aria-expanded={moreOpen}
              aria-label="Más módulos"
            >
              <MoreHorizontal className="w-5 h-5" strokeWidth={extraActive || moreOpen ? 2.25 : 1.75} aria-hidden />
              {extra.some((s) => badgeFor(s.id) > 0) && (
                <span className="absolute top-1.5 right-[18%] w-2 h-2 rounded-full bg-mdc-teal" aria-hidden />
              )}
              <span className="text-[10px] font-semibold leading-tight">Más</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
