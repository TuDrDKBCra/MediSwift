import type { Theme } from '../../types';
import type { AppSection } from '../../constants/navigation';
import type { DashboardWorkItem } from '../../utils/dashboardWorklist';
import { formatMxn } from '../../utils/dashboardWorklist';
import { ArrowRight, AlertTriangle, DollarSign, Package, ClipboardList } from '../../constants/icons';

interface Props {
  theme: Theme;
  items: DashboardWorkItem[];
  onNavigate: (section: AppSection) => void;
}

const ICONS: Record<string, typeof DollarSign> = {
  'cobro-aseguradora': DollarSign,
  'cobro-particular': DollarSign,
  honorarios: DollarSign,
  consumibles: Package,
  stock: Package,
  autorizacion: AlertTriangle,
  hc: ClipboardList,
};

export function HomeWorklist({ theme, items, onNavigate }: Props) {
  if (items.length === 0) {
    return (
      <section className={`rounded-2xl border px-4 py-3 ${theme.panel}`}>
        <h2 className={`text-sm font-black ${theme.text}`}>Pendiente a primera vista</h2>
        <p className={`text-xs mt-1 ${theme.muted}`}>No hay cobros, consumibles ni trámites atrasados.</p>
      </section>
    );
  }

  return (
    <section className={`rounded-2xl border ${theme.panel}`} aria-label="Pendiente a primera vista">
      <div className="px-4 pt-3 pb-2">
        <h2 className={`text-sm font-black ${theme.text}`}>Pendiente a primera vista</h2>
        <p className={`text-[11px] ${theme.muted}`}>Cobranza, farmacia, honorarios y trámites por cerrar</p>
      </div>
      <ul className="divide-y divide-slate-200 dark:divide-slate-700">
        {items.map((item) => {
          const Icon = ICONS[item.id] || ClipboardList;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onNavigate(item.section)}
                className="w-full text-left px-4 py-2.5 min-h-[48px] flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${item.urgency === 'high' ? 'text-red-600' : 'text-mdc-teal'}`}
                  strokeWidth={1.75}
                />
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-bold ${theme.text}`}>{item.label}</span>
                  <span className={`block text-[11px] ${theme.muted}`}>{item.hint}</span>
                </span>
                <span className="text-right shrink-0">
                  <span className={`block text-sm font-black ${item.urgency === 'high' ? 'text-red-600' : theme.text}`}>
                    {item.count}
                  </span>
                  {item.amount !== undefined && item.id !== 'consumibles' && (
                    <span className={`block text-[11px] font-semibold ${theme.muted}`}>{formatMxn(item.amount)}</span>
                  )}
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
