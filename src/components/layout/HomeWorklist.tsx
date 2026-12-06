import type { Theme } from '../../types';
import type { AppSection } from '../../constants/navigation';
import type { DashboardWorkItem } from '../../utils/dashboardWorklist';
import { formatMxn } from '../../utils/dashboardWorklist';
import { ArrowRight, AlertTriangle, DollarSign, Package, ClipboardList } from '../../constants/icons';

interface Props {
  theme: Theme;
  items: DashboardWorkItem[];
  onNavigate: (section: AppSection) => void;
  highlightBilling?: boolean;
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

const BILLING_ITEM_IDS = new Set(['cobro-aseguradora', 'cobro-particular', 'honorarios']);

export function HomeWorklist({ theme, items, onNavigate, highlightBilling = false }: Props) {
  void theme;

  const orderedItems = highlightBilling
    ? [...items].sort((a, b) => {
        const aBill = BILLING_ITEM_IDS.has(a.id) ? 0 : 1;
        const bBill = BILLING_ITEM_IDS.has(b.id) ? 0 : 1;
        return aBill - bBill;
      })
    : items;

  if (orderedItems.length === 0) {
    return (
      <section
        className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] p-4 shrink-0"
        aria-label="Pendiente a primera vista"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--ms-text)]">Pendiente a primera vista</h2>
          <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] text-[var(--ms-muted)] tabular-nums">
            0
          </span>
        </div>
        <p className="text-xs text-[var(--ms-muted)] mt-1.5">
          No hay cobros, consumibles ni trámites atrasados.
        </p>
      </section>
    );
  }

  return (
    <section
      className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] p-4 shrink-0 space-y-3"
      aria-label="Pendiente a primera vista"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[var(--ms-text)]">Pendiente a primera vista</h2>
          <p className="text-xs text-[var(--ms-muted)]">
            {highlightBilling
              ? 'Priorizando cobros y saldos por liquidar'
              : 'Acciones operativas priorizadas del turno'}
          </p>
        </div>
        <span className="text-xs px-2.5 py-0.5 rounded-full bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] text-[var(--ms-text)] font-medium tabular-nums shrink-0">
          {orderedItems.length} rubro{orderedItems.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {orderedItems.map((item) => {
          const Icon = ICONS[item.id] || ClipboardList;
          const isHigh = item.urgency === 'high';
          const isBillingFocus = highlightBilling && BILLING_ITEM_IDS.has(item.id);
          return (
            <article
              key={item.id}
              className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 transition ${
                isBillingFocus
                  ? 'border-amber-500/45 bg-[var(--ms-surface)]'
                  : 'border-[var(--ms-border)] bg-[var(--ms-surface)]'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                      isHigh
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'bg-[var(--ms-surface-alt)] text-[var(--ms-muted)] border border-[var(--ms-border)]'
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" strokeWidth={1.8} aria-hidden />
                    <span>{isHigh ? 'Prioritario' : 'Seguimiento'}</span>
                  </span>
                  <div className="flex items-baseline gap-1.5 tabular-nums shrink-0">
                    <span className="text-sm font-semibold text-[var(--ms-text)]">{item.count}</span>
                    {item.amount !== undefined && item.id !== 'consumibles' && (
                      <span className="text-xs font-medium text-[var(--ms-muted)]">
                        {formatMxn(item.amount)}
                      </span>
                    )}
                  </div>
                </div>

                <h3 className="text-sm font-semibold text-[var(--ms-text)] leading-snug">
                  {item.label}
                </h3>

                <div className="rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface-alt)] px-2.5 py-2 space-y-0.5">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-[var(--ms-muted)]">
                    Siguiente acción
                  </div>
                  <p className="text-xs text-[var(--ms-text)] leading-snug">{item.hint}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate(item.section)}
                className="w-full min-h-[44px] lg:min-h-[36px] px-3 py-1.5 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-xs font-semibold text-[var(--ms-text)] flex items-center justify-between gap-2 transition cursor-pointer"
              >
                <span>Atender</span>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--ms-muted)] shrink-0" aria-hidden />
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
