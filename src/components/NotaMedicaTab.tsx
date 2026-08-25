import { useEffect, useState } from 'react';
import type { Patient, Theme } from '../types';
import type { UserProfile } from '../types/auth';
import { HisPanel } from './ui/HisPanel';
import {
  Stethoscope,
  ExternalLink,
  Download,
  FileText,
  CheckCircle,
  Clock,
  Shield,
  Activity,
  AlertTriangle,
  User,
} from '../constants/icons';
import { openAcheSwiftWindow } from './clinical/AcheSwiftLauncher';
import { downloadHistoriaClinicaDocx } from '../utils/historiaClinicaDocx';
import { ResumenClinicoModal } from './ResumenClinicoModal';
import { ageLabel } from '../utils/patientAge';
import { formatReceptionDateTime } from '../utils/datetime';
import { prioridadStyles } from '../theme/hospitalTheme';
import { parseNotaFromPatient } from '../types/nom004';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
}

/**
 * Pestaña de Historia Clínica y Nota Médica.
 * Al cambiar a esta sección, abre automáticamente la Web App oficial de Ache-Swift
 * y proporciona un centro de control ligero, fluido y conectado en tiempo real.
 */
export const NotaMedicaTab = ({ patient, theme, profile }: Props) => {
  const [showResumenModal, setShowResumenModal] = useState(false);
  const [lastOpenedAt, setLastOpenedAt] = useState<string | null>(null);

  // Apertura automática de la Web App de Ache-Swift al entrar o cambiar a esta sección
  useEffect(() => {
    openAcheSwiftWindow(patient, profile);
    setLastOpenedAt(new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  }, [patient.id]);

  const handleManualOpen = () => {
    openAcheSwiftWindow(patient, profile);
    setLastOpenedAt(new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  };

  const { fecha, hora } = formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion);

  return (
    <div className="max-w-4xl space-y-5">
      <HisPanel
        title="Historia Clínica Digital — Web App Ache-Swift"
        subtitle="NOM-004-SSA3-2012 · Apertura directa y sincronización en tiempo real con MediSwift"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadHistoriaClinicaDocx(patient, profile)}
              className="his-btn-secondary text-xs flex items-center gap-1.5 min-h-[40px]"
              title="Descargar expediente clínico en formato Word (.docx)"
            >
              <Download className="w-4 h-4" />
              <span>Expediente (Word)</span>
            </button>
            <button
              type="button"
              onClick={() => setShowResumenModal(true)}
              className="his-btn-secondary text-xs flex items-center gap-1.5 min-h-[40px]"
              title="Abrir visor de resumen SOAP para derechohabiencia"
            >
              <FileText className="w-4 h-4" />
              <span>Resumen SOAP</span>
            </button>
            <button
              type="button"
              onClick={handleManualOpen}
              className="his-btn-primary text-xs flex items-center gap-1.5 min-h-[40px] shadow-md"
              title="Abrir la Web App oficial de Ache-Swift en ventana emergente"
            >
              <Stethoscope className="w-4 h-4" />
              <span>Abrir Ache-Swift</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </button>
          </div>
        }
      >
        {/* Banner Principal de Lanzamiento */}
        <div className="p-6 rounded-2xl bg-gradient-to-br from-[#081b33] via-mdc-navy to-[#0c2a4d] border border-blue-500/30 text-white shadow-lg space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="p-3 rounded-2xl bg-mdc-teal/20 text-mdc-teal border border-mdc-teal/40 shrink-0 shadow-inner">
                <Stethoscope className="w-8 h-8" strokeWidth={2} />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-black tracking-tight text-white">
                    Ache-Swift · Historia Clínica Digital
                  </h3>
                  <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-md bg-teal-500/20 text-teal-300 border border-teal-500/40">
                    NOM-004 Oficial
                  </span>
                  <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-300 border border-blue-500/40">
                    Sincronización Firestore
                  </span>
                </div>
                <p className="text-xs text-slate-300 max-w-xl leading-relaxed">
                  La historia clínica se gestiona en la Web App dedicada de Ache-Swift, manteniendo la fluidez total de MediSwift y sincronizando notas, diagnósticos CIE-10/11 y recetas en tiempo real.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleManualOpen}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-teal-500 to-mdc-blue hover:from-teal-400 hover:to-sky-400 active:scale-95 text-white font-black text-sm shadow-xl transition flex items-center justify-center gap-2 shrink-0 border border-white/20"
            >
              <Stethoscope className="w-5 h-5" />
              <span>Abrir Web App Ache-Swift</span>
              <ExternalLink className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-slate-700/60 text-xs">
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              <div>
                <div className="font-bold text-slate-200">Sincronización Activa</div>
                <div className="text-[10px] text-slate-400">Colección /patients & /hc_pacientes_global</div>
              </div>
            </div>

            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <Clock className="w-4 h-4 text-teal-400 shrink-0" />
              <div>
                <div className="font-bold text-slate-200">Última Apertura</div>
                <div className="text-[10px] text-slate-400">{lastOpenedAt ? `Hoy a las ${lastOpenedAt}` : 'Iniciando…'}</div>
              </div>
            </div>

            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <Shield className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <div className="font-bold text-slate-200">Médico Firmante</div>
                <div className="text-[10px] text-slate-400 truncate max-w-[150px]">{profile?.nombre || 'Personal Médico'}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Tarjeta Resumen del Paciente Activo */}
        <div className={`p-4 rounded-2xl border ${theme.panelAlt} ${theme.border} space-y-3`}>
          <div className="flex items-center justify-between gap-2 border-b pb-2 border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-mdc-blue" />
              <h4 className={`text-xs font-black uppercase tracking-wider ${theme.text}`}>
                Ficha del Paciente Vinculado a Ache-Swift
              </h4>
            </div>
            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${prioridadStyles[patient.prioridad]}`}>
              {patient.prioridad}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className={`block text-[10px] font-bold uppercase ${theme.muted}`}>Nombre Completo</span>
              <span className="font-bold text-slate-900 dark:text-white truncate block">{patient.nombre}</span>
            </div>
            <div>
              <span className={`block text-[10px] font-bold uppercase ${theme.muted}`}>Folio de Expediente</span>
              <span className="font-mono font-bold text-mdc-blue block">{patient.id}</span>
            </div>
            <div>
              <span className={`block text-[10px] font-bold uppercase ${theme.muted}`}>Edad / Sexo</span>
              <span className="font-bold text-slate-900 dark:text-white block">
                {ageLabel(patient)} · {patient.sexo === 'M' ? 'Masc.' : patient.sexo === 'F' ? 'Fem.' : '—'}
              </span>
            </div>
            <div>
              <span className={`block text-[10px] font-bold uppercase ${theme.muted}`}>Ingreso</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300 block">{fecha} {hora}</span>
            </div>
          </div>

          {Boolean(patient.alergias) && (
            <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2 text-xs">
              <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
              <span className="font-bold text-red-700 dark:text-red-300">
                Alergias registradas: {Array.isArray(patient.alergias) ? patient.alergias.join(', ') : String(patient.alergias)}
              </span>
            </div>
          )}

          {patient.signosVitales && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
              <div className="text-[10px] font-black uppercase text-slate-500 mb-1.5 flex items-center gap-1">
                <Activity className="w-3 h-3 text-rose-500" />
                <span>Últimos Signos Vitales Vinculados</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono text-xs">
                <div><span className="text-slate-400 text-[10px]">T/A:</span> <span className="font-bold">{patient.signosVitales.ta || '—'}</span></div>
                <div><span className="text-slate-400 text-[10px]">FC:</span> <span className="font-bold">{patient.signosVitales.fc ? `${patient.signosVitales.fc} lpm` : '—'}</span></div>
                <div><span className="text-slate-400 text-[10px]">FR:</span> <span className="font-bold">{patient.signosVitales.fr ? `${patient.signosVitales.fr} rpm` : '—'}</span></div>
                <div><span className="text-slate-400 text-[10px]">Temp:</span> <span className="font-bold">{patient.signosVitales.temp ? `${patient.signosVitales.temp} °C` : '—'}</span></div>
                <div><span className="text-slate-400 text-[10px]">SatO₂:</span> <span className="font-bold">{patient.signosVitales.satO2 ? `${patient.signosVitales.satO2} %` : '—'}</span></div>
              </div>
            </div>
          )}
        </div>
      </HisPanel>

      {showResumenModal && (
        <ResumenClinicoModal
          isOpen={showResumenModal}
          onClose={() => setShowResumenModal(false)}
          patient={patient}
          nota={parseNotaFromPatient(
            patient.historiaClinicaNom004,
            typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
          )}
          theme={theme}
          profile={profile}
        />
      )}
    </div>
  );
};
