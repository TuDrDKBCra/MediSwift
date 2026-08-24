import { useState } from 'react';
import type { Patient, Theme } from '../../types';
import { prioridadStyles } from '../../theme/hospitalTheme';
import { ageLabel } from '../../utils/patientAge';
import { Bed, Clock } from '../../constants/icons';

interface Props {
  patients: Patient[];
  theme: Theme;
  onSelectPatient: (id: string) => void;
}

interface AreaDefinition {
  id: string;
  name: string;
  badge: string;
  description: string;
  capacity: number;
  beds: { bedId: string; label: string }[];
}

const HOSPITAL_AREAS: AreaDefinition[] = [
  {
    id: 'triage',
    name: 'Triage & Admisión',
    badge: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
    description: 'Recepción y valoración rápida de urgencias',
    capacity: 6,
    beds: [
      { bedId: 'TR-01', label: 'Silla Triage 1' },
      { bedId: 'TR-02', label: 'Silla Triage 2' },
      { bedId: 'TR-03', label: 'Cubículo A' },
      { bedId: 'TR-04', label: 'Cubículo B' },
    ],
  },
  {
    id: 'urgencias',
    name: 'Urgencias & Choque',
    badge: 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30',
    description: 'Monitoreo continuo y atención médica activa',
    capacity: 8,
    beds: [
      { bedId: 'U-01', label: 'Cama Urgencias 1' },
      { bedId: 'U-02', label: 'Cama Urgencias 2' },
      { bedId: 'U-03', label: 'Cama Urgencias 3' },
      { bedId: 'U-04', label: 'Cama Urgencias 4' },
      { bedId: 'U-05', label: 'Cama Urgencias 5' },
      { bedId: 'CHOQUE-1', label: 'Cuarto de Choque' },
    ],
  },
  {
    id: 'observacion',
    name: 'Observación Hospitalaria',
    badge: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
    description: 'Estabilización y evaluación diagnóstica (hasta 24h)',
    capacity: 6,
    beds: [
      { bedId: 'OBS-01', label: 'Cama Observación 1' },
      { bedId: 'OBS-02', label: 'Cama Observación 2' },
      { bedId: 'OBS-03', label: 'Cama Observación 3' },
      { bedId: 'OBS-04', label: 'Cama Observación 4' },
    ],
  },
  {
    id: 'piso',
    name: 'Hospitalización Piso',
    badge: 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30',
    description: 'Internamiento médico y quirúrgico',
    capacity: 8,
    beds: [
      { bedId: 'H-101', label: 'Habitación 101' },
      { bedId: 'H-102', label: 'Habitación 102' },
      { bedId: 'H-103', label: 'Habitación 103' },
      { bedId: 'H-104', label: 'Habitación 104' },
      { bedId: 'H-105', label: 'Habitación 105' },
    ],
  },
];

function computeHoursOfStay(fechaIngreso?: string, horaRecepcion?: string): number {
  if (!fechaIngreso) return 0;
  const now = new Date();
  let entryDate = new Date();
  const parts = fechaIngreso.includes('/') ? fechaIngreso.split('/') : fechaIngreso.split('-');
  if (parts.length === 3) {
    if (fechaIngreso.includes('/')) {
      entryDate = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
    } else {
      entryDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }
  }
  if (horaRecepcion) {
    const [hh, mm] = horaRecepcion.split(':').map(Number);
    if (!isNaN(hh)) entryDate.setHours(hh, mm || 0, 0, 0);
  }
  const diffMs = now.getTime() - entryDate.getTime();
  return Math.max(0, Math.round(diffMs / (1000 * 60 * 60)));
}

