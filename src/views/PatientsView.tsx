import { useState } from 'react';
import type { Patient, Theme } from '../types';
import { HisPanel } from '../components/ui/HisPanel';
import { formatBirthDate, formatReceptionDateTime } from '../utils/datetime';
import { ageLabel } from '../utils/patientAge';
import { prioridadStyles } from '../theme/hospitalTheme';
import { STATUS_CONFIG } from '../constants/patientStatus';
import { Users, Trash2, AlertTriangle, X, Bed } from '../constants/icons';
import { HospitalBedMap } from '../components/census/HospitalBedMap';

interface Props {
  patients: Patient[];
  theme: Theme;
  canDelete?: boolean;
  onSelect: (id: string) => void;
  onDeletePatient?: (patientId: string) => Promise<void>;
}

export function PatientsView({
  patients,
  theme,
  canDelete = false,
  onSelect,
  onDeletePatient,
}: Props) {
  const [deletingPatient, setDeletingPatient] = useState<Patient | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [viewMode, setViewMode] = useState<'camas' | 'directorio'>('camas');

  const handleConfirmDelete = async () => {
    if (!deletingPatient || !onDeletePatient) return;
    setIsDeleting(true);
    try {
      await onDeletePatient(deletingPatient.id);
      setDeletingPatient(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Botones de Selección de Modo de Vista */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Censo de Pacientes y Camas
          </h1>
          <p className={`text-xs ${theme.muted}`}>
            {patients.length} registros activos en el censo hospitalario
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200 dark:bg-slate-800 p-1 border border-slate-300 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setViewMode('camas')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              viewMode === 'camas'
                ? 'bg-mdc-blue text-white shadow'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Bed className="w-4 h-4" />
            <span>Mapa de Camas</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('directorio')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              viewMode === 'directorio'
                ? 'bg-mdc-blue text-white shadow'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Directorio Completo</span>
          </button>
        </div>
      </div>

      {viewMode === 'camas' ? (
        <HospitalBedMap patients={patients} theme={theme} onSelectPatient={onSelect} />
      ) : (
        <HisPanel title="Directorio de pacientes" subtitle={`${patients.length} registros activos en el censo`}>
      {/* Vista de Tarjetas Táctiles para Móvil */}
      <div className="block md:hidden space-y-3">
        {patients.map((p) => {
          const { hora, fecha } = formatReceptionDateTime(p.fechaIngreso, p.horaRecepcion);
          return (
            <div
              key={p.id}
              onClick={() => onSelect(p.id)}
              className={`p-3.5 rounded-2xl border ${theme.border} ${theme.panelAlt} shadow-xs hover:border-mdc-teal transition cursor-pointer space-y-2`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-[11px] font-bold text-mdc-blue dark:text-teal-400 bg-blue-500/10 dark:bg-teal-500/10 px-1.5 py-0.5 rounded">
                      {p.id}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${prioridadStyles[p.prioridad]}`}>
                      {p.prioridad}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${STATUS_CONFIG[p.estado]?.badgeClass || 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
                      {p.estado}
                    </span>
                    {p.camaLabel && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30 flex items-center gap-1">
                        <Bed className="w-3 h-3" />
                        <span>{p.camaLabel}</span>
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white mt-1 leading-snug">
                    {p.nombre}
                  </h4>
                </div>

                {canDelete && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeletingPatient(p);
                    }}
                    className="p-2 rounded-xl text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-800 shrink-0"
                    title={`Eliminar expediente de ${p.nombre}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px] pt-1 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <span className={`block text-[9px] uppercase font-bold ${theme.muted}`}>Edad</span>
                  <span className="font-semibold">{ageLabel(p)}</span>
                </div>
                <div>
                  <span className={`block text-[9px] uppercase font-bold ${theme.muted}`}>Recepción</span>
                  <span className="font-bold text-mdc-gold">{hora}</span>
                  <span className={`block text-[9px] ${theme.muted}`}>{fecha}</span>
                </div>
                <div>
                  <span className={`block text-[9px] uppercase font-bold ${theme.muted}`}>Aseguradora</span>
                  <span className="font-semibold truncate block">{p.aseguradora || 'Particular'}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Vista de Tabla Completa para Escritorio y Tablets */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className={`text-left text-[10px] uppercase ${theme.muted} border-b ${theme.border}`}>
              <th className="py-2.5 pr-3">Folio</th>
              <th className="py-2.5 pr-3">Nombre</th>
              <th className="py-2.5 pr-3">Edad</th>
              <th className="py-2.5 pr-3">Nacimiento</th>
              <th className="py-2.5 pr-3">Hora recepción</th>
              <th className="py-2.5 pr-3">Triage</th>
              <th className="py-2.5 pr-3">Cama / Ubicación</th>
              <th className="py-2.5 pr-3">Estado</th>
              <th className="py-2.5 pr-3">Aseguradora</th>
              {canDelete && <th className="py-2.5 text-right">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {patients.map((p) => {
              const { hora, fecha } = formatReceptionDateTime(p.fechaIngreso, p.horaRecepcion);
              return (
                <tr
                  key={p.id}
                  className={`border-b ${theme.border} hover:bg-blue-50/50 dark:hover:bg-slate-800/50 transition`}
                >
                  <td
                    onClick={() => onSelect(p.id)}
                    className="py-2.5 pr-3 font-mono text-mdc-blue dark:text-teal-400 font-bold text-xs cursor-pointer"
                  >
                    {p.id}
                  </td>
                  <td
                    onClick={() => onSelect(p.id)}
                    className="py-2.5 pr-3 font-bold text-slate-900 dark:text-white cursor-pointer"
                  >
                    {p.nombre}
                  </td>
                  <td onClick={() => onSelect(p.id)} className="py-2.5 pr-3 cursor-pointer">
                    {ageLabel(p)}
                  </td>
                  <td onClick={() => onSelect(p.id)} className="py-2.5 pr-3 text-xs cursor-pointer">
                    {formatBirthDate(p.fechaNacimiento)}
                  </td>
                  <td onClick={() => onSelect(p.id)} className="py-2.5 pr-3 cursor-pointer">
                    <span className="font-bold text-mdc-gold">{hora}</span>
                    <span className={`text-xs block ${theme.muted}`}>{fecha}</span>
                  </td>
                  <td onClick={() => onSelect(p.id)} className="py-2.5 pr-3 cursor-pointer">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-black shadow-sm ${prioridadStyles[p.prioridad]}`}>
                      {p.prioridad}
                    </span>
                  </td>
                  <td onClick={() => onSelect(p.id)} className="py-2.5 pr-3 cursor-pointer text-xs">
                    {p.camaLabel ? (
                      <span className="font-bold text-teal-600 dark:text-teal-400 flex items-center gap-1">
                        <Bed className="w-3.5 h-3.5" />
                        <span>{p.camaLabel}</span>
                        {p.habitacion && <span className={`text-[10px] ${theme.muted}`}>({p.habitacion})</span>}
                      </span>
                    ) : (
                      <span className={`text-[11px] italic ${theme.muted}`}>Sin cama</span>
                    )}
                  </td>
                  <td onClick={() => onSelect(p.id)} className="py-2.5 pr-3 cursor-pointer">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-lg border ${STATUS_CONFIG[p.estado]?.badgeClass || 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
                      {p.estado}
                    </span>
                  </td>
                  <td onClick={() => onSelect(p.id)} className={`py-2.5 pr-3 text-xs font-medium cursor-pointer ${theme.muted}`}>
                    {p.aseguradora || 'Particular'}
                  </td>
                  {canDelete && (
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeletingPatient(p);
                        }}
                        className="p-1.5 rounded-lg text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-800 transition cursor-pointer"
                        title={`Eliminar expediente de ${p.nombre} (Solo Administrador)`}
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {patients.length === 0 && (
        <p className={`text-center py-8 ${theme.muted}`}>
          <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
          Sin pacientes registrados
        </p>
      )}

      {/* Modal de Confirmación de Eliminación de Paciente */}
      {deletingPatient && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-patient-title"
        >
          <div className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden p-6 space-y-4 ${theme.panel}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="p-3 rounded-2xl bg-red-100 dark:bg-red-950/60 text-red-600">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <button
                type="button"
                onClick={() => setDeletingPatient(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1">
              <h3 id="delete-patient-title" className="text-base font-black text-slate-900 dark:text-white">
                ¿Eliminar expediente del paciente?
              </h3>
              <p className={`text-xs ${theme.muted}`}>
                Esta acción es exclusiva del Administrador y eliminará permanentemente el registro clínico, notas y cargos asociados a este folio.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
              <div>
                <strong>Paciente:</strong> {deletingPatient.nombre}
              </div>
              <div>
                <strong>Folio:</strong> <span className="font-mono text-mdc-blue dark:text-teal-400 font-bold">{deletingPatient.id}</span>
              </div>
              <div>
                <strong>Triage / Estado:</strong> {deletingPatient.prioridad} · {deletingPatient.estado}
              </div>
              <div>
                <strong>Aseguradora:</strong> {deletingPatient.aseguradora || 'Particular'}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingPatient(null)}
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
                <span>{isDeleting ? 'Eliminando…' : 'Sí, eliminar expediente'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
        </HisPanel>
      )}
    </div>
  );
}