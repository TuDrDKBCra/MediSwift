import { useState, useRef } from 'react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import type { HospitalBed, BedMaintenanceStatus, BedType, ClinicalAreaId } from '../../types/beds';
import { HOSPITAL_CLINICAL_AREAS } from '../../types/beds';
import type { Patient, Theme } from '../../types';
import { prioridadStyles } from '../../theme/hospitalTheme';
import { ageLabel } from '../../utils/patientAge';
import {
  X,
  Bed,
  Plus,
  Pencil,
  Trash2,
  AlertTriangle,
  ArrowRight,
  Search,
  Check,
} from '../../constants/icons';

// ==========================================
// MODAL: ADD / EDIT BED
// ==========================================
interface BedFormModalProps {
  bed?: HospitalBed | null;
  defaultAreaId?: ClinicalAreaId;
  theme: Theme;
  onSave: (bedData: Omit<HospitalBed, 'id' | 'updatedAt'> & { id?: string }) => Promise<void>;
  onClose: () => void;
}

export function BedFormModal({
  bed,
  defaultAreaId = 'urgencias',
  theme,
  onSave,
  onClose,
}: BedFormModalProps) {
  const trapRef = useRef<HTMLDivElement>(null);
  useFocusTrap(true, trapRef, { onEscape: onClose });
  const isEditing = !!bed;

  const [code, setCode] = useState(bed?.code || '');
  const [label, setLabel] = useState(bed?.label || '');
  const [areaId, setAreaId] = useState<ClinicalAreaId>(bed?.areaId || defaultAreaId);
  const [room, setRoom] = useState(bed?.room || '');
  const [type, setType] = useState<BedType>(bed?.type || 'cama');
  const [status, setStatus] = useState<BedMaintenanceStatus>(bed?.status || 'disponible');
  const [notes, setNotes] = useState(bed?.notes || '');
  const [equipment, setEquipment] = useState({
    oxigeno: bed?.equipment?.oxigeno ?? true,
    monitor: bed?.equipment?.monitor ?? false,
    ventilador: bed?.equipment?.ventilador ?? false,
    bombaInfusion: bed?.equipment?.bombaInfusion ?? false,
    aspirador: bed?.equipment?.aspirador ?? false,
    desfibrilador: bed?.equipment?.desfibrilador ?? false,
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedAreaConfig = HOSPITAL_CLINICAL_AREAS.find((a) => a.id === areaId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !label.trim() || !room.trim()) {
      setError('Por favor complete los campos obligatorios (Código, Nombre y Habitación/Ubicación).');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        ...(bed?.id ? { id: bed.id } : {}),
        code: code.trim().toUpperCase(),
        label: label.trim(),
        areaId,
        areaLabel: selectedAreaConfig?.name || areaId,
        room: room.trim(),
        type,
        status,
        equipment,
        notes: notes.trim() || undefined,
        ...(bed?.patientId ? {
          patientId: bed.patientId,
          patientNombre: bed.patientNombre,
          patientPrioridad: bed.patientPrioridad,
          patientEstado: bed.patientEstado,
          assignedAt: bed.assignedAt,
          assignedBy: bed.assignedBy,
        } : {}),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar la cama');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      ref={trapRef}
    >
      <div className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden p-6 space-y-4 max-h-[92vh] flex flex-col ${theme.panel}`}>
        <div className="flex items-center justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-500/20 text-teal-600 dark:text-teal-400 border border-teal-500/30">
              {isEditing ? <Pencil className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {isEditing ? 'Editar Cama / Camilla' : 'Nueva Cama / Camilla'}
              </h3>
              <p className={`text-xs ${theme.muted}`}>
                {isEditing ? `Modificar configuración de ${bed?.label}` : 'Registrar nueva unidad hospitalaria'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 flex-1 overflow-y-auto pr-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="f_label" className="block text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 mb-1">
                Código / Identificador *
              </label>
              <input id="f_label" type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Ej. URG-07, H-107"
                required
                className={`w-full text-xs font-mono font-bold rounded-xl px-3 py-2 border ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 mb-1">
                Nombre Visible / Etiqueta *
              </label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Ej. Cama Urgencias 7"
                required
                className={`w-full text-xs font-bold rounded-xl px-3 py-2 border ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 mb-1">
                Área Clínica *
              </label>
              <select
                value={areaId}
                onChange={(e) => setAreaId(e.target.value as ClinicalAreaId)}
                className={`w-full text-xs font-bold rounded-xl px-3 py-2 border ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
              >
                {HOSPITAL_CLINICAL_AREAS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 mb-1">
                Habitación / Cubículo *
              </label>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="Ej. Cubículo 7, Hab. 107"
                required
                className={`w-full text-xs font-medium rounded-xl px-3 py-2 border ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 mb-1">
                Tipo de Unidad
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as BedType)}
                className={`w-full text-xs font-bold rounded-xl px-3 py-2 border ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
              >
                <option value="cama">Cama Hospitalaria</option>
                <option value="camilla">Camilla de Urgencias</option>
                <option value="cuna">Cuna Pediátrica</option>
                <option value="incubadora">Incubadora Neonatal</option>
                <option value="sillon">Sillón de Triage / Reposo</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 mb-1">
                Estado Inicial
              </label>
              <select
                value={status}
                disabled={bed?.status === 'ocupada'}
                onChange={(e) => setStatus(e.target.value as BedMaintenanceStatus)}
                className={`w-full text-xs font-bold rounded-xl px-3 py-2 border ${theme.input} focus:ring-2 focus:ring-mdc-teal disabled:opacity-60`}
              >
                <option value="disponible">🟢 Disponible</option>
                <option value="limpieza">🧹 En Limpieza</option>
                <option value="mantenimiento">🔧 En Mantenimiento</option>
                <option value="reservada">📌 Reservada</option>
                {bed?.status === 'ocupada' && <option value="ocupada">👤 Ocupada con Paciente</option>}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 mb-1.5">
              Equipamiento Médico Instalado
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={equipment.oxigeno}
                  onChange={(e) => setEquipment((prev) => ({ ...prev, oxigeno: e.target.checked }))}
                  className="rounded text-teal-600 focus:ring-teal-500"
                />
                <span>💨 Oxígeno (O2)</span>
              </label>

              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={equipment.monitor}
                  onChange={(e) => setEquipment((prev) => ({ ...prev, monitor: e.target.checked }))}
                  className="rounded text-teal-600 focus:ring-teal-500"
                />
                <span>📊 Monitor Signos</span>
              </label>

              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={equipment.ventilador}
                  onChange={(e) => setEquipment((prev) => ({ ...prev, ventilador: e.target.checked }))}
                  className="rounded text-teal-600 focus:ring-teal-500"
                />
                <span>🫁 Ventilador Mec.</span>
              </label>

              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={equipment.bombaInfusion}
                  onChange={(e) => setEquipment((prev) => ({ ...prev, bombaInfusion: e.target.checked }))}
                  className="rounded text-teal-600 focus:ring-teal-500"
                />
                <span>💉 Bomba Infusión</span>
              </label>

              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={equipment.aspirador}
                  onChange={(e) => setEquipment((prev) => ({ ...prev, aspirador: e.target.checked }))}
                  className="rounded text-teal-600 focus:ring-teal-500"
                />
                <span>🌪️ Aspirador Vacío</span>
              </label>

              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={equipment.desfibrilador}
                  onChange={(e) => setEquipment((prev) => ({ ...prev, desfibrilador: e.target.checked }))}
                  className="rounded text-teal-600 focus:ring-teal-500"
                />
                <span>⚡ Desfibrilador</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 mb-1">
              Notas Clínicas / Restricciones (Opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Aislamiento por contacto, presión negativa"
              className={`w-full text-xs rounded-xl px-3 py-2 border ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-mdc-teal hover:bg-teal-600 active:bg-teal-700 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5"
            >
              {saving ? 'Guardando…' : isEditing ? 'Guardar Cambios' : 'Crear Cama'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// MODAL: DELETE BED CONFIRMATION
// ==========================================
interface DeleteBedModalProps {
  bed: HospitalBed;
  theme: Theme;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

export function DeleteBedModal({ bed, theme, onConfirm, onClose }: DeleteBedModalProps) {
  const trapRef = useRef<HTMLDivElement>(null);
  useFocusTrap(true, trapRef, { onEscape: onClose });
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOccupied = bed.status === 'ocupada' || !!bed.patientId;

  const handleConfirm = async () => {
    setDeleting(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar la cama');
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      ref={trapRef}
    >
      <div className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden p-6 space-y-4 ${theme.panel}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="p-3 rounded-2xl bg-red-100 dark:bg-red-950/60 text-red-600">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1">
          <h3 className="text-base font-black text-slate-900 dark:text-white">
            ¿Eliminar {bed.label}?
          </h3>
          <p className={`text-xs ${theme.muted}`}>
            Esta acción retirará la cama permanentemente del censo y del mapa hospitalario.
          </p>
        </div>

        {isOccupied && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-xs space-y-1">
            <strong>⚠️ Atención:</strong> La cama actualmente cuenta con un paciente asignado (
            <span className="font-bold">{bed.patientNombre}</span>). Se recomienda desasignar o trasladar al paciente antes de eliminar la unidad.
          </div>
        )}

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
          <div>
            <strong>Código:</strong> <span className="font-mono font-bold text-teal-600 dark:text-teal-400">{bed.code}</span>
          </div>
          <div>
            <strong>Área:</strong> {bed.areaLabel || bed.areaId}
          </div>
          <div>
            <strong>Ubicación:</strong> {bed.room}
          </div>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 text-red-600 text-xs">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirm}
            className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold text-xs shadow transition flex items-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" />
            <span>{deleting ? 'Eliminando…' : 'Sí, eliminar cama'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// MODAL: ASSIGN PATIENT TO BED
// ==========================================
interface AssignPatientModalProps {
  bed: HospitalBed;
  patients: Patient[];
  theme: Theme;
  onAssign: (patient: Patient) => Promise<void>;
  onClose: () => void;
}

export function AssignPatientModal({
  bed,
  patients,
  theme,
  onAssign,
  onClose,
}: AssignPatientModalProps) {
  const trapRef = useRef<HTMLDivElement>(null);
  useFocusTrap(true, trapRef, { onEscape: onClose });
  const [searchTerm, setSearchTerm] = useState('');
  const [assigning, setAssigning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Active hospital patients not discharged
  const activePatients = patients.filter((p) => p.estado !== 'Alta');

  const filteredPatients = activePatients.filter((p) => {
    const q = searchTerm.toLowerCase().trim();
    if (!q) return true;
    return (
      p.nombre.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q) ||
      (p.aseguradora && p.aseguradora.toLowerCase().includes(q)) ||
      p.estado.toLowerCase().includes(q)
    );
  });

  const handleSelect = async (patient: Patient) => {
    setAssigning(patient.id);
    setError(null);
    try {
      await onAssign(patient);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al asignar paciente a la cama');
      setAssigning(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      ref={trapRef}
    >
      <div className={`w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden p-6 space-y-4 max-h-[88vh] flex flex-col ${theme.panel}`}>
        <div className="flex items-center justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30">
              <Bed className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Asignar Paciente a {bed.label}
              </h3>
              <p className={`text-xs ${theme.muted}`}>
                {bed.room} · {bed.areaLabel || bed.areaId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 text-red-600 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por nombre, folio o aseguradora…"
            className={`w-full pl-9 pr-4 py-2 text-xs rounded-xl border ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
          />
        </div>

        <div className="space-y-2 flex-1 overflow-y-auto pr-1">
          {filteredPatients.length === 0 ? (
            <p className={`text-center py-8 text-xs ${theme.muted}`}>
              No se encontraron pacientes activos disponibles para asignación.
            </p>
          ) : (
            filteredPatients.map((p) => {
              const isAssignedToThisBed = p.camaId === bed.id || bed.patientId === p.id;
              const hasAnotherBed = !!p.camaId && p.camaId !== bed.id;

              return (
                <div
                  key={p.id}
                  onClick={() => handleSelect(p)}
                  className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-3 ${
                    isAssignedToThisBed
                      ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-950/30 ring-1 ring-teal-500'
                      : 'hover:border-mdc-teal ' + (theme.panelAlt || 'bg-slate-50 dark:bg-slate-800/60')
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[11px] font-bold text-teal-600 dark:text-teal-400 bg-teal-500/10 px-1.5 py-0.5 rounded">
                        {p.id}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${prioridadStyles[p.prioridad]}`}>
                        {p.prioridad}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                        {p.estado}
                      </span>
                      {hasAnotherBed && (
                        <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/30">
                          Reasignar (actual: {p.camaLabel || p.camaId})
                        </span>
                      )}
                    </div>
                    <h4 className="text-xs font-black text-slate-900 dark:text-white truncate">{p.nombre}</h4>
                    <p className={`text-[11px] ${theme.muted}`}>
                      {ageLabel(p)} · {p.aseguradora || 'Particular'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={assigning === p.id}
                    className="px-3 py-1.5 rounded-lg bg-mdc-teal hover:bg-teal-600 text-white font-bold text-xs transition shrink-0 flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{assigning === p.id ? 'Asignando…' : 'Asignar'}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// MODAL: TRANSFER BED (BED-TO-BED)
// ==========================================
interface TransferBedModalProps {
  fromBed: HospitalBed;
  availableBeds: HospitalBed[];
  patients: Patient[];
  theme: Theme;
  onTransfer: (toBedId: string, reason: string) => Promise<void>;
  onClose: () => void;
}

export function TransferBedModal({
  fromBed,
  availableBeds,
  patients,
  theme,
  onTransfer,
  onClose,
}: TransferBedModalProps) {
  const trapRef = useRef<HTMLDivElement>(null);
  useFocusTrap(true, trapRef, { onEscape: onClose });
  const [selectedToBedId, setSelectedToBedId] = useState<string>('');
  const [reason, setReason] = useState('Pase por evolución clínica y asignación de área');
  const [transferring, setTransferring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Eligible destination beds: not the current bed, and either disponible or limpieza/reservada
  const targetBeds = availableBeds.filter((b) => b.id !== fromBed.id && b.status !== 'ocupada');

  const currentPatient = patients.find((p) => p.id === fromBed.patientId) || {
    id: fromBed.patientId || '—',
    nombre: fromBed.patientNombre || 'Paciente en Cama',
    prioridad: fromBed.patientPrioridad || 'Verde',
    estado: fromBed.patientEstado || 'En atención',
  };

  const handleTransfer = async () => {
    if (!selectedToBedId) {
      setError('Seleccione una cama de destino para el traslado.');
      return;
    }

    setTransferring(true);
    setError(null);
    try {
      await onTransfer(selectedToBedId, reason);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al realizar el traslado de cama');
      setTransferring(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      ref={trapRef}
    >
      <div className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden p-6 space-y-4 max-h-[90vh] flex flex-col ${theme.panel}`}>
        <div className="flex items-center justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-purple-500/20 text-purple-600 dark:text-purple-400 border border-purple-500/30">
              <ArrowRight className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Traslado de Cama / Reubicación
              </h3>
              <p className={`text-xs ${theme.muted}`}>
                Transferencia clínica y reasignación de ubicación física
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 text-red-600 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className={`uppercase font-bold text-[10px] ${theme.muted}`}>Paciente a trasladar:</span>
            <span className="font-mono text-[10px] font-bold text-teal-500">{currentPatient.id}</span>
          </div>
          <h4 className="font-extrabold text-slate-900 dark:text-white text-sm">{currentPatient.nombre}</h4>
          <div className="text-[11px] flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
            <span>Ubicación actual:</span>
            <strong className="text-slate-900 dark:text-white">{fromBed.label} ({fromBed.room})</strong>
            <span>·</span>
            <span>{fromBed.areaLabel || fromBed.areaId}</span>
          </div>
        </div>

        <div className="space-y-3 flex-1 overflow-y-auto pr-1">
          <div>
            <label className="block text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 mb-1">
              Seleccionar Cama Destino *
            </label>
            {targetBeds.length === 0 ? (
              <p className="p-3 text-xs rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-300">
                No hay camas disponibles para traslado en este momento.
              </p>
            ) : (
              <select
                value={selectedToBedId}
                onChange={(e) => setSelectedToBedId(e.target.value)}
                className={`w-full text-xs font-bold rounded-xl px-3 py-2.5 border ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
              >
                <option value="">-- Seleccionar cama destino --</option>
                {HOSPITAL_CLINICAL_AREAS.map((area) => {
                  const areaBeds = targetBeds.filter((b) => b.areaId === area.id);
                  if (areaBeds.length === 0) return null;
                  return (
                    <optgroup key={area.id} label={area.name}>
                      {areaBeds.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.code} — {b.label} ({b.room}) [{b.status.toUpperCase()}]
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            )}
          </div>

          <div>
            <label className="block text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 mb-1">
              Motivo o Justificación del Traslado
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ej. Pase a piso de hospitalización por estabilización médica"
              className={`w-full text-xs rounded-xl p-2.5 border ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            disabled={transferring}
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={transferring || !selectedToBedId}
            onClick={handleTransfer}
            className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 active:bg-purple-800 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5 disabled:opacity-50"
          >
            <ArrowRight className="w-4 h-4" />
            <span>{transferring ? 'Trasladando…' : 'Confirmar Traslado'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// MODAL: QUICK BED STATUS CHANGER
// ==========================================
interface BedStatusModalProps {
  bed: HospitalBed;
  theme: Theme;
  onUpdateStatus: (status: BedMaintenanceStatus, notes?: string) => Promise<void>;
  onClose: () => void;
}

export function BedStatusModal({
  bed,
  theme,
  onUpdateStatus,
  onClose,
}: BedStatusModalProps) {
  const trapRef = useRef<HTMLDivElement>(null);
  useFocusTrap(true, trapRef, { onEscape: onClose });
  const [selectedStatus, setSelectedStatus] = useState<BedMaintenanceStatus>(bed.status);
  const [notes, setNotes] = useState(bed.notes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const statusOptions: { value: BedMaintenanceStatus; label: string; desc: string; icon: string }[] = [
    { value: 'disponible', label: 'Disponible', desc: 'Limpia, desinfectada y lista para recibir paciente', icon: '🟢' },
    { value: 'limpieza', label: 'En Limpieza / Desinfección', desc: 'En proceso de aseo y sanitización por intendencia', icon: '🧹' },
    { value: 'mantenimiento', label: 'Fuera de Servicio / Mantenimiento', desc: 'Falla de equipo, toma de oxígeno o reparación física', icon: '🔧' },
    { value: 'reservada', label: 'Reservada', desc: 'Apartada para traslado programado o ambulancia en camino', icon: '📌' },
  ];

  const handleSubmit = async () => {
    setSaving(true);
    setError(null);
    try {
      await onUpdateStatus(selectedStatus, notes);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cambiar estatus');
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      ref={trapRef}
    >
      <div className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden p-6 space-y-4 ${theme.panel}`}>
        <div className="flex items-center justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white">
              Estado de {bed.label}
            </h3>
            <p className={`text-xs ${theme.muted}`}>{bed.room} · {bed.code}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-red-50 text-red-600 text-xs">
            {error}
          </div>
        )}

        <div className="space-y-2">
          {statusOptions.map((opt) => (
            <div
              key={opt.value}
              onClick={() => setSelectedStatus(opt.value)}
              className={`p-3 rounded-xl border transition cursor-pointer flex items-start gap-3 ${
                selectedStatus === opt.value
                  ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-950/40 ring-1 ring-teal-500'
                  : 'border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600'
              }`}
            >
              <span className="text-xl">{opt.icon}</span>
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">{opt.label}</h4>
                <p className={`text-[11px] ${theme.muted}`}>{opt.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div>
          <label className="block text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 mb-1">
            Nota de Estado (Opcional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej. Cambio de sábanas, revisión de manómetro O2"
            className={`w-full text-xs rounded-xl px-3 py-2 border ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
          />
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSubmit}
            className="px-4 py-2 rounded-xl bg-mdc-teal hover:bg-teal-600 text-white font-bold text-xs shadow-md transition"
          >
            {saving ? 'Guardando…' : 'Actualizar Estado'}
          </button>
        </div>
      </div>
    </div>
  );
}