export function HospitalBedMap({ patients, theme, onSelectPatient }: Props) {
  const [selectedArea, setSelectedArea] = useState<string>('all');
  const activePatients = patients.filter((p) => p.estado !== 'Alta');

  const bedsWithPatients = HOSPITAL_AREAS.map((area) => {
    let matchedPatients: Patient[] = [];
    if (area.id === 'triage') {
      matchedPatients = activePatients.filter(
        (p) => p.estado === 'Registrado' || p.estado === 'En toma de signos vitales' || p.estado === 'Espera Triage'
      );
    } else if (area.id === 'urgencias') {
      matchedPatients = activePatients.filter(
        (p) => p.estado === 'En consulta' || p.estado === 'En Consulta'
      );
    } else if (area.id === 'observacion') {
      matchedPatients = activePatients.filter(
        (p) => p.estado === 'En espera de medicamentos' || p.estado === 'En sala de espera' || p.estado === 'Ambulatorio'
      );
    } else {
      matchedPatients = activePatients.filter(
        (p) => p.estado === 'Hospitalizado' || p.estado === 'Pendiente de autorización' || p.estado === 'Espera Aseguradora'
      );
    }

    const bedSlots = area.beds.map((bed, index) => {
      const patient = matchedPatients[index] || null;
      return { ...bed, patient };
    });

    return {
      ...area,
      bedSlots,
      occupiedCount: matchedPatients.length,
    };
  });

  const totalBeds = HOSPITAL_AREAS.reduce((sum, a) => sum + a.beds.length, 0);
  const totalOccupied = activePatients.length;
  const occupancyPercent = totalBeds > 0 ? Math.min(100, Math.round((totalOccupied / totalBeds) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white border border-slate-700 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-teal-500/20 text-teal-300 border border-teal-500/40">
              <Bed className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight">Censo Hospitalario y Mapa de Camas</h2>
              <p className="text-xs text-slate-300">Monitoreo en tiempo real de ocupación y estancia por áreas</p>
            </div>
          </div>

          <div className="flex items-center gap-4 bg-slate-800/80 px-4 py-2 rounded-xl border border-slate-700">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Ocupación General</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-black text-white">{totalOccupied}</span>
                <span className="text-xs text-slate-400">/ {totalBeds} camas</span>
              </div>
            </div>
            <div className="w-24 bg-slate-700 rounded-full h-2.5 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  occupancyPercent > 85 ? 'bg-red-500' : occupancyPercent > 60 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${occupancyPercent}%` }}
              />
            </div>
            <span className="text-xs font-black text-teal-400">{occupancyPercent}%</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-slate-700/60">
          <button
            type="button"
            onClick={() => setSelectedArea('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              selectedArea === 'all' ? 'bg-mdc-blue text-white shadow-sm' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Todas las áreas ({activePatients.length})
          </button>
          {HOSPITAL_AREAS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setSelectedArea(a.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                selectedArea === a.id ? 'bg-mdc-blue text-white shadow-sm' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {a.name}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-6">
        {bedsWithPatients
          .filter((area) => selectedArea === 'all' || selectedArea === area.id)
          .map((area) => (
            <div key={area.id} className={`p-4 sm:p-5 rounded-2xl border ${theme.panel} ${theme.border} space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black uppercase tracking-wider">{area.name}</h3>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${area.badge}`}>
                    {area.occupiedCount} activos
                  </span>
                </div>
                <p className={`text-xs ${theme.muted}`}>{area.description}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {area.bedSlots.map((bed) => {
                  const pat = bed.patient;
                  const hours = pat ? computeHoursOfStay(pat.fechaIngreso, pat.horaRecepcion) : 0;
                  const stayBadge =
                    hours > 12
                      ? 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30'
                      : hours >= 4
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                      : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';

                  return (
                    <div
                      key={bed.bedId}
                      onClick={() => pat && onSelectPatient(pat.id)}
                      className={`p-3 rounded-xl border transition ${
                        pat
                          ? 'cursor-pointer hover:border-mdc-teal hover:shadow-md ' + (theme.panelAlt || 'bg-slate-50 dark:bg-slate-800/60')
                          : 'opacity-60 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/30 dark:bg-slate-900/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-2">
                        <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                          <Bed className="w-3.5 h-3.5 text-mdc-blue" />
                          {bed.label}
                        </span>
                        {pat ? (
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${stayBadge}`}>
                            <Clock className="w-2.5 h-2.5 inline mr-0.5" />
                            {hours}h estancia
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                            🟢 Disponible
                          </span>
                        )}
                      </div>

                      {pat ? (
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${prioridadStyles[pat.prioridad]}`}>
                              {pat.prioridad}
                            </span>
                            <span className="text-[10px] font-mono font-bold text-mdc-blue dark:text-teal-400">
                              {pat.id}
                            </span>
                          </div>
                          <p className="text-xs font-black truncate text-slate-900 dark:text-white">{pat.nombre}</p>
                          <p className={`text-[11px] truncate ${theme.muted}`}>
                            {pat.historiaClinicaNom004?.diagnostico || String((pat as Record<string, unknown>).diagnostico || 'Sin diagnóstico registrado')}
                          </p>
                          <div className="flex items-center justify-between text-[10px] pt-1 border-t border-slate-200 dark:border-slate-800">
                            <span className={theme.muted}>{ageLabel(pat)}</span>
                            <span className="font-semibold text-mdc-gold truncate max-w-[90px]">
                              {pat.aseguradora || 'Particular'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="py-4 text-center">
                          <p className="text-[11px] text-slate-400 italic">Cama libre</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
