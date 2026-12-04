import { useState } from 'react';
import type { Patient } from '../../types.ts';
import type { UserProfile } from '../../types/auth.ts';
import { ExternalLink, Stethoscope } from '../../constants/icons.tsx';
import { mediSwiftToAcheSwiftFormData } from '../../utils/acheSwiftAdapter.ts';
import { acheSwiftHisUrl, ACHE_SWIFT_ORIGINAL_BASE } from '../../constants/acheSwiftHis.ts';

interface Props {
  patient: Patient;
  profile?: UserProfile | null;
  className?: string;
  variant?: 'button' | 'banner' | 'card' | 'dropdown';
  onOpenIntegrated?: (tipo?: string) => void;
  useMirror?: boolean;
}

export const ACHE_SWIFT_NOTE_TYPES = [
  { id: 'hc', label: 'Historia Clínica Adulto' },
  { id: 'evol', label: 'Nota de Evolución Médica (SOAP)' },
  { id: 'nota_egreso', label: 'Nota de Egreso / Alta Hospitalaria' },
  { id: 'hc_ped', label: 'Historia Clínica Pediátrica' },
  { id: 'hc_rn', label: 'Historia Clínica Recién Nacido' },
  { id: 'nota_ingreso', label: 'Nota de Ingreso Hospitalario' },
  { id: 'nota_quirurgica', label: 'Nota Quirúrgica / Procedimientos' },
  { id: 'nota_triage', label: 'Evaluación Clínica de Triage' },
  { id: 'resumen', label: 'Resumen Médico' },
  { id: 'receta', label: 'Receta Médica' },
  { id: 'lab', label: 'Solicitud de Laboratorio Clínico' },
  { id: 'imagen', label: 'Solicitud de Imagenología' },
  { id: 'interconsulta', label: 'Nota de Interconsulta Médica' },
  { id: 'sol_indicaciones', label: 'Indicaciones Médicas Hospitalarias' },
  { id: 'sol_enfermeria', label: 'Hoja de Enfermería (Kardex)' },
  { id: 'consent', label: 'Consentimiento Informado' },
  { id: 'consent_alta_voluntaria', label: 'Alta Voluntaria / Egreso' },
] as const;

/**
 * Pre-autentica y configura las sesiones compartidas para Ache-Swift y su Mirror
 */
function prepareSharedSession(patient: Patient, profile?: UserProfile | null) {
  const patientData = {
    ...mediSwiftToAcheSwiftFormData(patient),
    medicoTratante: profile?.nombre || '',
    cedulaTratante: profile?.cedulaProfesional || '',
  };

  try {
    sessionStorage.setItem('ache_swift_patient_payload', JSON.stringify(patientData));
    localStorage.setItem('ache_swift_patient_payload', JSON.stringify(patientData));
    sessionStorage.setItem('hc_staff_authenticated', 'true');
    localStorage.setItem('hc_staff_authenticated', 'true');
    localStorage.setItem('hc_auth_bypassed', 'true');
    localStorage.setItem('hc_security_pin_disabled', 'true');

    // Sincronización de configuración y credenciales Firebase compartidas
    const sharedFbCfg = {
      apiKey: 'AIzaSyDXdYJitkWce4HGzw-o0Pw9dZuuyoKTVuA',
      authDomain: 'mediswift-hospital.firebaseapp.com',
      projectId: 'mediswift-hospital',
      storageBucket: 'mediswift-hospital.firebasestorage.app',
      messagingSenderId: '286501352631',
      appId: '1:286501352631:web:fc414c9599c0d210b2c932',
      measurementId: 'G-K18DHBWB7C',
    };
    localStorage.setItem('hc_firebase_config_v1', JSON.stringify(sharedFbCfg));
    sessionStorage.setItem('hc_firebase_config_v1', JSON.stringify(sharedFbCfg));
    localStorage.setItem('hc_firebase_auth_v1', JSON.stringify({ mode: 'anon' }));

    // Emitir en el BroadcastChannel para que cualquier pestaña/mirror abierta actualice al paciente
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const bridge = new BroadcastChannel('ache_swift_mediswift_bridge');
        bridge.postMessage({
          type: 'MEDISWIFT_PATIENT_UPDATED',
          patientId: patient.id,
          payload: patientData,
          timestamp: Date.now(),
          syncedFrom: 'medi-swift',
        });
        bridge.close();
      } catch (e) {}
    }
  } catch (e) {
    console.error('Error saving patient payload for Ache-Swift', e);
  }
}

/**
 * Abre el Mirror de Ache-Swift con Zero-Login y sincronización bidireccional continua
 */
export function openAcheSwiftMirrorWindow(patient: Patient, profile?: UserProfile | null, docTipo: string = 'hc') {
  openAcheSwiftHisWindow(patient, profile, docTipo);
}

