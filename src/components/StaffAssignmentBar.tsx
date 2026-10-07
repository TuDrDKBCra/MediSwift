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

export function StaffAssignmentBar({ patient, canEdit = true, compact, onAssign }: Props) {
  const { staff } = useStaffDirectory(true);
  const { users } = useUsers(true);

  const medicos = useMemo(() => {
    const staffMedicos = staff.filter((s) => s.activo && MEDICO_ROLES.has(s.rol)).map(s => s.nombre);
    const userMedicos = users.filter(u => u.activo !== false && MEDICO_ROLES.has(u.role)).map(u => u.nombre);
    return Array.from(new Set([...staffMedicos, ...userMedicos])).sort((a, b) => a.localeCompare(b, 'es'));
  }, [staff, users]);

  const medico = (patient.medicoAtencion || '').trim();

  if (compact && !canEdit) {
    return (
      <span className="text-[11px] font-semibold text-cyan-200/90 truncate max-w-[14rem]" title={`${medico || 'Sin médico'}`}>
        {medico ? `Dr(a). ${medico}` : 'Sin médico'}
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
        <input
          type="text"
          list={`medicos-list-${patient.id}`}
          className="text-xs font-semibold rounded-lg border border-slate-600 bg-slate-900/80 text-white px-2 py-1.5 min-h-[44px] max-w-[11rem] disabled:opacity-60"
          value={medico}
          placeholder="Asignar médico"
          aria-label="Médico asignado"
          onChange={(e) => {
            const value = e.target.value;
            void onAssign({ id: patient.id, medicoAtencion: value || '' });
          }}
        />
        <datalist id={`medicos-list-${patient.id}`}>
          {medicos.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
      </label>
    </div>
  );
}

export function formatAssignees(patient: Patient): string {
  const medico = (patient.medicoAtencion || '').trim();
  if (medico) return medico;
  return 'Sin profesionista asignado';
}
