import { useState, type FormEvent } from 'react';
import type { Theme } from '../types';
import type { UserProfile, UserRole } from '../types/auth';
import { ROLE_LABELS, requiresCedulaProfesional } from '../constants/permissions';
import { HisPanel } from '../components/ui/HisPanel';
import { EditUserModal } from '../components/EditUserModal';
import { useUsers } from '../hooks/useUsers';
import { Plus, Pencil, User, Trash2, AlertTriangle, X, ShieldCheck } from '../constants/icons';
import { validateUsername, emailToUsername } from '../constants/institution';

interface Props {
  theme: Theme;
  currentUserProfile?: UserProfile | null;
  isAdminAccount?: boolean;
  onNotify: (text: string, type?: 'success' | 'error') => void;
}

const ROLES = Object.keys(ROLE_LABELS) as UserRole[];

const EMPTY_FORM = {
  username: '',
  password: '',
  nombre: '',
  role: 'recepcionista' as UserRole,
  especialidad: '',
  cedulaProfesional: '',
  telefono: '',
  area: '',
  canDeleteStaff: false,
  canDeletePatient: false,
};

export function UsersAdminView({
  theme,
  currentUserProfile,
  isAdminAccount = false,
  onNotify,
}: Props) {
  const { users, loading, createUser, editUserProfile, deleteUser } = useUsers(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserProfile | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const isSuperAdmin = isAdminAccount || currentUserProfile?.role === 'administradora';
  const canDeleteStaff = isSuperAdmin || !!currentUserProfile?.canDeleteStaff;

  const needsCedula = requiresCedulaProfesional(form.role);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const userError = validateUsername(form.username);
    if (userError) {
      onNotify(userError, 'error');
      return;
    }
    if (needsCedula && !form.cedulaProfesional.trim()) {
      onNotify('La cédula profesional es obligatoria para usuarios médicos', 'error');
      return;
    }
    if (form.password.length < 6) {
      onNotify('La contraseña debe tener al menos 6 caracteres', 'error');
      return;
    }

    setSaving(true);
    try {
      await createUser({
        ...form,
        activo: true,
        canDeleteStaff: form.role === 'administradora' ? true : form.canDeleteStaff,
        canDeletePatient: form.role === 'administradora' ? true : form.canDeletePatient,
      });
      onNotify(`Usuario creado con éxito: ${form.username}`);
      setForm(EMPTY_FORM);
      setShowForm(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      const code = (err as { code?: string }).code;
      if (code === 'auth/email-already-in-use') {
        onNotify('Ese nombre de usuario ya está en uso. Elija otro.', 'error');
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

  const handleConfirmDelete = async () => {
    if (!deletingUser) return;
    if (!canDeleteStaff) {
      onNotify('No cuenta con permisos de administrador para eliminar personal', 'error');
      setDeletingUser(null);
      return;
    }

    setIsDeleting(true);
    try {
      await deleteUser(deletingUser.uid);
      onNotify(`Usuario eliminado correctamente: ${deletingUser.nombre}`);
      setDeletingUser(null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo eliminar el usuario';
      onNotify(message, 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <HisPanel
      title="Usuarios del hospital"
      subtitle="Alta, edición y gestión de cuentas del personal hospitalario"
      actions={
        <button type="button" onClick={() => setShowForm((v) => !v)} className="his-btn-primary">
          <Plus className="w-4 h-4" strokeWidth={2} />
          Nuevo usuario
        </button>
      }
    >
      {showForm && (
        <form onSubmit={handleCreate} className={`mb-6 p-5 border rounded-2xl shadow-sm grid gap-4 sm:grid-cols-2 ${theme.panel}`}>
          <div className="sm:col-span-2 border-b border-slate-200 dark:border-slate-700 pb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-mdc-blue dark:text-mdc-teal flex items-center gap-2">
              <User className="w-4 h-4" />
              Alta de Personal — Asignación de Usuario y Contraseña
            </h3>
            <span className="text-xs text-slate-500">Acceso simplificado sin correos</span>
          </div>

          <div className="sm:col-span-1">
            <label className={`block text-xs font-bold uppercase tracking-wider mb-1 ${theme.text}`}>
              Nombre de usuario (Login)
            </label>
            <input
              required
              placeholder="ej. dr.sanchez, recepcion1, enfermeria"
              value={form.username}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''),
                }))
              }
              className={`w-full px-3 py-2.5 border rounded-lg min-h-[44px] font-mono text-sm font-semibold ${theme.input}`}
            />
            <p className={`text-[11px] mt-1 ${theme.muted}`}>
              Identificador único que usará para ingresar a Medi-Swift.
            </p>
          </div>

          <div className="sm:col-span-1">
            <label className={`block text-xs font-bold uppercase tracking-wider mb-1 ${theme.text}`}>
              Contraseña de acceso
            </label>
            <input
              required
              type="password"
              minLength={6}
              placeholder="Mínimo 6 caracteres"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              className={`w-full px-3 py-2.5 border rounded-lg min-h-[44px] text-sm ${theme.input}`}
            />
            <p className={`text-[11px] mt-1 ${theme.muted}`}>
              Proporcione esta contraseña al personal para su primer ingreso.
            </p>
          </div>

          <div className="sm:col-span-2">
            <label className={`block text-xs font-bold uppercase tracking-wider mb-1 ${theme.text}`}>
              Nombre completo del empleado
            </label>
            <input
              required
              placeholder="Nombre y Apellidos del profesional o empleado"
              value={form.nombre}
              onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
              className={`w-full px-3 py-2.5 border rounded-lg min-h-[44px] ${theme.input}`}
            />
          </div>

          <div>
            <label className={`block text-xs font-bold uppercase tracking-wider mb-1 ${theme.text}`}>
              Rol hospitalario y permisos
            </label>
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
              className={`w-full px-3 py-2.5 border rounded-lg min-h-[44px] ${theme.input}`}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={`block text-xs font-bold uppercase tracking-wider mb-1 ${theme.text}`}>
              Teléfono o extensión
            </label>
            <input
              type="tel"
              placeholder="Extensión o teléfono de contacto"
              value={form.telefono}
              onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))}
              className={`w-full px-3 py-2.5 border rounded-lg min-h-[44px] ${theme.input}`}
            />
          </div>

          <div className="sm:col-span-2">
            <label className={`block text-xs font-bold uppercase tracking-wider mb-1 ${theme.text}`}>
              Área o departamento asignado
            </label>
            <input
              placeholder="ej. Urgencias, Triage, Hospitalización, Consulta Externa"
              value={form.area}
              onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
              className={`w-full px-3 py-2.5 border rounded-lg min-h-[44px] ${theme.input}`}
            />
          </div>

          {needsCedula && (
            <div className="sm:col-span-1">
              <label className={`block text-xs font-bold uppercase tracking-wider mb-1 text-amber-600 dark:text-amber-400`}>
                Cédula profesional (Obligatoria)
              </label>
              <input
                required
                placeholder="Número de cédula profesional"
                value={form.cedulaProfesional}
                onChange={(e) => setForm((f) => ({ ...f, cedulaProfesional: e.target.value }))}
                className={`w-full px-3 py-2.5 border rounded-lg min-h-[44px] font-mono ${theme.input}`}
              />
            </div>
          )}

          {(form.role === 'especialista' || form.role === 'cirujano') && (
            <div className="sm:col-span-1">
              <label className={`block text-xs font-bold uppercase tracking-wider mb-1 ${theme.text}`}>
                Especialidad médica
              </label>
              <input
                placeholder="ej. Traumatología y Ortopedia, Pediatría"
                value={form.especialidad}
                onChange={(e) => setForm((f) => ({ ...f, especialidad: e.target.value }))}
                className={`w-full px-3 py-2.5 border rounded-lg min-h-[44px] ${theme.input}`}
              />
            </div>
          )}

          {isSuperAdmin && form.role !== 'administradora' && (
            <>
              <div className="sm:col-span-2">
                <label className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 font-semibold cursor-pointer">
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
                      Permite a este empleado eliminar usuarios en el catálogo de personal (privilegio administrativo delegado).
                    </span>
                  </div>
                </label>
              </div>

              <div className="sm:col-span-2">
                <label className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/60 text-xs text-red-900 dark:text-red-200 font-semibold cursor-pointer">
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
                      Permite a este empleado eliminar expedientes e historias clínicas del censo hospitalario.
                    </span>
                  </div>
                </label>
              </div>
            </>
          )}

          <div className="sm:col-span-2 flex gap-3 pt-2">
            <button type="submit" disabled={saving} className="his-btn-primary">
              {saving ? 'Creando cuenta…' : 'Crear usuario'}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="his-btn-secondary">
              Cancelar
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className={theme.muted}>Cargando catálogo de usuarios…</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm his-data-table">
            <thead>
              <tr className={`text-left text-xs uppercase tracking-wide ${theme.muted} border-b`}>
                <th className="py-2.5 pr-4">Usuario (Login)</th>
                <th className="py-2.5 pr-4">Nombre de personal</th>
                <th className="py-2.5 pr-4">Rol en hospital</th>
                <th className="py-2.5 pr-4 hidden md:table-cell">Área</th>
                <th className="py-2.5 pr-4 hidden md:table-cell">Teléfono</th>
                <th className="py-2.5 pr-4 hidden lg:table-cell">Cédula</th>
                <th className="py-2.5 pr-4">Estado</th>
                <th className="py-2.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const userTag = u.username || emailToUsername(u.email);
                const isCurrentUser = u.uid === currentUserProfile?.uid;
                const isProtectedAdmin = u.role === 'administradora' && !isSuperAdmin;

                return (
                  <tr key={u.uid} className="border-b border-slate-100 dark:border-slate-700/60 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700">
                          {userTag}
                        </span>
                        {u.isDemoAccount && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-semibold">
                            Demo
                          </span>
                        )}
                        {u.canDeleteStaff && u.role !== 'administradora' && (
                          <span
                            className="text-[9px] px-1.5 py-0.2 rounded bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 font-bold"
                            title="Permiso delegado por Administrador para eliminar personal"
                          >
                            Permiso Admin
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-bold text-slate-900 dark:text-slate-100">{u.nombre}</div>
                      {u.especialidad && (
                        <div className={`text-[11px] ${theme.muted}`}>{u.especialidad}</div>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-mdc-blue/10 text-mdc-blue dark:bg-teal-950/40 dark:text-teal-300 text-xs font-bold border border-mdc-blue/20 dark:border-teal-700/40">
                        {ROLE_LABELS[u.role]}
                      </span>
                    </td>
                    <td className={`py-3 pr-4 hidden md:table-cell ${theme.muted}`}>{u.area || '—'}</td>
                    <td className={`py-3 pr-4 hidden md:table-cell ${theme.muted}`}>{u.telefono || '—'}</td>
                    <td className={`py-3 pr-4 hidden lg:table-cell font-mono text-xs ${theme.muted}`}>
                      {u.cedulaProfesional || '—'}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                          u.activo
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                        }`}
                      >
                        {u.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingUser(u)}
                          className="his-btn-secondary text-xs py-1 px-2.5 flex items-center gap-1 cursor-pointer"
                          title="Editar datos del empleado"
                        >
                          <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                          Editar
                        </button>

                        {canDeleteStaff && !isCurrentUser && !isProtectedAdmin && (
                          <button
                            type="button"
                            onClick={() => setDeletingUser(u)}
                            className="p-1.5 rounded-lg text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-800 transition cursor-pointer"
                            title={`Eliminar cuenta de ${u.nombre} (Solo Administrador y designados)`}
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal de Edición */}
      {editingUser && (
        <EditUserModal
          user={editingUser}
          theme={theme}
          isSuperAdmin={isSuperAdmin}
          onClose={() => setEditingUser(null)}
          onSave={handleEditSave}
        />
      )}

      {/* Modal de Confirmación de Eliminación */}
      {deletingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden p-6 space-y-4 ${theme.panel}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="p-3 rounded-2xl bg-red-100 dark:bg-red-950/60 text-red-600">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <button
                type="button"
                onClick={() => setDeletingUser(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1">
              <h3 id="delete-modal-title" className="text-base font-black text-slate-900 dark:text-white">
                ¿Eliminar usuario del sistema?
              </h3>
              <p className={`text-xs ${theme.muted}`}>
                Acción autorizada para el Administrador o personal designado. Se revocará de inmediato el acceso de este empleado a la plataforma hospitalaria.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
              <div>
                <strong>Empleado:</strong> {deletingUser.nombre}
              </div>
              <div>
                <strong>Usuario (Login):</strong> <span className="font-mono">{deletingUser.username || emailToUsername(deletingUser.email)}</span>
              </div>
              <div>
                <strong>Rol:</strong> {ROLE_LABELS[deletingUser.role]}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingUser(null)}
                className="his-btn-secondary text-xs px-4 py-2"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold text-xs shadow transition flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isDeleting ? 'Eliminando…' : 'Sí, eliminar usuario'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </HisPanel>
  );
}