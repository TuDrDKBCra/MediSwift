import { useMemo, useRef, useState } from 'react';
import type { Patient, Theme } from '../types';
import type { UserProfile } from '../types/auth';
import { HisPanel } from './ui/HisPanel';
import { NOM004_SECTIONS, parseNotaFromPatient } from '../types/nom004';
import { formatBirthDate } from '../utils/datetime';
import { ageLabel } from '../utils/patientAge';
import { PatientScanLinks } from './PatientScanLinks';
import { ResumenClinicoModal } from './ResumenClinicoModal';
import { PatientDocumentedRecordsPanel } from './clinical/PatientDocumentedRecordsPanel';
import { ExternalLink } from '../constants/icons';
import { printAcheSwiftHistoriaClinica } from '../utils/clinicalPrint';

interface Props {
  patient: Patient;
  theme: Theme;
  profile?: UserProfile | null;
}

const Section: React.FC<{ title: string; children: React.ReactNode; theme: Theme }> = ({
  title,
  children,
  theme,
}) => (
  <div className="mb-4">
    <h3 className={`font-bold text-mdc-teal border-b pb-1 mb-2 ${theme.border}`}>{title}</h3>
    <div className={`whitespace-pre-wrap ${theme.text}`}>{children}</div>
  </div>
);

const DataPoint: React.FC<{ label: string; value?: string | number | null; theme: Theme }> = ({
  label,
  value,
  theme,
}) => (
  <div className="flex">
    <span className={`w-40 ${theme.muted}`}>{label}:</span>
    <span className={`font-medium ${theme.text}`}>{value || 'N/A'}</span>
  </div>
);

export function Nom004Tab({ patient, theme, profile }: Props) {
  const printRef = useRef<HTMLDivElement>(null);
  const [showResumenModal, setShowResumenModal] = useState(false);


  const nota = useMemo(() => {
    return parseNotaFromPatient(
      patient.historiaClinicaNom004,
      typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
    );
  }, [patient.historiaClinicaNom004, patient.notaMedica]);

  const {
    nombre,
    fechaNacimiento,
    sexo,
    fechaIngreso,
    aseguradora,
    poliza,
    siniestro,
    signosVitales,
    solicitudes,
    receta,
  } = patient;

  const handleOpenInNewWindow = () => {
    printAcheSwiftHistoriaClinica(patient, nota, profile);
  };

  return (
    <div className="space-y-5">
      <PatientDocumentedRecordsPanel
        patient={patient}
        profile={profile}
        theme={theme}
        defaultExpanded={true}
      />

      <HisPanel
        title="Expediente / historia clínica hospitalaria"
        subtitle="Documentos clínicos del hospital (no es informe de aseguradora ni cobranza)"
        actions={
          <div className="flex flex-wrap items-center gap-2">

            <button
              type="button"
              onClick={handleOpenInNewWindow}
              className="his-btn-primary min-h-[44px] flex items-center gap-1.5 bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-500 hover:to-blue-500 shadow-xs font-bold"
              title="Abrir el formato completo diligenciado en una nueva ventana con membrete, timestamp oficial y firma digital"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Abrir en Nueva Ventana</span>
            </button>

          </div>
        }
      >
        <div ref={printRef} className="font-mono text-sm">
          <div className="hidden print:block">
            <h2>Expediente Clínico: {nombre}</h2>
          </div>
          <Section title="FICHA DE IDENTIFICACIÓN" theme={theme}>
            <DataPoint label="Nombre" value={nombre} theme={theme} />
            <DataPoint label="Edad" value={ageLabel(patient)} theme={theme} />
            <DataPoint
              label="Fecha de nacimiento"
              value={formatBirthDate(fechaNacimiento)}
              theme={theme}
            />
            <DataPoint label="Sexo" value={sexo as string} theme={theme} />
            <DataPoint label="Fecha de Ingreso" value={fechaIngreso} theme={theme} />
            <DataPoint label="Aseguradora" value={aseguradora} theme={theme} />
            <DataPoint label="Póliza" value={poliza} theme={theme} />
            <DataPoint label="Siniestro" value={siniestro} theme={theme} />
            <div className="mt-3">
              <p className={`text-[10px] font-bold uppercase ${theme.muted} mb-1`}>
                Documentos de ingreso
              </p>
              <PatientScanLinks patient={patient} />
            </div>
          </Section>

          <Section title="SIGNOS VITALES Y TRIAGE" theme={theme}>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              <DataPoint label="T/A" value={signosVitales?.ta} theme={theme} />
              <DataPoint
                label="Frec. Cardiaca"
                value={signosVitales?.fc ? `${signosVitales.fc} lpm` : 'N/A'}
                theme={theme}
              />
              <DataPoint
                label="Frec. Respiratoria"
                value={signosVitales?.fr ? `${signosVitales.fr} rpm` : 'N/A'}
                theme={theme}
              />
              <DataPoint
                label="Temperatura"
                value={signosVitales?.temp ? `${signosVitales.temp} °C` : 'N/A'}
                theme={theme}
              />
              <DataPoint
                label="Glucosa"
                value={signosVitales?.glucosa ? `${signosVitales.glucosa} mg/dL` : 'N/A'}
                theme={theme}
              />
              <DataPoint
                label="Sat O₂"
                value={signosVitales?.satO2 ? `${signosVitales.satO2} %` : 'N/A'}
                theme={theme}
              />
            </div>
            {signosVitales?.notasTriage && (
              <p className={`mt-2 ${theme.muted}`}>{signosVitales.notasTriage}</p>
            )}
          </Section>

          <Section title="HISTORIA CLÍNICA HOSPITALARIA" theme={theme}>
            {NOM004_SECTIONS.map((s) => {
              const raw = nota[s.key];
              const val = typeof raw === 'string' ? raw.trim() : '';
              if (!val && s.key !== 'diagnostico') return null;
              return (
                <div key={s.key} className="mb-3">
                  <p className={`text-[10px] font-bold uppercase ${theme.muted}`}>{s.label}</p>
                  <p className="mt-0.5">{val || 'Sin registrar.'}</p>
                </div>
              );
            })}
            {nota.codigoCie10?.trim() && (
              <DataPoint label="CIE-10" value={nota.codigoCie10} theme={theme} />
            )}
          </Section>

          <Section title="SOLICITUDES" theme={theme}>
            <DataPoint
              label="Laboratorio"
              value={solicitudes?.lab || 'Sin registrar.'}
              theme={theme}
            />
            <DataPoint
              label="Imagenología"
              value={solicitudes?.imaging || 'Sin registrar.'}
              theme={theme}
            />
          </Section>

          <Section title="RECETA MÉDICA" theme={theme}>
            {typeof receta === 'string'
              ? receta
              : Array.isArray(receta)
              ? receta
                  .map((r, i) => `${i + 1}. ${r.medicamento} — ${r.indicacion}`)
                  .join('\n')
              : 'Sin registrar.'}
          </Section>
        </div>
      </HisPanel>

      {/* Modal Interactivo de Resumen Clínico / Derechohabiencia */}
      <ResumenClinicoModal
        isOpen={showResumenModal}
        onClose={() => setShowResumenModal(false)}
        patient={patient}
        nota={nota}
        theme={theme}
        profile={profile}
      />


    </div>
  );
};

