import type { Patient } from '../../types';
import { isInConsultStatus, isWaitingStatus } from '../../constants/patientStatus';

interface Props {
  patients: Patient[];
  isDark?: boolean;
}

export function HisDashboard({ patients, isDark }: Props) {
  const live = patients.filter((p) => !p.anulado);
  const stats = [
    { label: 'En espera', value: live.filter((p) => isWaitingStatus(p.estado)).length, accent: 'text-amber-600' },
    { label: 'Consulta', value: live.filter((p) => isInConsultStatus(p.estado)).length, accent: 'text-mdc-blue' },
    { label: 'Autorización', value: live.filter((p) => p.estado === 'Pendiente de autorización' || p.estado === 'Espera Aseguradora').length, accent: 'text-purple-600' },
    { label: 'Urgentes', value: live.filter((p) => p.prioridad === 'Rojo' && p.estado !== 'Alta').length, accent: 'text-red-600' },
    { label: 'Altas', value: patients.filter((p) => p.estado === 'Alta' && !p.anulado).length, accent: 'text-mdc-teal' },
  ];

  return (
    <div className="his-dashboard flex items-stretch text-center shrink-0 overflow-x-auto" role="region" aria-label="Indicadores">
      {stats.map((s) => (
        <div
          key={s.label}
          className={`flex-1 min-w-[72px] px-2 py-1 border-r last:border-r-0 ${
            isDark ? 'border-slate-700' : 'border-slate-300'
          }`}
        >
          <div className={`text-[10px] uppercase tracking-wider font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
            {s.label}
          </div>
          <div className={`text-xl font-black leading-tight ${s.accent}`}>{s.value}</div>
        </div>
      ))}
    </div>
  );
}