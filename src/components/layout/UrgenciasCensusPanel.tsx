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
  ocupada: 'bg-rose-500',
  limpieza: 'bg-amber-400',
  mantenimiento: 'bg-slate-400',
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
      className={`min-h-[44px] min-w-[4.75rem] px-2.5 py-1.5 rounded-xl border text-left transition ${
        occupied
          ? 'border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/15 cursor-pointer'
          : 'border-[var(--ms-border)] bg-[var(--ms-surface-alt)] hover:border-[var(--ms-border-strong)]'
      }`}
    >
      <span className="flex items-center gap-1.5">
        <span className={`w-2 h-2 rounded-full shrink-0 ${color}`} aria-hidden />
        <span className="text-xs font-mono font-medium tabular-nums text-[var(--ms-text)]">
          {bed.code}
        </span>
      </span>
      <span className="block text-[11px] truncate text-[var(--ms-muted)] mt-0.5">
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
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--ms-muted)]">
          {title}
        </h3>
        <p className="text-xs text-[var(--ms-muted)] tabular-nums">
          {free} libres · {busy} ocupadas · {beds.length} total
        </p>
      </div>
      {beds.length === 0 ? (
        <p className="text-xs text-[var(--ms-muted)]">Sin camas registradas en esta área.</p>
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
  void theme;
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

  const totals = useMemo(() => {
    const tracked = beds.filter((b) => URGENCIAS_AREAS.has(b.areaId) || HOSP_AREAS.has(b.areaId));
    return {
      free: tracked.filter((b) => b.status === 'disponible').length,
      busy: tracked.filter((b) => b.status === 'ocupada').length,
      total: tracked.length,
    };
  }, [beds]);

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
    <section
      className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] p-4 space-y-3"
      aria-label="Camas y disponibilidad"
    >
      {showBeds && (
        <>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-sm font-semibold text-[var(--ms-text)]">
                  Camas y disponibilidad
                </h2>
                <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] text-[var(--ms-muted)] tabular-nums">
                  {totals.free} libres · {totals.busy} ocupadas
                </span>
              </div>
              {!compact && (
                <div className="inline-flex items-center gap-1 bg-[var(--ms-bg-canvas)] p-1 rounded-full border border-[var(--ms-border)]">
                  {(
                    [
                      { id: 'all', label: 'Todas' },
                      { id: 'disponible', label: 'Libres' },
                      { id: 'ocupada', label: 'Ocupadas' },
                    ] as const
                  ).map((opt) => {
                    const active = bedFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setBedFilter(opt.id)}
                        className={`px-2.5 py-1 min-h-[44px] lg:min-h-[32px] text-xs font-medium rounded-full transition cursor-pointer ${
                          active
                            ? 'bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/20 dark:text-sky-200 font-semibold'
                            : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            {!compact && (
              <p className="text-xs text-[var(--ms-muted)]">
                Verde libre · rojo ocupada · ámbar limpieza · violeta reservada · gris mantenimiento
              </p>
            )}
          </div>
          <div className="space-y-3 pt-1 border-t border-[var(--ms-border)]">
            <AreaBoard title="Urgencias" beds={urgBeds} onSelectPatient={onSelectPatient} />
            <AreaBoard title="Hospitalización" beds={hospBeds} onSelectPatient={onSelectPatient} />
          </div>
        </>
      )}

      {showConsult && (
        <div className={showBeds ? 'pt-3 border-t border-[var(--ms-border)]' : ''}>
          <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--ms-muted)] mb-2 tabular-nums">
            En consulta · {inConsult.length}
          </h3>
          {inConsult.length === 0 ? (
            <p className="text-xs text-[var(--ms-muted)]">Nadie en consulta en este momento.</p>
          ) : (
            <ul className="divide-y divide-[var(--ms-border)]">
              {inConsult.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onSelectPatient(p.id)}
                    className="w-full text-left py-2.5 min-h-[44px] flex items-center justify-between gap-3 hover:bg-[var(--ms-surface-alt)] rounded-xl px-2 transition cursor-pointer"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-medium truncate text-[var(--ms-text)]">
                        {p.nombre}
                      </span>
                      <span className="block text-xs font-mono tabular-nums text-[var(--ms-muted)]">
                        {displayFolio(p)}
                      </span>
                    </span>
                    <span className="text-xs font-medium text-[var(--ms-muted)] shrink-0 text-right">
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
