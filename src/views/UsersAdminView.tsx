import { useState, type FormEvent } from 'react';
import type { Theme } from '../types';
import type { UserRole } from '../types/auth';
import { ROLE_LABELS } from '../constants/permissions';
import { HisPanel } from '../components/ui/HisPanel';
import { useUsers } from '../hooks/useUsers';
import { Plus } from '../constants/icons';

interface Props {
  theme: Theme;
  onNotify: (text: string, type?: 'success' | 'error') => void;
}

const ROLES = Object.keys(ROLE_LABELS) as UserRole[];

export function UsersAdminView({ theme, onNotify }: Props) {
  const { users, loading, createUser, updateUser } = useUsers(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    email: '',
    password: '',
    nombre: '',
    role: 'recepcionista' as UserRole,
    especialidad: '',
  });

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createUser(form);
      onNotify(`Usuario creado: ${form.nombre}`);
      setForm({ email: '', password: '', nombre: '', role: 'recepcionista', especialidad: '' });
      setShowForm(false);
    } catch (err: unknown) {
      const code = (err as { code?: string }).code;
      if (code === 'auth/email-already-in-use') {
        onNotify('Ese correo ya está registrado', 'error');
      } else {
        onNotify('No se pudo crear el usuario', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (uid: string, activo: boolean) => {
    try {
      await updateUser(uid, { activo: !activo });
      onNotify(activo ? 'Usuario desactivado' : 'Usuario activado');
    } catch {
      onNotify('Error al actualizar usuario', 'error');
    }
  };

  return (
    <HisPanel
      title="Usuarios del hospital"
      subtitle="Cuentas individuales con rol y acceso limitado"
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
          <input
            required
            type="email"
            placeholder="Correo institucional"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            className={`px-3 py-2 border rounded min-h-[44px] ${theme.input}`}
          />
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
            onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as UserRole }))}
            className={`px-3 py-2 border rounded min-h-[44px] ${theme.input}`}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>{ROLE_LABELS[r]}</option>
            ))}
          </select>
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
                <th className="py-2 pr-4 hidden md:table-cell">Especialidad</th>
                <th className="py-2">Estado</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.uid} className="border-b border-slate-100 dark:border-slate-700">
                  <td className="py-3 pr-4 font-semibold">{u.nombre}</td>
                  <td className="py-3 pr-4 hidden sm:table-cell text-slate-500">{u.email}</td>
                  <td className="py-3 pr-4">
                    <span className="inline-block px-2 py-0.5 rounded bg-mdc-blue/10 text-mdc-blue text-xs font-bold">
                      {ROLE_LABELS[u.role]}
                    </span>
                  </td>
                  <td className="py-3 pr-4 hidden md:table-cell text-slate-500">{u.especialidad || '—'}</td>
                  <td className="py-3">
                    <button
                      type="button"
                      onClick={() => toggleActive(u.uid, u.activo)}
                      className={`text-xs font-bold px-2 py-1 rounded ${
                        u.activo ? 'text-emerald-600 hover:bg-emerald-50' : 'text-red-500 hover:bg-red-50'
                      }`}
                    >
                      {u.activo ? 'Activo' : 'Inactivo'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </HisPanel>
  );
}