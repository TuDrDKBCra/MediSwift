import { useMemo, useState } from 'react';
import type { Patient, Theme } from '../../types';
import type { HospitalBed } from '../../types/beds';
import { useBedContext } from '../../contexts/BedContext';
import { displayFolio } from '../../utils/patientFolio';
import { isAnulado } from '../../utils/auditLog';

interface Props {
  theme: Theme;
  patients: Patient[];
  onSelectPatient: (id: string) => void;
  compact?: boolean;
  showBeds?: boolean;
  showConsult?: boolean;
}

const URGENCIAS_AREAS = new Set(['urgencias', 'choque', 'obs_adultos', 'obs_pediatria']);
const HOSP_AREAS = new Set(['piso', 'uci']);

const STATUS_DOT: Record<string, string> = {
  disponible: 'bg-emerald-500',
  ocupada: 'bg-red-500',
  limpieza: 'bg-amber-400',
  mantenimiento: 'bg-slate-500',
  reservada: 'bg-violet-500',
};

const STATUS_LABEL: Record<string, string> = {
  disponible: 'Libre',
  ocupada: 'Ocupada',
  limpieza: 'Limpieza',
  mantenimiento: 'Mantto.',
  reservada: 'Reservada',
};

function attendingName(p: Patient): string {
  const medico = (p.medicoAtencion || '').trim();
  const enf = (p.enfermeraAtencion || '').trim();
  if (medico && enf) return `${medico} · Enf. ${enf}`;
  if (medico) return medico;
  if (enf) return `Enf. ${enf}`;
  // No usar lastModifiedBy: genera falsos «profesionistas» y oculta la falta de asignación.
  return 'Sin profesionista asignado';
}

function BedChip({
  bed,
  onSelectPatient,
}: {
  bed: HospitalBed;
  onSelectPatient: (id: string) => void;
}) {
  const occupied = bed.status === 'ocupada' && bed.patientId;
  const color = STATUS_DOT[bed.status] || 'bg-slate-400';
  const title = occupied
    ? `${bed.code} · ${bed.patientNombre || 'Ocupada'}`
    : `${bed.code} · ${STATUS_LABEL[bed.status] || bed.status}`;

  return (
    <button
      type="button"
      title={title}
      onClick={() => {
        if (bed.patientId) onSelectPatient(bed.patientId);
      }}
      className={`min-h-[44px] min-w-[4.5rem] px-2 py-1.5 rounded-lg border text-left ${
        occupied ? 'border-red-400/40 bg-red-500/10' : 'border-slate-200 dark:border-slate-700'
      }`}
    >
      <span className="flex items-center gap-1.5">
        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${color}`} aria-hidden />
        <span className="text-[11px] font-mono font-bold">{bed.code}</span>
      </span>
      <span className="block text-[10px] truncate text-slate-500">
        {occupied ? bed.patientNombre : STATUS_LABEL[bed.status] || bed.status}
      </span>
    </button>
  );
}

function AreaBoard({
  title,
  beds,
  onSelectPatient,
}: {
  title: string;
  beds: HospitalBed[];
  onSelectPatient: (id: string) => void;
}) {
  const free = beds.filter((b) => b.status === 'disponible').length;
  const busy = beds.filter((b) => b.status === 'ocupada').length;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 mb-2">
        <h3 className="text-xs font-black uppercase tracking-wide">{title}</h3>
        <p className="text-[11px] text-slate-500">
          {free} libres · {busy} ocupadas · {beds.length} total
        </p>
      </div>
      {beds.length === 0 ? (
        <p className="text-xs text-slate-500">Sin camas en esta área.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {beds.map((bed) => (
            <BedChip key={bed.id} bed={bed} onSelectPatient={onSelectPatient} />
          ))}
        </div>
      )}
    </div>
  );
}

export function UrgenciasCensusPanel({
  theme,
  patients,
  onSelectPatient,
  compact,
  showBeds = true,
  showConsult = true,
}: Props) {
  const { beds } = useBedContext();
  const [bedFilter, setBedFilter] = useState<'all' | 'disponible' | 'ocupada'>('all');

  const urgBeds = useMemo(() => {
    let list = beds.filter((b) => URGENCIAS_AREAS.has(b.areaId));
    if (bedFilter !== 'all') list = list.filter((b) => b.status === bedFilter);
    return list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.code.localeCompare(b.code));
  }, [beds, bedFilter]);
  
  const hospBeds = useMemo(() => {
    let list = beds.filter((b) => HOSP_AREAS.has(b.areaId));
    if (bedFilter !== 'all') list = list.filter((b) => b.status === bedFilter);
    return list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.code.localeCompare(b.code));
  }, [beds, bedFilter]);

  const inConsult = useMemo(
    () =>
      patients.filter(
        (p) =>
          !isAnulado(p) &&
          (p.estado === 'En consulta' || p.estado === 'En Consulta'),
      ),
    [patients],
  );

  return (
    <section className={`rounded-2xl border p-3 space-y-2 ${theme.panel}`} aria-label="Camas y consulta">
      {showBeds && (
        <>
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className={`text-sm font-black ${theme.text}`}>Camas · disponibilidad</h2>
              {!compact && (
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setBedFilter('all')}
                    className={`px-2 py-1 text-[10px] font-bold rounded-md transition ${bedFilter === 'all' ? 'bg-mdc-blue text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
                  >
                    Todas
                  </button>
                  <button
                    type="button"
                    onClick={() => setBedFilter('disponible')}
                    className={`px-2 py-1 text-[10px] font-bold rounded-md transition ${bedFilter === 'disponible' ? 'bg-emerald-500 text-white shadow-sm' : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30'}`}
                  >
                    Libres
                  </button>
                  <button
                    type="button"
                    onClick={() => setBedFilter('ocupada')}
                    className={`px-2 py-1 text-[10px] font-bold rounded-md transition ${bedFilter === 'ocupada' ? 'bg-red-500 text-white shadow-sm' : 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30'}`}
                  >
                    Ocupadas
                  </button>
                </div>
              )}
            </div>
            {!compact && (
              <p className={`text-[11px] ${theme.muted}`}>
                Verde libre · rojo ocupada · ámbar limpieza · violeta reservada · gris mantenimiento
              </p>
            )}
          </div>
          <AreaBoard title="Urgencias" beds={urgBeds} onSelectPatient={onSelectPatient} />
          <AreaBoard title="Hospitalización" beds={hospBeds} onSelectPatient={onSelectPatient} />
        </>
      )}

      {showConsult && (
        <div>
          <h3 className={`text-xs font-black uppercase tracking-wide mb-2 ${theme.text}`}>
            En consulta · {inConsult.length}
          </h3>
          {inConsult.length === 0 ? (
            <p className={`text-xs ${theme.muted}`}>Nadie en consulta en este momento.</p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-700">
              {inConsult.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onSelectPatient(p.id)}
                    className="w-full text-left py-2 min-h-[44px] flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg px-1"
                  >
                    <span className="min-w-0">
                      <span className={`block text-sm font-bold truncate ${theme.text}`}>{p.nombre}</span>
                      <span className={`block text-[11px] font-mono ${theme.muted}`}>{displayFolio(p)}</span>
                    </span>
                    <span className="text-xs font-semibold text-mdc-teal shrink-0 text-right">
                      {attendingName(p)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
