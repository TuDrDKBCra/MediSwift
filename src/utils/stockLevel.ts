export type StockLevel = 'alto' | 'medio' | 'bajo' | 'critico' | 'agotado';

export interface StockStyle {
  level: StockLevel;
  label: string;
  badge: string;
  border: string;
  dot: string;
  text: string;
}

export function getStockLevel(stock: number): StockStyle {
  if (stock <= 0) {
    return {
      level: 'agotado',
      label: 'Agotado',
      badge: 'bg-slate-700 text-slate-300 border-slate-600',
      border: 'border-slate-600',
      dot: 'bg-slate-500',
      text: 'text-slate-600 dark:text-slate-300',
    };
  }
  if (stock <= 5) {
    return {
      level: 'critico',
      label: 'Crítico',
      badge: 'bg-red-700 text-white border-red-800',
      border: 'border-red-500',
      dot: 'bg-red-500',
      text: 'text-red-500',
    };
  }
  if (stock <= 20) {
    return {
      level: 'bajo',
      label: 'Bajo',
      badge: 'bg-orange-700 text-white border-orange-800',
      border: 'border-orange-400',
      dot: 'bg-orange-500',
      text: 'text-orange-500',
    };
  }
  if (stock <= 50) {
    return {
      level: 'medio',
      label: 'Medio',
      badge: 'bg-mdc-gold text-[#0a1525] border-amber-600',
      border: 'border-amber-400',
      dot: 'bg-mdc-gold',
      text: 'text-amber-600',
    };
  }
  return {
    level: 'alto',
    label: 'Disponible',
    badge: 'bg-emerald-700 text-white border-emerald-800',
    border: 'border-emerald-500',
    dot: 'bg-emerald-500',
    text: 'text-emerald-600',
  };
}