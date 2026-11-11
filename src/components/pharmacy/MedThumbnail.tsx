import type { Med } from '../../types';
import { getStockLevel } from '../../utils/stockLevel';
import { Pill, Syringe, Droplets } from 'lucide-react';

const CATEGORY_COLORS: Record<string, string> = {
  Analgésico: 'from-blue-400 to-blue-600',
  AINE: 'from-indigo-400 to-indigo-600',
  'Analgésico opioide': 'from-purple-400 to-purple-600',
  Antiemético: 'from-teal-400 to-teal-600',
  Gastroprotector: 'from-emerald-400 to-emerald-600',
  Antiácido: 'from-lime-400 to-lime-600',
  Antibiótico: 'from-cyan-400 to-cyan-600',
  Sedante: 'from-violet-400 to-violet-600',
  Antihistamínico: 'from-pink-400 to-pink-600',
  Broncodilatador: 'from-sky-400 to-sky-600',
  Corticoide: 'from-amber-400 to-amber-600',
  Emergencia: 'from-red-500 to-red-700',
  Anticoagulante: 'from-rose-400 to-rose-600',
  Solución: 'from-slate-400 to-slate-600',
  'Anestésico local': 'from-fuchsia-400 to-fuchsia-600',
};

interface Props {
  med: Med;
  size?: 'sm' | 'md';
}

export function MedThumbnail({ med, size = 'md' }: Props) {
  const stockStyle = getStockLevel(med.stock);
  const gradient = CATEGORY_COLORS[med.categoria ?? ''] ?? 'from-mdc-blue to-mdc-navy';
  const dim = size === 'sm' ? 'w-12 h-12' : 'w-16 h-16';

  if (med.imagenUrl) {
    return (
      <div className={`${dim} rounded-lg border-2 ${stockStyle.border} overflow-hidden shrink-0`}>
        <img src={med.imagenUrl} alt={med.nombre} className="w-full h-full object-cover" />
      </div>
    );
  }

  const pres = med.presentacion.toLowerCase();
  const Icon = pres.includes('ampolleta')
    ? Syringe
    : pres.includes('bolsa')
      ? Droplets
      : Pill;
  const iconSize = size === 'sm' ? 'w-5 h-5' : 'w-7 h-7';

  return (
    <div
      className={`${dim} rounded-lg border-2 ${stockStyle.border} bg-gradient-to-br ${gradient} flex items-center justify-center shrink-0 shadow-sm relative`}
      title={stockStyle.label}
    >
      <Icon className={`${iconSize} text-white`} aria-hidden />
      <span
        className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${stockStyle.dot}`}
        aria-label={stockStyle.label}
      />
    </div>
  );
}