import { useState, useMemo } from 'react';
import type { Theme } from '../../types';
import type { StaffMember, StaffTurno } from '../../types/staff';
import { STAFF_ROLE_LABELS, STAFF_TURNO_LABELS } from '../../types/staff';
import { ROLE_LABELS } from '../../constants/permissions';
import type { UserRole } from '../../types/auth';
import { User, Zap, X, Clock, Award } from '../../constants/icons';

export interface IdentitySelectModalProps {
  theme: Theme;
  role: UserRole;
  staffOptions: StaffMember[];
  loading?: boolean;
  onConfirm: (
    staffId: string,
    staffNombre: string,
    area?: string,
    cedulaProfesional?: string,
    especialidad?: string,
  ) => void;
  onClose?: () => void;
}

export function IdentitySelectModal({
  theme,
  role,
  staffOptions,
  loading,
  onConfirm,
  onClose,
}: IdentitySelectModalProps) {
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [filterTurno, setFilterTurno] = useState<string>('all');

  const activeStaff = useMemo(
    () => staffOptions.filter((s) => s.activo !== false),
    [staffOptions],
  );

  const quickSwitchOptions = useMemo(
    () => activeStaff.filter((s) => s.isQuickSwitch),
    [activeStaff],
  );

  const filteredStaff = useMemo(() => {
    if (filterTurno === 'all') return activeStaff;
    return activeStaff.filter((s) => s.turno === filterTurno);
  }, [activeStaff, filterTurno]);

  const selectedMember = activeStaff.find((s) => s.id === selectedStaffId);

  const handleSelectAndConfirm = (member: StaffMember) => {
    const area = member.area || (member.areasAsignadas && member.areasAsignadas[0]) || undefined;
    onConfirm(member.id, member.nombre, area, member.cedulaProfesional, member.especialidad);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl ${theme.panel}`}>
        {/* Header */}
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-mdc-blue/10 text-mdc-blue dark:bg-sky-900/30 dark:text-sky-400">
              <User className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className={`text-base font-bold ${theme.text}`}>Identificación de Turno</h2>
              <p className={`text-xs ${theme.muted}`}>
                Seleccione el/la operador/a para registrar firmas digitales y notas clínicas
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {loading ? (
          <div className="py-8 text-center">
            <p className={`text-xs ${theme.muted}`}>Cargando directorio de personal…</p>
          </div>
        ) : activeStaff.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <p className="text-amber-700 dark:text-amber-300 text-xs font-semibold">
              No hay personal activo registrado para este rol ({ROLE_LABELS[role] || role}).
            </p>
            <p className={`text-[11px] ${theme.muted}`}>
              Agregue o active integrantes en la pestaña "Personal y Subcuentas" de Configuración de
              Cuenta.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Quick Switch Badges */}
            {quickSwitchOptions.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  <span className={`text-[11px] font-bold uppercase tracking-wider ${theme.muted}`}>
                    Cambio Rápido de Turno
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {quickSwitchOptions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleSelectAndConfirm(s)}
                      className={`flex flex-col p-2.5 rounded-xl border text-left transition-all hover:scale-[1.01] ${
                        selectedStaffId === s.id
                          ? 'border-mdc-blue bg-mdc-blue/10 dark:border-sky-500 dark:bg-sky-950/40'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 bg-slate-50 dark:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`font-bold text-xs truncate ${theme.text}`}>
                          {s.nombre}
                        </span>
                        <Zap className="w-3 h-3 text-amber-500 shrink-0" />
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {s.especialidad || STAFF_ROLE_LABELS[s.rol] || s.rolLabel || s.rol}
                      </span>
                      {s.cedulaProfesional && (
                        <span className="text-[9px] font-mono text-slate-400 mt-0.5">
                          Céd: {s.cedulaProfesional}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Turno Filter & Dropdown */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between mb-1.5">
                <label className={`block text-xs font-bold uppercase ${theme.text}`}>
                  Directorio Completo
                </label>
                <div className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-slate-400" />
                  <select
                    value={filterTurno}
                    onChange={(e) => setFilterTurno(e.target.value)}
                    className="text-[11px] px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-slate-600 dark:text-slate-300"
                  >
                    <option value="all">Todos los turnos</option>
                    {(Object.keys(STAFF_TURNO_LABELS) as StaffTurno[]).map((t) => (
                      <option key={t} value={t}>
                        {STAFF_TURNO_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <select
                value={selectedStaffId}
                onChange={(e) => setSelectedStaffId(e.target.value)}
                className={`w-full px-3 py-2.5 rounded-xl border text-xs min-h-[44px] ${theme.input}`}
              >
                <option value="">— Seleccione el nombre del profesional —</option>
                {filteredStaff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre} {s.especialidad ? `(${s.especialidad})` : `(${STAFF_ROLE_LABELS[s.rol] || s.rol})`}
                    {s.cedulaProfesional ? ` · Céd: ${s.cedulaProfesional}` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Selected preview details */}
            {selectedMember && (
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 space-y-1 text-xs">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-mdc-blue" />
                  <span className={`font-bold ${theme.text}`}>{selectedMember.nombre}</span>
                </div>
                {selectedMember.cedulaProfesional && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    <strong>Cédula Profesional:</strong> {selectedMember.cedulaProfesional}
                  </p>
                )}
                {selectedMember.especialidad && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    <strong>Especialidad:</strong> {selectedMember.especialidad}
                  </p>
                )}
                {selectedMember.turno && (
                  <p className="text-[11px] text-slate-500">
                    <strong>Turno:</strong> {STAFF_TURNO_LABELS[selectedMember.turno]}
                  </p>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
              )}
              <button
                type="button"
                disabled={!selectedMember}
                onClick={() => selectedMember && handleSelectAndConfirm(selectedMember)}
                className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-mdc-blue hover:bg-mdc-blue/90 text-white text-xs font-bold shadow-md transition-all disabled:opacity-50"
              >
                Confirmar Identidad de Turno
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

