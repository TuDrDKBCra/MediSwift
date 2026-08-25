import { useState } from 'react';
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
  ArrowRight,
  Clock,
  CheckCircle,
  ClipboardList,
  Calculator,
} from '../../constants/icons';
import { AcheSwiftLauncher } from '../clinical/AcheSwiftLauncher';
import { ClinicalCalculatorsModal } from '../clinical/ClinicalCalculatorsModal';
import {
  ALL_PATIENT_ESTADOS,
  STATUS_CONFIG,
  getWorkflowTransitions,
} from '../../constants/patientStatus';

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
  const [showCalculators, setShowCalculators] = useState(false);
  const { fecha, hora } = formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion);
  const statusInfo = STATUS_CONFIG[patient.estado] || STATUS_CONFIG['Registrado'];
  const transitions = getWorkflowTransitions(patient);

  const fields = [
    { label: 'Folio', value: patient.id, mono: true },
    ...(patient.camaLabel || patient.camaId
      ? [
          { label: 'Cama', value: patient.camaLabel || patient.camaId || '—', highlight: true },
          { label: 'Ubicación', value: patient.habitacion || patient.areaId || '—' },
        ]
      : []),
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
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 flex-wrap">
          <span className="text-[10px] uppercase tracking-widest text-teal-300 font-black hidden sm:inline px-2 py-0.5 rounded bg-teal-500/15 border border-teal-500/30">
            Paciente Activo
          </span>
          <h2 className="text-base sm:text-lg font-black truncate tracking-tight">{patient.nombre}</h2>
          <span className={`px-2.5 py-0.5 text-xs rounded-full font-black shadow-sm shrink-0 ${prioridadStyles[patient.prioridad]}`}>
            {patient.prioridad}
          </span>
          {/* Badge del estatus actual */}
          <span className={`text-xs px-2.5 py-0.5 rounded-lg font-bold shadow-sm border ${statusInfo.badgeClass}`}>
            {statusInfo.stepNumber ? `${statusInfo.stepNumber}. ` : ''}{patient.estado}
          </span>
          {/* Badge de cama asignada */}
          {patient.camaLabel && (
            <span className="text-xs px-2.5 py-0.5 rounded-lg font-bold shadow-sm border bg-blue-500/20 text-teal-300 border-blue-500/40 inline-flex items-center gap-1">
              <span>🛏️ {patient.camaLabel}</span>
              {patient.habitacion && <span className="text-slate-300 font-normal text-[11px]">({patient.habitacion})</span>}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setShowCalculators(true)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-300 hover:text-white border border-teal-500/50 hover:bg-teal-500/20 px-3 py-2 rounded-xl transition"
            title="Calculadoras clínicas (TFG, Déficit de agua, Alvarado, CURB-65)"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Calculadoras</span>
          </button>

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
              className="text-xs font-bold bg-slate-800 border border-slate-600 text-white rounded-xl px-3 py-2 focus:ring-2 focus:ring-mdc-teal flex-1 sm:flex-none min-w-[10.5rem]"
              aria-label="Estado del paciente"
            >
              {ALL_PATIENT_ESTADOS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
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

      {/* Barra de Transición de Estatus & Flujo Rápido (1 clic para avanzar según orden solicitado) */}
      {canChangeStatus && (
        <div className="bg-[#081524] px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/60">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[10px] uppercase font-black tracking-wider text-slate-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-mdc-teal" />
              Flujo de Atención:
            </span>
            <span className="text-slate-300 hidden md:inline text-[11px]">
              {statusInfo.description}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Opción intermedia: Sala de Espera */}
            {transitions.waitingRoomOption && (
              <button
                type="button"
                onClick={() => onStatusChange(transitions.waitingRoomOption!.status)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 shadow-sm transition active:scale-95"
                title="Pasar al paciente a sala de espera entre turnos"
              >
                <span>🛋️ En sala de espera</span>
              </button>
            )}

            {/* Opción si requiere autorización previa */}
            {transitions.authRequiredOption && (
              <button
                type="button"
                onClick={() => onStatusChange(transitions.authRequiredOption!.status)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-950/60 hover:bg-amber-900 text-amber-200 border border-amber-700/80 shadow-sm transition active:scale-95"
                title="Marcar como pendiente de autorización de aseguradora"
              >
                <ClipboardList className="w-3.5 h-3.5 text-amber-400" />
                <span>{transitions.authRequiredOption.label}</span>
              </button>
            )}

            {/* Botón Principal: Avanzar al siguiente estatus según orden */}
            {transitions.primaryNext && (
              <button
                type="button"
                onClick={() => onStatusChange(transitions.primaryNext!.status)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-black bg-gradient-to-r from-teal-600 to-mdc-blue hover:from-teal-500 hover:to-sky-500 text-white shadow-md transition active:scale-95 ring-1 ring-white/20"
                title={`Avanzar al siguiente estatus: ${transitions.primaryNext.status}`}
              >
                <CheckCircle className="w-4 h-4 text-teal-200" />
                <span>{transitions.primaryNext.label}</span>
                <ArrowRight className="w-3.5 h-3.5 text-white/80" />
              </button>
            )}
          </div>
        </div>
      )}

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

      {/* Ficha técnica con datos del paciente */}
      <div
        className={`px-4 lg:px-6 py-2.5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs border-b ${
          isDark
            ? 'bg-slate-900/95 text-slate-100 border-slate-700'
            : 'bg-white text-slate-950 border-slate-300 shadow-sm'
        }`}
      >
        {fields.map(({ label, value, mono, highlight }) => (
          <div key={label} className="flex items-baseline gap-1.5">
            <span
              className={`text-[10px] uppercase tracking-wider font-extrabold ${
                isDark ? 'text-slate-400' : 'text-slate-700'
              }`}
            >
              {label}:
            </span>
            <span
              className={`font-semibold ${mono ? 'font-mono text-xs' : ''} ${
                highlight
                  ? isDark
                    ? 'text-mdc-gold font-bold'
                    : 'text-amber-700 font-extrabold'
                  : isDark
                    ? 'text-slate-100'
                    : 'text-slate-950 font-bold'
              }`}
            >
              {value}
            </span>
          </div>
        ))}

        <PatientScanLinks patient={patient} />
      </div>

      {showCalculators && (
        <ClinicalCalculatorsModal
          patient={patient}
          theme={{
            bg: isDark ? 'bg-slate-950' : 'bg-slate-50',
            panel: isDark ? 'bg-slate-900 text-white border-slate-700' : 'bg-white text-slate-900 border-slate-200',
            panelAlt: isDark ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50 border-slate-200',
            input: isDark ? 'bg-slate-800 border-slate-600 text-white' : 'bg-white border-slate-300 text-slate-900',
            text: isDark ? 'text-white' : 'text-slate-900',
            muted: 'text-slate-500',
            accent: 'bg-mdc-teal text-white',
            accentGreen: 'bg-emerald-600 text-white',
            header: 'bg-mdc-navy text-white',
            border: isDark ? 'border-slate-700' : 'border-slate-200',
            textAccent: 'text-mdc-teal',
            content: isDark ? 'bg-slate-950' : 'bg-slate-100',
            surface: isDark ? 'bg-slate-900' : 'bg-white',
          }}
          onClose={() => setShowCalculators(false)}
        />
      )}
    </div>
  );
}