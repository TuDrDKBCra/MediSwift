import { MODULOS_HIS } from '../../constants/catalogs';
import { MODULE_ICONS } from '../../constants/icons';
import type { ClinicalTabId } from '../../types/auth';

interface Props {
  activeTab: string;
  allowedTabs: ClinicalTabId[];
  onTabChange: (id: string) => void;
}

export function HisModuleNav({ activeTab, allowedTabs, onTabChange }: Props) {
  const tabs = MODULOS_HIS.filter((t) => allowedTabs.includes(t.id as ClinicalTabId));

  if (!tabs.length) return null;

  return (
    <>
      {/* Escritorio / tablet horizontal */}
      <nav
        className="hidden lg:flex w-52 shrink-0 bg-mdc-navy border-r border-slate-700 flex-col overflow-y-auto"
        role="tablist"
        aria-label="Módulos clínicos"
      >
        <div className="px-4 py-3 border-b border-slate-700">
          <span className="text-[10px] uppercase tracking-widest text-slate-500 font-bold">Módulos</span>
        </div>
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          const Icon = MODULE_ICONS[tab.iconKey];
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              aria-controls={`panel-${tab.id}`}
              onClick={() => onTabChange(tab.id)}
              className={`text-left px-4 py-3 text-sm border-l-[3px] transition min-h-[44px] flex items-center gap-2.5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-mdc-teal ${
                active
                  ? 'border-l-mdc-teal bg-slate-800 text-white font-semibold'
                  : 'border-l-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              {Icon && <Icon className="w-4 h-4 shrink-0 opacity-80" strokeWidth={1.75} />}
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Móvil / tablet vertical — pestañas horizontales */}
      <nav
        className="lg:hidden shrink-0 bg-mdc-navy border-b border-slate-700 overflow-x-auto"
        role="tablist"
        aria-label="Módulos clínicos"
      >
        <div className="flex min-w-max px-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            const Icon = MODULE_ICONS[tab.iconKey];
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                aria-controls={`panel-${tab.id}`}
                onClick={() => onTabChange(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-2.5 text-xs whitespace-nowrap border-b-2 transition min-h-[44px] ${
                  active
                    ? 'border-b-mdc-teal text-white font-semibold'
                    : 'border-b-transparent text-slate-400'
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />}
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}