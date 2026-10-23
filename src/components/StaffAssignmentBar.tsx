import { useState, useMemo } from 'react';
import type { Patient } from '../types';
import { useHospitalDoctors } from '../hooks/useHospitalDoctors';
import { Stethoscope, Plus, Building2, ShieldCheck, X } from 'lucide-react';

interface Props {
  patient: Patient;
  canEdit?: boolean;
  compact?: boolean;
  onAssign: (patch: Partial<Patient> & { id: string }) => void | Promise<void>;
}

export function StaffAssignmentBar({ patient, canEdit = true, compact, onAssign }: Props) {
  const patientTenantId = typeof patient.tenantId === 'string' ? patient.tenantId : undefined;
  const { doctors, hospitalName, addDoctor } = useHospitalDoctors(patientTenantId);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newNombre, setNewNombre] = useState('');
  const [newCaracter, setNewCaracter] = useState('Médico General / Urgencias');
  const [newCedula, setNewCedula] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const medico = (patient.medicoAtencion || '').trim();

  // Verificar si el médico actualmente asignado ya existe en el catálogo registrado de este hospital
  const isCurrentInCatalog = useMemo(() => {
    if (!medico) return true;
    return doctors.some(
      (d) => d.nombre.trim().toLowerCase() === medico.toLowerCase(),
    );
  }, [doctors, medico]);

  const handleSelectChange = (val: string) => {
    if (val === '__ADD_NEW__') {
      setIsModalOpen(true);
      return;
    }
    void onAssign({ id: patient.id, medicoAtencion: val });
  };

  const handleSaveNewDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNombre.trim()) return;

    setIsSaving(true);
    try {
      const created = await addDoctor({
        nombre: newNombre.trim(),
        caracter: newCaracter.trim() || 'Médico Tratante',
        cedula: newCedula.trim(),
      });
      // Asignar inmediatamente al paciente
      await onAssign({ id: patient.id, medicoAtencion: created.nombre });
      setIsModalOpen(false);
      setNewNombre('');
      setNewCedula('');
    } finally {
      setIsSaving(false);
    }
  };

  if (compact && !canEdit) {
    return (
      <span
        className="text-[11px] font-semibold text-cyan-200/90 truncate max-w-[14rem] flex items-center gap-1"
        title={`Médico asignado (${hospitalName}): ${medico || 'Sin asignar'}`}
      >
        <Stethoscope className="w-3 h-3 text-cyan-400 shrink-0" />
        {medico ? (medico.toLowerCase().startsWith('dr') ? medico : `Dr(a). ${medico}`) : 'Sin médico'}
      </span>
    );
  }

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 ${compact ? '' : 'mt-1'}`}
      role="group"
      aria-label="Asignación de personal clínico"
    >
      <label className="inline-flex items-center gap-1.5 min-h-[44px]">
        <span className="text-[10px] font-black uppercase tracking-wide text-slate-400 shrink-0 flex items-center gap-1">
          <Stethoscope className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          Médico
        </span>

        {/* Selector exclusivo sin escritura manual libre */}
        <select
          id={`medico-select-${patient.id}`}
          className="text-xs font-semibold rounded-lg border border-slate-600 bg-slate-900 text-white px-2.5 py-1.5 min-h-[44px] max-w-[12rem] sm:max-w-[15rem] focus:ring-2 focus:ring-cyan-500 cursor-pointer shadow-xs disabled:opacity-60 transition"
          value={medico}
          disabled={!canEdit}
          onChange={(e) => handleSelectChange(e.target.value)}
          aria-label={`Médico asignado exclusivamente para ${hospitalName}`}
          title={`Seleccionar médico registrado en ${hospitalName}`}
        >
          <option value="">— Sin asignar médico —</option>

          {doctors.map((d) => (
            <option key={d.id} value={d.nombre}>
              {d.nombre}{d.caracter ? ` (${d.caracter})` : ''}
            </option>
          ))}

          {/* Conservar médico previo si proviene de un historial y no estaba en el catálogo */}
          {!isCurrentInCatalog && medico && (
            <option value={medico}>
              {medico} (Asignado previamente)
            </option>
          )}

          {canEdit && (
            <option value="__ADD_NEW__" className="text-cyan-400 font-bold bg-slate-800">
              + Registrar nuevo médico en {hospitalName}…
            </option>
          )}
        </select>

        {canEdit && (
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-slate-600 transition min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer shadow-xs"
            title={`Registrar nuevo médico exclusivamente en ${hospitalName}`}
            aria-label="Registrar médico en este hospital"
          >
            <Plus className="w-4 h-4" />
          </button>
        )}
      </label>

      {/* Modal para registrar un nuevo médico exclusivo de este hospital */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-registrar-medico-title"
        >
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-5 text-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3
                  id="modal-registrar-medico-title"
                  className="text-sm font-black text-white flex items-center gap-2"
                >
                  <Building2 className="w-4 h-4 text-sky-400" />
                  Registrar Médico del Hospital
                </h3>
                <p className="text-[11px] text-sky-300 font-bold mt-0.5">
                  {hospitalName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                aria-label="Cerrar modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Disclaimer de Aislamiento Exclusivo */}
            <div className="bg-sky-950/60 border border-sky-500/40 rounded-xl p-3 text-[11px] text-sky-200 leading-relaxed flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <strong className="font-bold text-white block">Aislamiento Exclusivo por Hospital:</strong>
                Este médico quedará registrado única y exclusivamente en <strong>{hospitalName}</strong>. Su información no se compartirá ni mezclará con otros hospitales.
              </div>
            </div>

            <form onSubmit={handleSaveNewDoctor} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                  Nombre Completo del Médico *
                </label>
                <input
                  type="text"
                  required
                  placeholder="ej. Dra. Paulina Romero"
                  value={newNombre}
                  onChange={(e) => setNewNombre(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-white placeholder-slate-500 focus:ring-2 focus:ring-sky-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                  Especialidad / Servicio Clínico
                </label>
                <input
                  type="text"
                  placeholder="ej. Urgencias / Medicina Interna / Cirugía"
                  value={newCaracter}
                  onChange={(e) => setNewCaracter(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-white placeholder-slate-500 focus:ring-2 focus:ring-sky-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                  Cédula Profesional (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="ej. 8394021"
                  value={newCedula}
                  onChange={(e) => setNewCedula(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-white placeholder-slate-500 focus:ring-2 focus:ring-sky-500 focus:outline-hidden font-mono"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving || !newNombre.trim()}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-sky-600 hover:bg-sky-500 transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {isSaving ? 'Guardando…' : 'Guardar y Asignar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function formatAssignees(patient: Patient): string {
  const medico = (patient.medicoAtencion || '').trim();
  if (medico) return medico;
  return 'Sin profesionista asignado';
}
