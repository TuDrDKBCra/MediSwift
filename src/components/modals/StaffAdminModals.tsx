import { useState, useEffect, type FormEvent } from 'react';
import type { Theme } from '../../types';
import type { StaffMember, StaffRole, StaffTurno } from '../../types/staff';
import {
  STAFF_ROLE_LABELS,
  STAFF_TURNO_LABELS,
  CLINICAL_AREAS,
  requiresCedulaProfesional,
  requiresEspecialidad,
  mapStaffRoleToUserRole,
} from '../../types/staff';
import { User, X, Check, AlertTriangle, Trash2 } from '../../constants/icons';

interface StaffEditModalProps {
  theme: Theme;
  initialData?: StaffMember | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Omit<StaffMember, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void> | void;
}

export function StaffEditModal({
  theme,
  initialData,
  isOpen,
  onClose,
  onSave,
}: StaffEditModalProps) {
  const isEditing = Boolean(initialData?.id);

  const [nombre, setNombre] = useState(initialData?.nombre ?? '');
  const [rol, setRol] = useState<StaffRole>(initialData?.rol ?? 'medico');
  const [rolLabel, setRolLabel] = useState(initialData?.rolLabel ?? '');
  const [cedulaProfesional, setCedulaProfesional] = useState(initialData?.cedulaProfesional ?? '');
  const [especialidad, setEspecialidad] = useState(initialData?.especialidad ?? '');
  const [turno, setTurno] = useState<StaffTurno>(initialData?.turno ?? 'matutino');
  const [telefono, setTelefono] = useState(initialData?.telefono ?? '');
  const [email, setEmail] = useState(initialData?.email ?? '');
  const [areasAsignadas, setAreasAsignadas] = useState<string[]>(
    initialData?.areasAsignadas ?? (initialData?.area ? [initialData.area] : ['urgencias']),
  );
  const [isQuickSwitch, setIsQuickSwitch] = useState(initialData?.isQuickSwitch ?? true);
  const [activo, setActivo] = useState(initialData?.activo !== false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setNombre(initialData?.nombre ?? '');
      setRol(initialData?.rol ?? 'medico');
      setRolLabel(initialData?.rolLabel ?? '');
      setCedulaProfesional(initialData?.cedulaProfesional ?? '');
      setEspecialidad(initialData?.especialidad ?? '');
      setTurno(initialData?.turno ?? 'matutino');
      setTelefono(initialData?.telefono ?? '');
      setEmail(initialData?.email ?? '');
      setAreasAsignadas(
        initialData?.areasAsignadas ?? (initialData?.area ? [initialData.area] : ['urgencias']),
      );
      setIsQuickSwitch(initialData?.isQuickSwitch ?? true);
      setActivo(initialData?.activo !== false);
      setError(null);
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const cedulaRequired = requiresCedulaProfesional(rol);
  const especialidadRequired = requiresEspecialidad(rol);

  const handleToggleArea = (areaId: string) => {
    setAreasAsignadas((prev) =>
      prev.includes(areaId) ? prev.filter((a) => a !== areaId) : [...prev, areaId],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!nombre.trim()) {
      setError('El nombre completo del personal es obligatorio.');
      return;
    }

    if (cedulaRequired && !cedulaProfesional.trim()) {
      setError(`La Cédula Profesional es obligatoria para el rol de ${STAFF_ROLE_LABELS[rol]}.`);
      return;
    }

    setSaving(true);
    try {
      const primaryArea =
        areasAsignadas.length > 0
          ? CLINICAL_AREAS.find((a) => a.id === areasAsignadas[0])?.label || areasAsignadas[0]
          : undefined;

      await onSave({
        nombre: nombre.trim(),
        rol,
        role: mapStaffRoleToUserRole(rol),
        rolLabel: rolLabel.trim() || STAFF_ROLE_LABELS[rol],
        cedulaProfesional: cedulaProfesional.trim() || undefined,
        especialidad: especialidad.trim() || undefined,
        turno,
        areasAsignadas,
        area: primaryArea,
        telefono: telefono.trim() || undefined,
        email: email.trim() || undefined,
        activo,
        isQuickSwitch,
        avatarUrl: initialData?.avatarUrl || '',
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar datos del personal.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className={`w-full max-w-2xl rounded-2xl border p-6 shadow-2xl max-h-[92vh] overflow-y-auto ${theme.panel}`}>
        <div className="flex items-center justify-between border-b pb-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-mdc-blue/10 text-mdc-blue dark:bg-sky-900/30 dark:text-sky-400">
              <User className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className={`text-lg font-bold ${theme.text}`}>
                {isEditing ? 'Editar Personal / Subcuenta' : 'Dar de Alta Personal Clínico'}
              </h2>
              <p className={`text-xs ${theme.muted}`}>
                Configure los accesos, credenciales oficiales y turnos de atención
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Row 1: Nombre & Rol */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                Nombre Completo con Título <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Título y nombre completo"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${theme.input}`}
                required
              />
            </div>

            <div>
              <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                Rol Clínico / Operativo <span className="text-rose-500">*</span>
              </label>
              <select
                value={rol}
                onChange={(e) => {
                  const newRol = e.target.value as StaffRole;
                  setRol(newRol);
                  setRolLabel(STAFF_ROLE_LABELS[newRol]);
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${theme.input}`}
              >
                {(Object.keys(STAFF_ROLE_LABELS) as StaffRole[])
                  .filter((r) => r !== 'administradora')
                  .map((r) => (
                    <option key={r} value={r}>
                      {STAFF_ROLE_LABELS[r]}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {/* Row 2: Cédula & Especialidad */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className={`block text-xs font-bold uppercase ${theme.text}`}>
                  Cédula Profesional {cedulaRequired && <span className="text-rose-500">*</span>}
                </label>
                {cedulaRequired && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 font-semibold">
                    Requerido para expediente clínico
                  </span>
                )}
              </div>
              <input
                type="text"
                value={cedulaProfesional}
                onChange={(e) => setCedulaProfesional(e.target.value)}
                placeholder="Número oficial de cédula profesional"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${theme.input}`}
              />
            </div>

            <div>
              <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                Especialidad Médica / Título {especialidadRequired && <span className="text-amber-500">*</span>}
              </label>
              <input
                type="text"
                value={especialidad}
                onChange={(e) => setEspecialidad(e.target.value)}
                placeholder="Especialidad médica o área clínica"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${theme.input}`}
              />
            </div>
          </div>

          {/* Row 3: Turno & Teléfono */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                Turno de Asignación
              </label>
              <select
                value={turno}
                onChange={(e) => setTurno(e.target.value as StaffTurno)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${theme.input}`}
              >
                {(Object.keys(STAFF_TURNO_LABELS) as StaffTurno[]).map((t) => (
                  <option key={t} value={t}>
                    {STAFF_TURNO_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                Teléfono Institucional / Extensión
              </label>
              <input
                type="text"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="Número telefónico y extensión"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${theme.input}`}
              />
            </div>
          </div>

          {/* Row 4: Email */}
          <div>
            <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
              Correo Institucional
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo.institucional@dominio.com"
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${theme.input}`}
            />
          </div>

          {/* Row 5: Áreas Asignadas */}
          <div>
            <label className={`block text-xs font-bold uppercase mb-2 ${theme.text}`}>
              Áreas Clínicas Autorizadas
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CLINICAL_AREAS.map((area) => {
                const selected = areasAsignadas.includes(area.id);
                return (
                  <button
                    key={area.id}
                    type="button"
                    onClick={() => handleToggleArea(area.id)}
                    className={`flex items-center gap-2 p-2 rounded-xl border text-xs font-semibold text-left transition-all ${
                      selected
                        ? 'bg-mdc-blue/10 border-mdc-blue text-mdc-blue dark:bg-sky-950/40 dark:border-sky-500 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                        selected
                          ? 'bg-mdc-blue text-white border-mdc-blue'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                    </div>
                    <span className="truncate">{area.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 6: Toggles (Quick Switch & Activo) */}
          <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3 border-t">
            <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
              <input
                type="checkbox"
                checked={isQuickSwitch}
                onChange={(e) => setIsQuickSwitch(e.target.checked)}
                className="w-4 h-4 rounded text-mdc-blue focus:ring-mdc-blue"
              />
              <div>
                <span className={`block text-xs font-bold ${theme.text}`}>Cambio Rápido</span>
                <span className={`block text-[11px] ${theme.muted}`}>
                  Mostrar en selector rápido de turno
                </span>
              </div>
            </label>

            <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
              <input
                type="checkbox"
                checked={activo}
                onChange={(e) => setActivo(e.target.checked)}
                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
              />
              <div>
                <span className={`block text-xs font-bold ${theme.text}`}>Estado Activo</span>
                <span className={`block text-[11px] ${theme.muted}`}>
                  Disponible para asignar notas y firmas
                </span>
              </div>
            </label>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-mdc-blue hover:bg-mdc-blue/90 text-white text-sm font-bold shadow-md transition-all disabled:opacity-50"
            >
              {saving ? 'Guardando…' : isEditing ? 'Guardar Cambios' : 'Dar de Alta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface StaffDeleteModalProps {
  theme: Theme;
  staff: StaffMember | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
}

export function StaffDeleteModal({
  theme,
  staff,
  isOpen,
  onClose,
  onConfirm,
}: StaffDeleteModalProps) {
  const [deleting, setDeleting] = useState(false);

  if (!isOpen || !staff) return null;

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className={`w-full max-w-md rounded-2xl border border-rose-200 dark:border-rose-900/60 p-6 shadow-2xl ${theme.panel}`}>
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
            <Trash2 className="w-6 h-6" strokeWidth={2} />
          </div>
          <div>
            <h3 className={`text-base font-bold ${theme.text}`}>Eliminar Personal</h3>
            <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
              Esta acción no se puede deshacer
            </p>
          </div>
        </div>

        <p className={`text-sm mb-4 leading-relaxed ${theme.text}`}>
          ¿Está seguro de que desea eliminar a{' '}
          <strong className="text-rose-600 dark:text-rose-400">{staff.nombre}</strong> (
          {STAFF_ROLE_LABELS[staff.rol] || staff.rolLabel || staff.rol}) de la plantilla hospitalaria?
        </p>

        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/40 text-amber-800 dark:text-amber-300 text-xs mb-5">
          <strong>Consejo:</strong> Si este empleado ya no labora en el hospital pero requiere
          conservar su firma en notas históricas, considere <strong>desactivarlo</strong> en lugar de
          eliminarlo.
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirm}
            className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold shadow-md transition-all disabled:opacity-50"
          >
            {deleting ? 'Eliminando…' : 'Eliminar Definitivamente'}
          </button>
        </div>
      </div>
    </div>
  );
}

