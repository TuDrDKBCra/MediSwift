import type { Theme } from '../types';
import type { UserRole } from '../types/auth';
import { ROLE_LABELS, getAllowedSections, getAllowedTabs, ROLE_CONFIG_SUMMARY } from '../constants/roleGuide';
import { MODULOS_HIS } from '../constants/catalogs';
import { APP_SECTIONS } from '../constants/navigation';

interface Props {
  theme: Theme;
  currentRole: UserRole;
}

export function RoleAccessMap({ theme, currentRole }: Props) {
  const sections = getAllowedSections(currentRole);
  const tabs = getAllowedTabs(currentRole);

  return (
    <section
      className={`rounded-2xl border p-4 sm:p-5 ${theme.panel}`}
      aria-labelledby="mapa-roles-title"
    >
      <h2 id="mapa-roles-title" className={`text-sm font-bold uppercase tracking-wide mb-2 ${theme.text}`}>
        Mapa de acceso — {ROLE_LABELS[currentRole]}
      </h2>
      <p className={`text-xs mb-3 ${theme.muted}`}>
        Qué puede hacer su perfil en este HIS (referencia rápida para el personal).
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
        <div>
          <p className={`text-[10px] font-bold uppercase mb-1 ${theme.muted}`}>Módulos</p>
          <ul className="flex flex-wrap gap-1.5">
            {sections.map((s) => (
              <li
                key={s}
                className="px-2 py-1 rounded-md bg-mdc-teal/15 text-mdc-blue dark:text-mdc-teal text-xs font-semibold"
              >
                {APP_SECTIONS.find((x) => x.id === s)?.label ?? s}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className={`text-[10px] font-bold uppercase mb-1 ${theme.muted}`}>
            Expediente (clínica · cobranza · informe)
          </p>
          {tabs.length ? (
            <ul className="flex flex-wrap gap-1.5">
              {tabs.map((t) => (
                <li
                  key={t}
                  className="px-2 py-1 rounded-md bg-mdc-blue/10 text-mdc-navy dark:text-slate-100 text-xs font-semibold"
                >
                  {MODULOS_HIS.find((m) => m.id === t)?.label ?? t}
                </li>
              ))}
            </ul>
          ) : (
            <p className={`text-xs ${theme.muted}`}>Acceso operativo sin captura de expediente clínico.</p>
          )}
        </div>
      </div>
      <p className={`text-xs mt-3 ${theme.muted}`}>{ROLE_CONFIG_SUMMARY[currentRole]}</p>
    </section>
  );
}
