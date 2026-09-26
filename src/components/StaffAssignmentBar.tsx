import { useMemo } from 'react';
import type { Patient } from '../types';
import { useStaffDirectory } from '../hooks/useStaffDirectory';
import { useUsers } from '../hooks/useUsers';

interface Props {
  patient: Patient;
  canEdit?: boolean;
  compact?: boolean;
  onAssign: (patch: Partial<Patient> & { id: string }) => void | Promise<void>;
}

const MEDICO_ROLES = new Set([
  'medico',
  'cirujano',
  'especialista',
  'director',
  'direccion',
]);
const ENFERMERIA_ROLES = new Set(['enfermeria', 'paramedico']);

export function StaffAssignmentBar({ patient, canEdit = true, compact, onAssign }: Props) {
  const { staff } = useStaffDirectory(true);
  const { users } = useUsers(true);

  const medicos = useMemo(() => {
    const staffMedicos = staff.filter((s) => s.activo && MEDICO_ROLES.has(s.rol)).map(s => s.nombre);
    const userMedicos = users.filter(u => u.activo !== false && MEDICO_ROLES.has(u.role)).map(u => u.nombre);
    return Array.from(new Set([...staffMedicos, ...userMedicos])).sort((a, b) => a.localeCompare(b, 'es'));
  }, [staff, users]);

  const enfermeras = useMemo(() => {
    const staffEnfs = staff.filter((s) => s.activo && ENFERMERIA_ROLES.has(s.rol)).map(s => s.nombre);
    const userEnfs = users.filter(u => u.activo !== false && ENFERMERIA_ROLES.has(u.role)).map(u => u.nombre);
    return Array.from(new Set([...staffEnfs, ...userEnfs])).sort((a, b) => a.localeCompare(b, 'es'));
  }, [staff, users]);

  const medico = (patient.medicoAtencion || '').trim();
  const enfermera = (patient.enfermeraAtencion || '').trim();

  if (compact && !canEdit) {
    return (
      <span className="text-[11px] font-semibold text-cyan-200/90 truncate max-w-[14rem]" title={`${medico || 'Sin médico'} · ${enfermera || 'Sin enfermería'}`}>
        {medico ? `Dr(a). ${medico}` : 'Sin médico'}
        {' · '}
        {enfermera ? `Enf. ${enfermera}` : 'Sin enfermería'}
      </span>
    );
  }

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 ${compact ? '' : 'mt-1'}`}
      role="group"
      aria-label="Asignación de personal clínico"
    >
      <label className="inline-flex items-center gap-1 min-h-[44px]">
        <span className="text-[10px] font-black uppercase tracking-wide text-slate-400 shrink-0">Médico</span>
        <select
          className="text-xs font-semibold rounded-lg border border-slate-600 bg-slate-900/80 text-white px-2 py-1.5 min-h-[44px] max-w-[11rem] disabled:opacity-60"
          value={medico}
          disabled={!canEdit}
          aria-label="Médico asignado"
          onChange={(e) => {
            const value = e.target.value;
            void onAssign({ id: patient.id, medicoAtencion: value || '' });
          }}
        >
          <option value="">Sin médico asignado</option>
          {medico && !medicos.includes(medico) && (
            <option value={medico}>{medico}</option>
          )}
          {medicos.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <label className="inline-flex items-center gap-1 min-h-[44px]">
        <span className="text-[10px] font-black uppercase tracking-wide text-slate-400 shrink-0">Enfermería</span>
        <select
          className="text-xs font-semibold rounded-lg border border-slate-600 bg-slate-900/80 text-white px-2 py-1.5 min-h-[44px] max-w-[11rem] disabled:opacity-60"
          value={enfermera}
          disabled={!canEdit}
          aria-label="Enfermería asignada"
          onChange={(e) => {
            const value = e.target.value;
            void onAssign({ id: patient.id, enfermeraAtencion: value || '' });
          }}
        >
          <option value="">Sin enfermería asignada</option>
          {enfermera && !enfermeras.includes(enfermera) && (
            <option value={enfermera}>{enfermera}</option>
          )}
          {enfermeras.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export function formatAssignees(patient: Patient): string {
  const medico = (patient.medicoAtencion || '').trim();
  const enfermera = (patient.enfermeraAtencion || '').trim();
  if (medico && enfermera) return `${medico} · Enf. ${enfermera}`;
  if (medico) return medico;
  if (enfermera) return `Enf. ${enfermera}`;
  return 'Sin profesionista asignado';
}
