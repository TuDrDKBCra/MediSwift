import type { Patient } from '../../types';
import { prioridadStyles } from '../../theme/hospitalTheme';
import { formatReceptionDateTime } from '../../utils/datetime';

interface Props {
  patient: Patient;
  isDark?: boolean;
  canChangeStatus: boolean;
  canDelete: boolean;
  onStatusChange: (estado: Patient['estado']) => void;
  onDelete: () => void;
}

export function PatientBanner({
  patient,
  isDark,
  canChangeStatus,
  canDelete,
  onStatusChange,
  onDelete,
}: Props) {
  const { fecha, hora } = formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion);

  const fields = [
    { label: 'Folio', value: patient.id, mono: true },
    { label: 'Edad', value: `${patient.edad} años` },
    { label: 'Hora recepción', value: hora, highlight: true },
    { label: 'Fecha ingreso', value: fecha },
    { label: 'Aseguradora', value: patient.aseguradora },
    { label: 'Póliza', value: patient.poliza || '—' },
    { label: 'Siniestro', value: patient.siniestro || '—' },
  ];

  return (
    <div className="his-banner-data border-b shrink-0" role="region" aria-label="Datos del paciente">
      <div className="bg-mdc-navy text-white px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <span className="text-[10px] uppercase tracking-widest text-slate-400 font-semibold hidden sm:inline">Paciente activo</span>
          <h2 className="text-base sm:text-lg font-bold truncate">{patient.nombre}</h2>
          <span className={`px-2 py-0.5 text-xs rounded font-bold shrink-0 ${prioridadStyles[patient.prioridad]}`}>
            {patient.prioridad}
          </span>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-1.5 text-xs bg-slate-800/80 px-2 sm:px-3 py-1 rounded border border-slate-600">
            <span className="text-mdc-gold font-bold">{hora}</span>
            <span className="text-slate-500 hidden sm:inline">recepción</span>
          </div>
          {canChangeStatus ? (
            <select
              id="estado-paciente"
              value={patient.estado}
              onChange={(e) => onStatusChange(e.target.value as Patient['estado'])}
              className="text-sm bg-slate-800 border border-slate-600 text-white rounded px-2 sm:px-3 py-1.5 min-h-[36px] focus:ring-2 focus:ring-mdc-teal flex-1 sm:flex-none"
              aria-label="Estado del paciente"
            >
              <option>Espera Triage</option>
              <option>En Consulta</option>
              <option>Espera Aseguradora</option>
              <option>Alta</option>
            </select>
          ) : (
            <span className="text-xs text-slate-300 px-2 py-1 border border-slate-600 rounded">{patient.estado}</span>
          )}
          {canDelete && (
            <button
              onClick={onDelete}
              className="text-xs text-red-300 hover:text-red-100 px-2 py-1 rounded hover:bg-red-900/30 shrink-0"
              aria-label={`Eliminar ${patient.nombre}`}
            >
              Eliminar
            </button>
          )}
        </div>
      </div>

      <div className={`px-4 lg:px-6 py-2 ${isDark ? 'bg-slate-800' : 'bg-white'}`}>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-x-4 gap-y-2 text-sm lg:hidden">
          {fields.map((f) => (
            <div key={f.label}>
              <span className="field-label text-[10px] uppercase tracking-wide font-semibold block">{f.label}</span>
              <span className={`field-value font-semibold ${f.mono ? 'font-mono text-mdc-blue text-xs' : ''} ${f.highlight ? 'text-mdc-gold font-black' : ''}`}>
                {f.value}
              </span>
            </div>
          ))}
        </div>
        <div className={`hidden lg:block overflow-x-auto`}>
          <table className="w-full text-sm his-data-table">
            <tbody>
              <tr>
                {fields.map((f) => (
                  <td key={f.label} className="pr-6 py-1 whitespace-nowrap">
                    <span className="field-label text-[10px] uppercase tracking-wide font-semibold block">{f.label}</span>
                    <span className={`field-value font-semibold ${f.mono ? 'font-mono text-mdc-blue' : ''} ${f.highlight ? 'text-mdc-gold font-black' : ''}`}>
                      {f.value}
                    </span>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}