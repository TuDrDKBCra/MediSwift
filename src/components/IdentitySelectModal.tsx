import { useState } from 'react';
import type { Theme } from '../types';
import type { StaffMember } from '../types/comms';
import { ROLE_LABELS } from '../constants/permissions';
import type { UserRole } from '../types/auth';
import { User } from '../constants/icons';

interface Props {
  theme: Theme;
  role: UserRole;
  staffOptions: StaffMember[];
  loading?: boolean;
  onConfirm: (staffId: string, staffNombre: string, area?: string) => void;
}

export function IdentitySelectModal({ theme, role, staffOptions, loading, onConfirm }: Props) {
  const [staffId, setStaffId] = useState('');

  const selected = staffOptions.find((s) => s.id === staffId);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-mdc-navy/70 p-4" role="dialog" aria-modal="true">
      <div className={`w-full max-w-md rounded-xl border p-6 shadow-2xl ${theme.panel}`}>
        <div className="flex items-center gap-3 mb-4">
          <User className="w-6 h-6 text-mdc-blue" strokeWidth={1.75} />
          <div>
            <h2 className={`text-lg font-bold ${theme.text}`}>Identificación de sesión</h2>
            <p className={`text-sm ${theme.muted}`}>
              Seleccione quién está operando como {ROLE_LABELS[role].toLowerCase()}
            </p>
          </div>
        </div>

        {loading ? (
          <p className={theme.muted}>Cargando personal…</p>
        ) : staffOptions.length === 0 ? (
          <p className="text-amber-700 dark:text-amber-300 text-sm">
            No hay personal registrado para este rol. Pida a administración que agregue nombres en el directorio de personal.
          </p>
        ) : (
          <>
            <label className={`block text-xs font-bold uppercase mb-2 ${theme.text}`}>Empleado/a activo/a</label>
            <select
              value={staffId}
              onChange={(e) => setStaffId(e.target.value)}
              className={`w-full px-3 py-2.5 border rounded-lg min-h-[44px] mb-4 ${theme.input}`}
            >
              <option value="">— Seleccione su nombre —</option>
              {staffOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}{s.area ? ` (${s.area})` : ''}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!staffId}
              onClick={() => selected && onConfirm(selected.id, selected.nombre, selected.area)}
              className="his-btn-primary w-full"
            >
              Iniciar turno con esta identidad
            </button>
          </>
        )}
      </div>
    </div>
  );
}