import type { Patient } from '../../types';
import type { UserProfile } from '../../types/auth';
import { ExternalLink, Stethoscope } from '../../constants/icons';

interface Props {
  patient: Patient;
  profile?: UserProfile | null;
  className?: string;
  variant?: 'button' | 'banner' | 'card';
  onOpenIntegrated?: () => void;
}

/**
 * Abre la web app auténtica de Ache-Swift por defecto en una ventana emergente (pop-out),
 * transfiriendo los datos del paciente activo sin alterar el formato nativo de Ache-Swift.
 */
export function openAcheSwiftWindow(patient: Patient, profile?: UserProfile | null) {
  const patientData = {
    id: patient.id,
    nombre: patient.nombre,
    edad: patient.edad,
    sexo: patient.sexo,
    fechaNacimiento: patient.fechaNacimiento,
    fechaIngreso: patient.fechaIngreso,
    horaRecepcion: patient.horaRecepcion,
    aseguradora: patient.aseguradora,
    poliza: patient.poliza,
    siniestro: patient.siniestro,
    diagnostico: patient.diagnostico,
    signosVitales: patient.signosVitales,
    historiaClinicaNom004: patient.historiaClinicaNom004,
    medicoTratante: profile?.nombre || '',
    cedulaTratante: profile?.cedulaProfesional || '',
  };

  try {
    sessionStorage.setItem('ache_swift_patient_payload', JSON.stringify(patientData));
    localStorage.setItem('ache_swift_patient_payload', JSON.stringify(patientData));
    sessionStorage.setItem('hc_staff_authenticated', 'true');
    localStorage.setItem('hc_staff_authenticated', 'true');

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
  } catch (e) {
    console.error('Error saving patient payload for Ache-Swift', e);
  }

  // URL a la web app original de Ache-Swift
  const url = `/ache-swift/index.html?folio=${encodeURIComponent(patient.id)}&nombre=${encodeURIComponent(patient.nombre)}`;

  // Pop-out en ventana dedicada
  const w = window.open(
    url,
    `AcheSwift_${patient.id}`,
    'width=1240,height=920,menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes',
  );

  if (!w) {
    alert('Permita las ventanas emergentes en su navegador para abrir la web app de Ache-Swift.');
  } else {
    w.focus();
  }
}

export function AcheSwiftLauncher({
  patient,
  profile,
  className = '',
  variant = 'button',
}: Props) {
  const handlePopOut = () => {
    openAcheSwiftWindow(patient, profile);
  };

  if (variant === 'banner') {
    return (
      <div className={`p-3 rounded-xl bg-gradient-to-r from-blue-900/40 via-teal-900/30 to-slate-900 border border-teal-500/30 flex items-center justify-between gap-3 ${className}`}>
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-mdc-teal/10 text-mdc-teal border border-mdc-teal/30">
            <Stethoscope className="w-5 h-5" strokeWidth={2} />
          </div>
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <span>Web App Ache-Swift</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-mdc-teal/20 text-mdc-teal font-extrabold uppercase">NOM-004</span>
            </div>
            <p className="text-[11px] text-slate-300">Abrir el formato y suite original de Ache-Swift en ventana emergente (Pop-out)</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handlePopOut}
          className="his-btn-primary text-xs font-bold px-3.5 py-2 shrink-0 flex items-center gap-1.5 shadow-md hover:scale-105 transition"
        >
          <span>Abrir Ache-Swift</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handlePopOut}
      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-mdc-blue to-teal-600 hover:from-teal-600 hover:to-teal-500 text-white text-xs font-bold shadow-md transition active:scale-95 ${className}`}
      title="Abrir web app oficial de Ache-Swift en ventana emergente (Pop-out)"
    >
      <Stethoscope className="w-4 h-4" strokeWidth={2} />
      <span>Historia Clínica Ache-Swift</span>
      <ExternalLink className="w-3.5 h-3.5 opacity-85" />
    </button>
  );
}
