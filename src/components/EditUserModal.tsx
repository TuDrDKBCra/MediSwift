import { useState, type FormEvent } from 'react';
import type { Theme } from '../types';
import type { UserProfile, UserRole } from '../types/auth';
import { ROLE_LABELS, requiresCedulaProfesional } from '../constants/permissions';
import { Pencil } from '../constants/icons';
import { emailToUsername } from '../constants/institution';

interface Props {
  user: UserProfile;
  theme: Theme;
  onClose: () => void;
  onSave: (data: {
    nombre: string;
    role: UserRole;
    especialidad?: string;
    cedulaProfesional?: string;
    telefono?: string;
    area?: string;
    activo: boolean;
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

export function EditUserModal({ user, theme, onClose, onSave }: Props) {
  const [form, setForm] = useState({
    nombre: user.nombre,
    role: user.role,
    especialidad: user.especialidad ?? '',
    cedulaProfesional: user.cedulaProfesional ?? '',
    telefono: user.telefono ?? '',
    area: user.area ?? '',
    activo: user.activo,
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

          <label className={`flex items-center gap-2 sm:col-span-2 text-sm ${theme.text}`}>
            <input
              type="checkbox"
              checked={form.activo}
              onChange={(e) => setForm((f) => ({ ...f, activo: e.target.checked }))}
            />
            Cuenta activa (puede iniciar sesión)
          </label>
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