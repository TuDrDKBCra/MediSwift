import { useState, type FormEvent } from 'react';
import type { Theme } from '../types';
import type { UserProfile, UserRole } from '../types/auth';
import { ROLE_LABELS, requiresCedulaProfesional } from '../constants/permissions';
import { HisPanel } from '../components/ui/HisPanel';
import { EditUserModal } from '../components/EditUserModal';
import { useUsers } from '../hooks/useUsers';
import { Plus, Pencil } from '../constants/icons';
import {
  INSTITUTIONAL_EMAIL_DOMAIN,
  INSTITUTIONAL_EMAIL_PATTERN_ATTR,
  institutionalEmailPlaceholder,
  institutionalEmailError,
} from '../constants/institution';

interface Props {
  theme: Theme;
  onNotify: (text: string, type?: 'success' | 'error') => void;
}

const ROLES = Object.keys(ROLE_LABELS) as UserRole[];

const EMPTY_FORM = {
  email: '',
  password: '',
  nombre: '',
  role: 'recepcionista' as UserRole,
  especialidad: '',
  cedulaProfesional: '',
  telefono: '',
  area: '',
};

export function UsersAdminView({ theme, onNotify }: Props) {
  const { users, loading, createUser, editUserProfile } = useUsers(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const needsCedula = requiresCedulaProfesional(form.role);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (needsCedula && !form.cedulaProfesional.trim()) {
      onNotify('La cédula profesional es obligatoria para usuarios médicos', 'error');
      return;
    }
    const emailError = institutionalEmailError(form.email);
    if (emailError) {
      onNotify(emailError, 'error');
      return;
    }
    setSaving(true);
    try {
      await createUser({ ...form, activo: true });
      onNotify(`Usuario creado: ${form.nombre}`);
      setForm(EMPTY_FORM);
      setShowForm(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      const code = (err as { code?: string }).code;
      if (message.includes('@mediswift.com') || message.includes('institucional')) {
        onNotify(message, 'error');
      } else if (code === 'auth/email-already-in-use') {
        onNotify('Ese correo ya está registrado', 'error');
      } else {
        onNotify(message || 'No se pudo crear el usuario', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleEditSave = async (data: Parameters<typeof editUserProfile>[1]) => {
    if (!editingUser) return;
    await editUserProfile(editingUser.uid, data);
    onNotify(`Datos actualizados: ${data.nombre}`);
  };

  return (
    <HisPanel
      title="Usuarios del hospital"
      subtitle="Alta, edición y gestión de cuentas del personal"
      actions={
        <button type="button" onClick={() => setShowForm((v) => !v)} className="his-btn-primary">
          <Plus className="w-4 h-4" strokeWidth={2} />
          Nuevo usuario
        </button>
      }
    >
      {showForm && (
        <form onSubmit={handleCreate} className={`mb-6 p-4 border rounded-lg grid gap-3 sm:grid-cols-2 ${theme.panel}`}>
          <input
            required
            placeholder="Nombre completo"
            value={form.nombre}
            onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
            className={`px-3 py-2 border rounded min-h-[44px] sm:col-span-2 ${theme.input}`}
          />
          <div className="sm:col-span-2">
            <input
              required
              type="email"
              placeholder={institutionalEmailPlaceholder()}
              pattern={INSTITUTIONAL_EMAIL_PATTERN_ATTR}
              title={`Solo correos @${INSTITUTIONAL_EMAIL_DOMAIN}`}
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className={`w-full px-3 py-2 border rounded min-h-[44px] ${theme.input}`}
            />
            <p className={`text-[11px] mt-1 ${theme.muted}`}>
              Todos los usuarios nuevos deben usar correo @{INSTITUTIONAL_EMAIL_DOMAIN}
            </p>
          </div>
          <input
            required
            type="password"
            minLength={6}
            placeholder="Contraseña temporal"
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            className={`px-3 py-2 border rounded min-h-[44px] ${theme.input}`}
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
            placeholder="Área o departamento"
            value={form.area}
            onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
            className={`px-3 py-2 border rounded min-h-[44px] sm:col-span-2 ${theme.input}`}
          />
          {needsCedula && (
            <input
              required
              placeholder="Cédula profesional (requerida)"
              value={form.cedulaProfesional}
              onChange={(e) => setForm((f) => ({ ...f, cedulaProfesional: e.target.value }))}
              className={`px-3 py-2 border rounded min-h-[44px] ${theme.input}`}
            />
          )}
          {(form.role === 'especialista' || form.role === 'cirujano') && (
            <input
              placeholder="Especialidad (ej. Traumatología)"
              value={form.especialidad}
              onChange={(e) => setForm((f) => ({ ...f, especialidad: e.target.value }))}
              className={`px-3 py-2 border rounded min-h-[44px] ${theme.input}`}
            />
          )}
          <div className="sm:col-span-2 flex gap-2">
            <button type="submit" disabled={saving} className="his-btn-primary">
              {saving ? 'Creando…' : 'Crear cuenta'}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="his-btn-secondary">
              Cancelar
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className={theme.muted}>Cargando usuarios…</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm his-data-table">
            <thead>
              <tr className={`text-left text-xs uppercase tracking-wide ${theme.muted} border-b`}>
                <th className="py-2 pr-4">Nombre</th>
                <th className="py-2 pr-4 hidden sm:table-cell">Correo</th>
                <th className="py-2 pr-4">Rol</th>
                <th className="py-2 pr-4 hidden md:table-cell">Área</th>
                <th className="py-2 pr-4 hidden md:table-cell">Teléfono</th>
                <th className="py-2 pr-4 hidden lg:table-cell">Cédula</th>
                <th className="py-2 pr-4">Estado</th>
                <th className="py-2">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.uid} className="border-b border-slate-100 dark:border-slate-700">
                  <td className="py-3 pr-4">
                    <div className="font-semibold">{u.nombre}</div>
                    {u.especialidad && (
                      <div className={`text-[10px] ${theme.muted}`}>{u.especialidad}</div>
                    )}
                  </td>
                  <td className={`py-3 pr-4 hidden sm:table-cell ${theme.muted}`}>{u.email}</td>
                  <td className="py-3 pr-4">
                    <span className="inline-block px-2 py-0.5 rounded bg-mdc-blue/10 text-mdc-blue text-xs font-bold">
                      {ROLE_LABELS[u.role]}
                    </span>
                  </td>
                  <td className={`py-3 pr-4 hidden md:table-cell ${theme.muted}`}>{u.area || '—'}</td>
                  <td className={`py-3 pr-4 hidden md:table-cell ${theme.muted}`}>{u.telefono || '—'}</td>
                  <td className={`py-3 pr-4 hidden lg:table-cell font-mono text-xs ${theme.muted}`}>
                    {u.cedulaProfesional || '—'}
                  </td>
                  <td className="py-3 pr-4">
                    <span className={`text-xs font-bold ${u.activo ? 'text-emerald-600' : 'text-red-500'}`}>
                      {u.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="py-3">
                    <button
                      type="button"
                      onClick={() => setEditingUser(u)}
                      className="his-btn-secondary text-xs py-1 px-2"
                      title="Editar datos del empleado"
                    >
                      <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editingUser && (
        <EditUserModal
          user={editingUser}
          theme={theme}
          onClose={() => setEditingUser(null)}
          onSave={handleEditSave}
        />
      )}
    </HisPanel>
  );
}