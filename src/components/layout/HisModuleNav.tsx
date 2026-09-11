import { HIS_MODULE_GROUPS, MODULOS_HIS } from '../../constants/catalogs';
import { MODULE_ICONS } from '../../constants/icons';
import type { ClinicalTabId } from '../../types/auth';
import type { HisModuleGroup } from '../../constants/catalogs';
import type { AttentionPriority } from '../../constants/attention';
import { ATTENTION_DOT_CLASS } from '../../constants/attention';

interface Props {
  activeTab: string;
  allowedTabs: ClinicalTabId[];
  onTabChange: (id: string) => void;
  /** Resalta "Nota médica" si falta historia clínica inicial. */
  missingHistoriaClinica?: boolean;
  /** Tira horizontal compacta (p. ej. al editar HC) en lugar del rail de escritorio. */
  strip?: boolean;
  /** Pills horizontales bajo el contexto del paciente (prototipo UI). */
  pills?: boolean;
  tabAlerts?: Partial<Record<ClinicalTabId, AttentionPriority>>;
}

export function HisModuleNav({ activeTab, allowedTabs, onTabChange, missingHistoriaClinica, strip, pills, tabAlerts }: Props) {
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
    const alertPriority = tabAlerts?.[tab.id as ClinicalTabId] ?? (warn ? 'high' : null);
    const base = compact
      ? `relative flex items-center gap-1.5 px-2.5 py-1.5 text-xs whitespace-nowrap border-b-2 transition min-h-[36px] ${
          active
            ? 'border-b-cyan-300 text-white font-bold'
            : warn
              ? 'border-b-amber-400 text-amber-100 font-bold'
              : 'border-b-transparent text-white/90 hover:text-white hover:bg-white/10 font-semibold'
        }`
      : `relative text-left px-4 py-3 text-sm border-l-[3px] transition min-h-[44px] flex items-center gap-2.5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-mdc-teal w-full ${
          active
            ? 'border-l-cyan-300 bg-slate-800 text-white font-bold'
            : warn
              ? 'border-l-amber-400 bg-amber-500/20 text-amber-100 font-bold animate-pulse'
              : 'border-l-transparent text-white/90 hover:bg-slate-800/60 hover:text-white font-semibold'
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
            : tab.shortcut
              ? `${tab.label} (${tab.shortcut})`
              : undefined
        }
      >
        {Icon && <Icon className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0 opacity-80`} strokeWidth={1.75} />}
        <span className="flex-1 text-left">{tab.label}</span>
        {tab.shortcut && (
          <kbd
            className={`font-mono font-normal opacity-70 shrink-0 ${
              compact
                ? 'text-[9px] px-1 py-0 rounded bg-black/30 border border-white/15'
                : 'text-[10px] px-1.5 py-0.5 rounded bg-black/30 border border-white/15'
            }`}
          >
            {tab.shortcut}
          </kbd>
        )}
        {warn &&
          (compact ? (
            <span className="text-amber-300 font-black">!</span>
          ) : (
            <span className="text-[9px] font-black uppercase bg-amber-400 text-mdc-navy px-1.5 py-0.5 rounded">
              Falta HC
            </span>
          ))}
        {alertPriority ? (
          <span
            className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-mdc-navy ${ATTENTION_DOT_CLASS[alertPriority]}`}
            aria-hidden
          />
        ) : null}
      </button>
    );
  };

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
            Atención Médica y Expediente Clínico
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
