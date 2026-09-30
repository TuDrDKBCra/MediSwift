import type { Patient } from '../../types';
import { isInConsultStatus, isWaitingStatus } from '../../constants/patientStatus';
import { isSameLocalDay, parseFlexibleDate } from '../../utils/datetime';

function dischargeInstant(patient: Patient): Date | null {
  const times: number[] = [];
  for (const event of patient.eventosClinicos ?? []) {
    if (event.deleted || event.type !== 'nota_alta' || !event.createdAt) continue;
    const at = new Date(event.createdAt);
    if (!Number.isNaN(at.getTime())) times.push(at.getTime());
  }
  for (const stay of patient.hospitalizaciones ?? []) {
    if (!stay.fechaEgreso) continue;
    const at = parseFlexibleDate(stay.fechaEgreso) ?? new Date(stay.fechaEgreso);
    if (!Number.isNaN(at.getTime())) times.push(at.getTime());
  }
  return times.length ? new Date(Math.max(...times)) : null;
}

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
    {
      label: 'Altas hoy',
      value: live.filter((p) => {
        if (p.estado !== 'Alta') return false;
        const at = dischargeInstant(p);
        return at != null && isSameLocalDay(at);
      }).length,
      accent: 'text-mdc-teal',
    },
  ];

  return (
    <div
      className="his-dashboard flex items-stretch text-center shrink-0 overflow-x-auto overscroll-x-contain"
      role="region"
      aria-label="Indicadores"
    >
      {stats.map((s) => (
        <div
          key={s.label}
          className={`flex-1 min-w-[64px] px-1.5 sm:px-2 py-1 border-r last:border-r-0 ${
            isDark ? 'border-slate-700/80' : 'border-slate-200'
          }`}
        >
          <div
            className={`text-[9px] uppercase tracking-wider font-extrabold ${
              isDark ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            {s.label}
          </div>
          <div className={`text-base sm:text-lg font-black leading-tight tabular-nums ${s.accent}`}>
            {s.value}
          </div>
        </div>
      ))}
    </div>
  );
}
