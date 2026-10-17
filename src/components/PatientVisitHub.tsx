import { hasHistoriaClinicaInicial } from '../utils/clinicalEvents';
import { allergyAlertText } from '../utils/patientAllergies';
import { ClipboardList, FileText, AlertTriangle, Activity, Clock } from '../constants/icons';
import { useAuxiliaryRequests } from '../hooks/useAuxiliaryRequests';
import { PatientDocumentedRecordsPanel } from './clinical/PatientDocumentedRecordsPanel';
import type { Patient, Theme } from '../types';
import type { UserProfile } from '../types/auth';

interface Props {
  patient: Patient;
  theme: Theme;
  readOnly?: boolean;
  canWrite?: boolean;
  onOpenTab: (tab: string) => void;
  onSave: (patch: Partial<Patient> & { id: string }) => void;
  actorName?: string;
  profile?: UserProfile | null;
}

export function PatientVisitHub({
  patient,
  theme,
  onOpenTab,
  onSave,
  profile,
}: Props) {
  const missingHc = !hasHistoriaClinicaInicial(patient);

  const { text: alergiasTexto, isAlert: tieneAlergias } = allergyAlertText(patient);

  const { requests: labRequests } = useAuxiliaryRequests(patient.id);
  const pendingRequests = labRequests.filter(r => r.status === 'pendiente');

  return (
    <div className={`p-6 md:p-8 rounded-2xl border mb-6 flex flex-col gap-6 ${theme.panel}`}>
      {missingHc && (
        <div
          className="px-4 py-3 bg-amber-500 text-mdc-navy text-sm font-semibold flex flex-wrap items-center justify-between gap-2 rounded-xl shadow-sm"
          role="alert"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0" strokeWidth={2} />
            Falta la nota médica inicial (historia clínica). Debe completarse para cumplir con la normatividad.
          </span>
        </div>
      )}

      {/* Main Massive Button */}
      <div className="flex flex-col items-center py-4">
        <h2 className={`text-2xl md:text-3xl font-black mb-6 ${theme.text}`}>Resumen Clínico Ejecutivo</h2>
        <button
          onClick={() => onOpenTab('nota')}
          className="w-full md:w-3/4 lg:w-2/3 py-5 md:py-6 rounded-2xl bg-mdc-blue hover:bg-blue-700 active:bg-blue-800 text-white font-black text-lg md:text-xl shadow-xl transition-all hover:-translate-y-1 active:translate-y-0 flex items-center justify-center gap-3 border-b-4 border-blue-900"
        >
          <FileText className="w-7 h-7 md:w-8 md:h-8" />
          ABRIR EXPEDIENTE / HOJA CLÍNICA
        </button>
        <p className={`mt-4 text-sm md:text-base font-medium ${theme.muted} text-center max-w-xl`}>
          Acceda a la hoja de evolución para registrar notas, indicar medicamentos o dar de alta al paciente.
        </p>
      </div>

      {/* Apartado abierto con lo que se ha documentado del paciente */}
      <PatientDocumentedRecordsPanel
        patient={patient}
        profile={profile}
        theme={theme}
        onSavePatient={onSave}
        onOpenFormat={(fmtId) => {
          onOpenTab('nota');
          setTimeout(() => {
            window.dispatchEvent(
              new CustomEvent('mediswift:open-format', {
                detail: { patientId: patient.id, formatId: fmtId },
              }),
            );
          }, 80);
        }}
        defaultExpanded={true}
      />

      <hr className={`border-t-2 ${theme.border} opacity-50`} />

      {/* Vitals, Status, Allergies, Pending */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        {/* Status / Bed */}
        <div className={`p-5 rounded-2xl border ${theme.panelAlt} flex flex-col gap-3 shadow-sm`}>
          <div className="flex items-center gap-2 text-mdc-blue dark:text-blue-300 font-black uppercase text-xs tracking-wider">
            <ClipboardList className="w-4 h-4" />
            Estado de Atención
          </div>
          <div className={`text-xl font-black ${theme.text}`}>
            {patient.estado}
          </div>
          <div className={`text-sm font-semibold ${theme.muted}`}>
            {patient.camaLabel || patient.areaId ? `Ubicación: ${patient.camaLabel || patient.areaId}` : 'Sin cama asignada'}
          </div>
          {patient.id && (
            <div className={`text-xs font-mono mt-1 ${theme.muted} opacity-70`}>
              Folio: {patient.id.slice(0, 8).toUpperCase()}
            </div>
          )}
        </div>

        {/* Allergies */}
        <div className={`p-5 rounded-2xl border ${tieneAlergias ? 'bg-red-50/80 border-red-200 dark:bg-red-900/20 dark:border-red-800/50' : theme.panelAlt} flex flex-col gap-3 shadow-sm transition-colors`}>
          <div className={`flex items-center gap-2 font-black uppercase text-xs tracking-wider ${tieneAlergias ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
            <AlertTriangle className="w-4 h-4" />
            Alergias
          </div>
          <div className={`text-xl font-black ${tieneAlergias ? 'text-red-800 dark:text-red-300' : theme.text} break-words`}>
            {tieneAlergias ? alergiasTexto : 'Sin alergias conocidas'}
          </div>
        </div>

        {/* Vitals */}
        <div className={`p-5 rounded-2xl border ${theme.panelAlt} flex flex-col gap-3 shadow-sm`}>
          <div className="flex items-center gap-2 text-mdc-teal dark:text-teal-400 font-black uppercase text-xs tracking-wider">
            <Activity className="w-4 h-4" />
            Últimos Signos Vitales
          </div>
          {patient.signosVitales ? (
            <div className={`text-sm font-bold ${theme.text} grid grid-cols-2 gap-y-2 gap-x-1`}>
              <div><span className={`font-medium ${theme.muted}`}>TA:</span> {patient.signosVitales.ta || '--'}</div>
              <div><span className={`font-medium ${theme.muted}`}>FC:</span> {patient.signosVitales.fc || '--'}</div>
              <div><span className={`font-medium ${theme.muted}`}>Temp:</span> {patient.signosVitales.temp || '--'}</div>
              <div><span className={`font-medium ${theme.muted}`}>O2:</span> {patient.signosVitales.satO2 || '--'}</div>
            </div>
          ) : (
            <div className={`text-sm font-semibold ${theme.muted} italic`}>No registrados</div>
          )}
        </div>

        {/* Pending Orders */}
        <div className={`p-5 rounded-2xl border ${theme.panelAlt} flex flex-col gap-3 shadow-sm`}>
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-black uppercase text-xs tracking-wider">
            <Clock className="w-4 h-4" />
            Pendientes del Turno
          </div>
          <div className={`text-sm font-semibold ${theme.text}`}>
            {pendingRequests.length > 0 ? (
              <ul className="list-disc pl-4 space-y-1">
                {pendingRequests.slice(0, 3).map(r => (
                  <li key={r.id} className="truncate">{r.type === 'laboratorio' ? 'Lab: ' : 'Img: '}{r.studies.join(', ')}</li>
                ))}
                {pendingRequests.length > 3 && <li className={`italic ${theme.muted} text-xs mt-2`}>y {pendingRequests.length - 3} más...</li>}
              </ul>
            ) : (
              <span className={`italic ${theme.muted}`}>Sin estudios pendientes.</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
