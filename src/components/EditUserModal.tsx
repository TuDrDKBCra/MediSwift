import { useState, type FormEvent } from 'react';
import type { Theme } from '../types';
import type { UserProfile, UserRole } from '../types/auth';
import { ROLE_LABELS, requiresCedulaProfesional } from '../constants/permissions';
import { Pencil, ShieldCheck } from '../constants/icons';
import { emailToUsername } from '../constants/institution';

interface Props {
  user: UserProfile;
  theme: Theme;
  isSuperAdmin?: boolean;
  onClose: () => void;
  onSave: (data: {
    nombre: string;
    role: UserRole;
    especialidad?: string;
    cedulaProfesional?: string;
    telefono?: string;
    area?: string;
    activo: boolean;
    canDeleteStaff?: boolean;
    canDeletePatient?: boolean;
    canAssignDoctor?: boolean;
  }) => Promise<void>;
}

const ROLES = Object.keys(ROLE_LABELS) as UserRole[];

const AREAS_SUGERIDAS = [
  'Urgencias',
  'Recepción',
  'Enfermería',
  'Farmacia',
  'Coordinación de seguros',
  'Dirección',
  'Administración',
];

export function EditUserModal({ user, theme, isSuperAdmin = true, onClose, onSave }: Props) {
  const [form, setForm] = useState({
    nombre: user.nombre,
    role: user.role,
    especialidad: user.especialidad ?? '',
    cedulaProfesional: user.cedulaProfesional ?? '',
    telefono: user.telefono ?? '',
    area: user.area ?? '',
    activo: user.activo,
    canDeleteStaff: user.role === 'administradora' ? true : !!user.canDeleteStaff,
    canDeletePatient: user.role === 'administradora' ? true : !!user.canDeletePatient,
    canAssignDoctor: user.role === 'administradora' ? true : !!user.canAssignDoctor,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needsCedula = requiresCedulaProfesional(form.role);
  const needsEspecialidad = form.role === 'especialista' || form.role === 'cirujano';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (needsCedula && !form.cedulaProfesional.trim()) {
      setError('La cédula profesional es obligatoria para usuarios médicos.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(form);
      onClose();
    } catch {
      setError('No se pudieron guardar los cambios.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <form onSubmit={handleSubmit} className={`w-full max-w-lg rounded-xl border p-5 shadow-xl max-h-[90vh] overflow-y-auto ${theme.panel}`}>
        <div className="flex items-center gap-2 mb-4">
          <Pencil className="w-5 h-5 text-mdc-blue" strokeWidth={1.75} />
          <div>
            <h2 className={`text-lg font-bold ${theme.text}`}>Editar empleado</h2>
            <p className={`text-xs font-mono font-bold text-mdc-blue dark:text-mdc-teal`}>
              Usuario: @{user.username || emailToUsername(user.email)}
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            required
            placeholder="Nombre completo"
            value={form.nombre}
            onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
            className={`px-3 py-2 border rounded min-h-[44px] sm:col-span-2 ${theme.input}`}
          />

          <select
            value={form.role}
            onChange={(e) => {
              const role = e.target.value as UserRole;
              setForm((f) => ({
                ...f,
                role,
                especialidad: role === 'especialista' || role === 'cirujano' ? f.especialidad : '',
                cedulaProfesional: requiresCedulaProfesional(role) ? f.cedulaProfesional : '',
                canDeleteStaff: role === 'administradora' ? true : f.canDeleteStaff,
              }));
            }}
            className={`px-3 py-2 border rounded min-h-[44px] ${theme.input}`}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>{ROLE_LABELS[r]}</option>
            ))}
          </select>

          <input
            type="tel"
            placeholder="Teléfono / extensión"
            value={form.telefono}
            onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))}
            className={`px-3 py-2 border rounded min-h-[44px] ${theme.input}`}
          />

          <input
            list="areas-hospital"
            placeholder="Área o departamento"
            value={form.area}
            onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
            className={`px-3 py-2 border rounded min-h-[44px] sm:col-span-2 ${theme.input}`}
          />
          <datalist id="areas-hospital">
            {AREAS_SUGERIDAS.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>

          {needsCedula && (
            <input
              required
              placeholder="Cédula profesional"
              value={form.cedulaProfesional}
              onChange={(e) => setForm((f) => ({ ...f, cedulaProfesional: e.target.value }))}
              className={`px-3 py-2 border rounded min-h-[44px] sm:col-span-2 font-mono ${theme.input}`}
            />
          )}

          {needsEspecialidad && (
            <input
              placeholder="Especialidad (ej. Traumatología)"
              value={form.especialidad}
              onChange={(e) => setForm((f) => ({ ...f, especialidad: e.target.value }))}
              className={`px-3 py-2 border rounded min-h-[44px] sm:col-span-2 ${theme.input}`}
            />
          )}

          <div className="sm:col-span-2 space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
            <label className={`flex items-center gap-2 text-sm font-semibold ${theme.text}`}>
              <input
                type="checkbox"
                checked={form.activo}
                onChange={(e) => setForm((f) => ({ ...f, activo: e.target.checked }))}
                className="rounded text-mdc-blue focus:ring-mdc-teal"
              />
              Cuenta activa (puede iniciar sesión en el hospital)
            </label>

            {isSuperAdmin && form.role !== 'administradora' && (
              <>
                <label className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.canDeleteStaff}
                    onChange={(e) => setForm((f) => ({ ...f, canDeleteStaff: e.target.checked }))}
                    className="rounded text-amber-600 focus:ring-amber-500 mt-0.5"
                  />
                  <div>
                    <span className="flex items-center gap-1 font-bold text-amber-800 dark:text-amber-300">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Delegar permiso de eliminación de personal
                    </span>
                    <span className="font-normal text-[11px] opacity-90 block mt-0.5">
                      Permite a este usuario eliminar cuentas de empleados en el módulo de usuarios.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-2 p-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/60 text-xs text-red-900 dark:text-red-200 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.canDeletePatient}
                    onChange={(e) => setForm((f) => ({ ...f, canDeletePatient: e.target.checked }))}
                    className="rounded text-red-600 focus:ring-red-500 mt-0.5"
                  />
                  <div>
                    <span className="flex items-center gap-1 font-bold text-red-800 dark:text-red-300">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Delegar permiso de eliminación de pacientes (individual y masiva)
                    </span>
                    <span className="font-normal text-[11px] opacity-90 block mt-0.5">
                      Permite a este usuario eliminar expedientes e historias clínicas del censo hospitalario.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-2 p-2.5 rounded-xl bg-blue-50 dark:bg-sky-950/30 border border-blue-200 dark:border-sky-800/60 text-xs text-blue-900 dark:text-sky-200 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.canAssignDoctor}
                    onChange={(e) => setForm((f) => ({ ...f, canAssignDoctor: e.target.checked }))}
                    className="rounded text-blue-600 focus:ring-blue-500 mt-0.5"
                  />
                  <div>
                    <span className="flex items-center gap-1 font-bold text-blue-800 dark:text-sky-300">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Capacidad de asignar o reasignar médico tratante
                    </span>
                    <span className="font-normal text-[11px] opacity-90 block mt-0.5">
                      Permite a este empleado cambiar el médico asignado a cualquier paciente en el panel.
                    </span>
                  </div>
                </label>
              </>
            )}
          </div>
        </div>

        {error && <p className="mt-3 text-sm text-red-600" role="alert">{error}</p>}

        <div className="mt-5 flex gap-2 justify-end">
          <button type="button" onClick={onClose} className="his-btn-secondary">
            Cancelar
          </button>
          <button type="submit" disabled={saving} className="his-btn-primary">
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </div>
  );
}