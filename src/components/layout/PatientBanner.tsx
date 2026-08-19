import type { Patient } from '../../types';
import type { UserProfile } from '../../types/auth';
import { prioridadStyles } from '../../theme/hospitalTheme';
import { formatBirthDate, formatReceptionDateTime } from '../../utils/datetime';
import { ageLabel } from '../../utils/patientAge';
import { PatientScanLinks } from '../PatientScanLinks';
import { Pencil } from '../../constants/icons';
import { AcheSwiftLauncher } from '../clinical/AcheSwiftLauncher';

interface Props {
  patient: Patient;
  isDark?: boolean;
  canChangeStatus: boolean;
  canDelete: boolean;
  canEditDemographics?: boolean;
  profile?: UserProfile | null;
  onStatusChange: (estado: Patient['estado']) => void;
  onDelete: () => void;
  onEditDemographics?: () => void;
  onOpenHistoriaClinica?: () => void;
}

export function PatientBanner({
  patient,
  isDark,
  canChangeStatus,
  canDelete,
  canEditDemographics,
  profile,
  onStatusChange,
  onDelete,
  onEditDemographics,
  onOpenHistoriaClinica,
}: Props) {
  const { fecha, hora } = formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion);

  const fields = [
    { label: 'Folio', value: patient.id, mono: true },
    { label: 'Edad', value: ageLabel(patient) },
    { label: 'Nacimiento', value: formatBirthDate(patient.fechaNacimiento) },
    { label: 'Sexo', value: patient.sexo === 'M' ? 'Masc.' : patient.sexo === 'F' ? 'Fem.' : '—' },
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
          <span className="text-[10px] uppercase tracking-widest text-slate-300 font-semibold hidden sm:inline">Paciente activo</span>
          <h2 className="text-base sm:text-lg font-bold truncate">{patient.nombre}</h2>
          <span className={`px-2 py-0.5 text-xs rounded font-bold shrink-0 ${prioridadStyles[patient.prioridad]}`}>
            {patient.prioridad}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <AcheSwiftLauncher
            patient={patient}
            profile={profile}
            onOpenIntegrated={onOpenHistoriaClinica}
          />

          {canEditDemographics && onEditDemographics && (
            <button
              type="button"
              onClick={onEditDemographics}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-mdc-teal hover:text-white border border-mdc-teal/60 hover:bg-mdc-teal/20 px-3 py-2 rounded-lg min-h-[44px]"
            >
              <Pencil className="w-4 h-4" strokeWidth={1.75} aria-hidden />
              Editar datos
            </button>
          )}
          <div className="flex items-center gap-1.5 text-xs bg-slate-800/80 px-2.5 py-2 rounded-lg border border-slate-600 min-h-[44px]">
            <span className="text-mdc-gold font-bold">{hora}</span>
            <span className="text-slate-200 hidden sm:inline">recepción</span>
          </div>
          {canChangeStatus ? (
            <select
              id="estado-paciente"
              value={patient.estado}
              onChange={(e) => onStatusChange(e.target.value as Patient['estado'])}
              className="text-sm bg-slate-800 border border-slate-600 text-white rounded-lg px-2 sm:px-3 py-2 min-h-[44px] focus:ring-2 focus:ring-mdc-teal flex-1 sm:flex-none min-w-[9rem]"
              aria-label="Estado del paciente"
            >
              <option value="Espera Triage">Espera Triage</option>
              <option value="En Consulta">En Consulta</option>
              <option value="Espera Aseguradora">Espera Aseguradora</option>
              <option value="Hospitalizado">Hospitalizado</option>
              <option value="Ambulatorio">Ambulatorio</option>
              <option value="Alta">Alta</option>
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
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-4 gap-y-2 text-sm lg:hidden">
          {fields.map((f) => (
            <div key={f.label}>
              <span className="field-label text-[10px] uppercase tracking-wide font-semibold block">{f.label}</span>
              <span className={`field-value font-semibold ${f.mono ? 'font-mono text-mdc-blue text-xs' : ''} ${f.highlight ? 'text-mdc-gold font-black' : ''}`}>
                {f.value}
              </span>
            </div>
          ))}
        </div>
        <div className="hidden lg:block overflow-x-auto">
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
        <PatientScanLinks patient={patient} compact />
      </div>
    </div>
  );
}