import type { Patient } from '../../types';
import type { UserProfile, ClinicalTabId } from '../../types/auth';
import { prioridadStyles } from '../../theme/hospitalTheme';
import { formatBirthDate, formatReceptionDateTime } from '../../utils/datetime';
import { ageLabel } from '../../utils/patientAge';
import { PatientScanLinks } from '../PatientScanLinks';
import {
  Pencil,
  Activity,
  FileText,
  Pill,
  FlaskConical,
  Wallet,
  Shield,
  Zap,
  Trash2,
} from '../../constants/icons';
import { AcheSwiftLauncher } from '../clinical/AcheSwiftLauncher';

interface Props {
  patient: Patient;
  isDark?: boolean;
  canChangeStatus: boolean;
  canDelete: boolean;
  canEditDemographics?: boolean;
  profile?: UserProfile | null;
  activeTab?: string;
  allowedTabs?: ClinicalTabId[];
  onTabChange?: (tab: string) => void;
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
  activeTab,
  allowedTabs = [],
  onTabChange,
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

  const quickPills = [
    { id: 'signos', label: 'Signos', icon: Activity, color: 'text-rose-400' },
    { id: 'nota', label: 'Historia Clínica', icon: FileText, color: 'text-blue-400' },
    { id: 'receta', label: 'Receta', icon: Pill, color: 'text-emerald-400' },
    { id: 'solicitudes', label: 'Estudios', icon: FlaskConical, color: 'text-cyan-400' },
    { id: 'finanzas', label: 'Finanzas', icon: Wallet, color: 'text-amber-400' },
    { id: 'informe', label: 'Aseguradora', icon: Shield, color: 'text-purple-400' },
  ];

  return (
    <div className="his-banner-data border-b shrink-0" role="region" aria-label="Datos del paciente">
      {/* Barra superior con paciente, estado y herramientas */}
      <div className="bg-gradient-to-r from-[#071322] via-mdc-navy to-[#0a1f38] text-white px-4 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/60">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <span className="text-[10px] uppercase tracking-widest text-teal-300 font-black hidden sm:inline px-2 py-0.5 rounded bg-teal-500/15 border border-teal-500/30">
            Paciente Activo
          </span>
          <h2 className="text-base sm:text-lg font-black truncate tracking-tight">{patient.nombre}</h2>
          <span className={`px-2.5 py-0.5 text-xs rounded-full font-black shadow-sm shrink-0 ${prioridadStyles[patient.prioridad]}`}>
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
              className="inline-flex items-center gap-1.5 text-xs font-bold text-mdc-teal hover:text-white border border-mdc-teal/60 hover:bg-mdc-teal/20 px-3 py-2 rounded-xl transition"
            >
              <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden />
              Editar datos
            </button>
          )}

          <div className="flex items-center gap-1.5 text-xs bg-slate-800/90 px-3 py-1.5 rounded-xl border border-slate-700">
            <span className="text-mdc-gold font-black">{hora}</span>
            <span className="text-slate-300 hidden sm:inline">recepción</span>
          </div>

          {canChangeStatus ? (
            <select
              id="estado-paciente"
              value={patient.estado}
              onChange={(e) => onStatusChange(e.target.value as Patient['estado'])}
              className="text-xs font-bold bg-slate-800 border border-slate-600 text-white rounded-xl px-3 py-2 focus:ring-2 focus:ring-mdc-teal flex-1 sm:flex-none min-w-[9.5rem]"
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
              className="inline-flex items-center gap-1.5 text-xs text-red-300 hover:text-white px-2.5 py-1.5 rounded-xl bg-red-950/40 hover:bg-red-900 border border-red-800/60 shrink-0 transition"
              aria-label={`Eliminar expediente de ${patient.nombre}`}
              title="Eliminar expediente del paciente (Solo Administrador)"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Eliminar</span>
            </button>
          )}
        </div>
      </div>

      {/* Barra de Acciones Rápidas (Ergonomía de Ratón Fitts's Law) */}
      {onTabChange && (
        <div className="bg-[#0b1b2d] px-4 lg:px-6 py-1.5 flex items-center gap-1.5 overflow-x-auto border-b border-slate-700/50">
          <span className="text-[10px] uppercase font-black tracking-wider text-slate-400 flex items-center gap-1 shrink-0 pr-2 border-r border-slate-700">
            <Zap className="w-3 h-3 text-amber-400" />
            Acceso Rápido:
          </span>
          {quickPills.map((pill) => {
            const Icon = pill.icon;
            const isSelected = activeTab === pill.id;
            const isAllowed = allowedTabs.length === 0 || allowedTabs.includes(pill.id as ClinicalTabId);
            if (!isAllowed) return null;

            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => onTabChange(pill.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all shrink-0 ${
                  isSelected
                    ? 'bg-mdc-blue text-white shadow-sm ring-1 ring-white/30'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : pill.color}`} />
                <span>{pill.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Datos demográficos */}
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