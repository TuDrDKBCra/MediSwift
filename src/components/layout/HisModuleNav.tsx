import { HIS_MODULE_GROUPS, MODULOS_HIS } from '../../constants/catalogs';
import { MODULE_ICONS } from '../../constants/icons';
import type { ClinicalTabId } from '../../types/auth';
import type { HisModuleGroup } from '../../constants/catalogs';

interface Props {
  activeTab: string;
  allowedTabs: ClinicalTabId[];
  onTabChange: (id: string) => void;
  /** Resalta "Nota médica" si falta historia clínica inicial. */
  missingHistoriaClinica?: boolean;
  /** Tira horizontal compacta (p. ej. al editar HC) en lugar del rail de escritorio. */
  strip?: boolean;
}

export function HisModuleNav({ activeTab, allowedTabs, onTabChange, missingHistoriaClinica, strip }: Props) {
  const tabs = MODULOS_HIS.filter((t) => allowedTabs.includes(t.id as ClinicalTabId));

  if (!tabs.length) return null;

  const byGroup = HIS_MODULE_GROUPS.map((g) => ({
    ...g,
    tabs: tabs.filter((t) => t.group === g.id),
  })).filter((g) => g.tabs.length > 0);

  const renderTab = (tab: (typeof MODULOS_HIS)[number], compact: boolean) => {
    const active = activeTab === tab.id;
    const Icon = MODULE_ICONS[tab.iconKey];
    const warn = tab.id === 'nota' && missingHistoriaClinica;
    const base = compact
      ? `flex items-center gap-1.5 px-3 py-2.5 text-xs whitespace-nowrap border-b-2 transition min-h-[44px] ${
          active
            ? 'border-b-mdc-teal text-white font-semibold'
            : warn
              ? 'border-b-amber-400 text-amber-200 font-semibold'
              : 'border-b-transparent text-slate-300'
        }`
      : `relative text-left px-4 py-3 text-sm border-l-[3px] transition min-h-[44px] flex items-center gap-2.5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-mdc-teal w-full ${
          active
            ? 'border-l-mdc-teal bg-slate-800 text-white font-semibold'
            : warn
              ? 'border-l-amber-400 bg-amber-500/20 text-amber-100 font-semibold animate-pulse'
              : 'border-l-transparent text-slate-300 hover:bg-slate-800/60 hover:text-white'
        }`;

    return (
      <button
        key={tab.id}
        type="button"
        role="tab"
        aria-selected={active}
        aria-controls={`panel-${tab.id}`}
        onClick={() => onTabChange(tab.id)}
        className={base}
        title={
          warn
            ? 'Falta nota médica inicial / historia clínica'
            : tab.id === 'informe'
              ? 'PDF de informe de siniestro (no es historia clínica hospitalaria)'
              : tab.id === 'finanzas'
                ? 'Cobranza y autorizaciones económicas'
                : undefined
        }
      >
        {Icon && <Icon className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0 opacity-80`} strokeWidth={1.75} />}
        <span className="flex-1 text-left">{tab.label}</span>
        {warn &&
          (compact ? (
            <span className="text-amber-300 font-black">!</span>
          ) : (
            <span className="text-[9px] font-black uppercase bg-amber-400 text-mdc-navy px-1.5 py-0.5 rounded">
              Falta HC
            </span>
          ))}
      </button>
    );
  };

  const groupAccent = (id: HisModuleGroup) => {
    if (id === 'clinica') return 'text-mdc-teal';
    if (id === 'cobranza') return 'text-amber-300';
    return 'text-sky-300';
  };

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

  return (
    <>
      {/* Escritorio */}
      <nav
        className="hidden lg:flex w-56 shrink-0 bg-mdc-navy border-r border-slate-700 flex-col overflow-y-auto"
        role="tablist"
        aria-label="Áreas del expediente del paciente"
      >
        <div className="px-4 py-3 border-b border-slate-700">
          <span className="text-[10px] uppercase tracking-widest text-slate-300 font-bold">
            Expediente
          </span>
          <p className="text-[10px] text-slate-500 mt-1 leading-snug">
            Clínica · Cobranza · Informe (separados)
          </p>
        </div>

        {byGroup.map((group) => (
          <div key={group.id} className="border-b border-slate-800/80 pb-1">
            <div className="px-4 pt-3 pb-1">
              <div className={`text-[10px] font-black uppercase tracking-wider ${groupAccent(group.id)}`}>
                {group.label}
              </div>
              <p className="text-[9px] text-slate-500 leading-snug mt-0.5">{group.hint}</p>
            </div>
            {group.tabs.map((tab) => renderTab(tab, false))}
          </div>
        ))}
      </nav>

      {/* Móvil — grupos en filas */}
      <nav
        className="lg:hidden shrink-0 bg-mdc-navy border-b border-slate-700"
        role="tablist"
        aria-label="Áreas del expediente del paciente"
      >
        {byGroup.map((group) => (
          <div key={group.id} className="border-b border-slate-800 last:border-0">
            <div className={`px-3 pt-1.5 text-[9px] font-black uppercase tracking-wider ${groupAccent(group.id)}`}>
              {group.label}
            </div>
            <div className="flex min-w-max overflow-x-auto px-1 pb-0.5">
              {group.tabs.map((tab) => renderTab(tab, true))}
            </div>
          </div>
        ))}
      </nav>
    </>
  );
}