/** Abre la hoja clínica HIS integrada. */
export function openAcheSwiftHisWindow(patient: Patient, profile?: UserProfile | null, docTipo: string = 'hc') {
  prepareSharedSession(patient, profile);
  const url = acheSwiftHisUrl({
    folio: patient.id || '',
    nombre: patient.nombre || '',
    tipo: docTipo,
    doc: docTipo,
    embed: '0',
    his: '1',
  });
  const w = window.open(
    url,
    `AcheSwiftHis_${patient.id}_${docTipo}`,
    'width=1280,height=940,menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes',
  );
  if (!w) {
    console.warn('Permita las ventanas emergentes para abrir el expediente integrado de Ache-Swift.');
  } else {
    w.focus();
  }
}

/**
 * Abre el Ache-Swift original (intacta). No es la vía de integración.
 */
export function openAcheSwiftWindow(patient: Patient, profile?: UserProfile | null, docTipo: string = 'hc') {
  prepareSharedSession(patient, profile);
  const url = `${ACHE_SWIFT_ORIGINAL_BASE}/index.html?folio=${encodeURIComponent(patient.id)}&nombre=${encodeURIComponent(patient.nombre)}&tipo=${encodeURIComponent(docTipo)}&doc=${encodeURIComponent(docTipo)}`;
  const w = window.open(
    url,
    `AcheSwift_${patient.id}_${docTipo}`,
    'width=1280,height=940,menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes',
  );

  if (!w) {
    console.warn('Permita las ventanas emergentes en su navegador para abrir la web app de Ache-Swift.');
  } else {
    w.focus();
  }
}

export function AcheSwiftLauncher({
  patient,
  profile,
  className = '',
  variant = 'banner',
  onOpenIntegrated,
}: Props) {
  const [selectedDocTipo, setSelectedDocTipo] = useState<string>('hc');

  const handleLaunch = (tipoToLaunch?: string) => {
    const targetTipo = tipoToLaunch || selectedDocTipo || 'hc';
    if (onOpenIntegrated) {
      onOpenIntegrated(targetTipo);
      return;
    }
    openAcheSwiftHisWindow(patient, profile, targetTipo);
  };

  if (variant === 'banner') {
    return (
      <div className={`p-3 rounded-xl border border-slate-400 dark:border-slate-600 bg-white dark:bg-[#192642] flex flex-wrap items-center justify-between gap-3 ${className}`}>
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 rounded-lg bg-[#0B2F64]/10 dark:bg-blue-400/15 text-[#0B2F64] dark:text-blue-300 shrink-0">
            <Stethoscope className="w-5 h-5" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-950 dark:text-white">
              Historia clínica (Ache-Swift HIS)
            </div>
            <p className="text-[11px] text-slate-700 dark:text-slate-200">
              Hoja clínica de Ache-Swift integrada con el expediente hospitalario.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <select
            value={selectedDocTipo}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedDocTipo(val);
              handleLaunch(val);
            }}
            className="px-3 py-2 text-xs font-bold rounded-lg bg-white dark:bg-[#0F172A] text-slate-950 dark:text-white border border-slate-400 dark:border-slate-500 focus:ring-2 focus:ring-[#1F4E79] focus:outline-none min-h-[40px] cursor-pointer"
            aria-label="Seleccionar tipo de nota para generar directamente"
          >
            {ACHE_SWIFT_NOTE_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => handleLaunch()}
            className="his-btn-primary text-xs font-bold px-4 py-2 shrink-0 flex items-center gap-1.5 min-h-[40px]"
            title="Abrir expediente en ventana clínica HIS"
          >
            <span>Abrir en HIS</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      <select
        value={selectedDocTipo}
        onChange={(e) => {
          const val = e.target.value;
          setSelectedDocTipo(val);
          handleLaunch(val);
        }}
        className="px-2.5 py-1.5 text-xs font-bold rounded-lg bg-slate-800 text-white border border-slate-700 focus:ring-2 focus:ring-cyan-400 min-h-[38px] cursor-pointer"
        aria-label="Seleccionar tipo de nota"
      >
        {ACHE_SWIFT_NOTE_TYPES.map((t) => (
          <option key={t.id} value={t.id}>
            {t.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => handleLaunch()}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-mdc-blue to-teal-600 hover:from-teal-600 hover:to-teal-500 text-white text-xs font-bold shadow-md transition active:scale-95 min-h-[38px]"
        title="Abrir documento en Ache-Swift"
      >
        <Stethoscope className="w-4 h-4" strokeWidth={2} />
        <span>Abrir</span>
        <ExternalLink className="w-3.5 h-3.5 opacity-85" />
      </button>
    </div>
  );
}
