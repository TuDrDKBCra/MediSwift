import { useMemo } from 'react';
import type { Patient, Theme } from '../types';
import type { UserProfile } from '../types/auth';
import { HisPanel } from './ui/HisPanel';
import { NOM004_SECTIONS, parseNotaFromPatient } from '../types/nom004';
import { formatBirthDate } from '../utils/datetime';
import { ageLabel } from '../utils/patientAge';
import { PatientScanLinks } from './PatientScanLinks';
import { PatientDocumentedRecordsPanel } from './clinical/PatientDocumentedRecordsPanel';
import { LetterSheetCanvas } from './clinical/LetterSheetCanvas';
import { ExternalLink } from '../constants/icons';
import { printAcheSwiftHistoriaClinica } from '../utils/clinicalPrint';
import { printAcheSwiftHcPed } from '../utils/printAcheSwiftHcPed';
import { printAcheSwiftHcRn } from '../utils/printAcheSwiftHcRn';

interface Props {
  patient: Patient;
  theme: Theme;
  profile?: UserProfile | null;
}

const SheetSection: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <div className="mb-4">
    <div className="as-sec">{title}</div>
    <div className="whitespace-pre-wrap text-slate-900 bg-white border border-t-0 border-[#1F4E79]/30 p-3 text-xs leading-relaxed">
      {children}
    </div>
  </div>
);

const SheetDataPoint: React.FC<{ label: string; value?: string | number | null }> = ({
  label,
  value,
}) => (
  <div className="flex gap-2 py-0.5">
    <span className="w-40 shrink-0 text-slate-600 font-semibold">{label}:</span>
    <span className="font-medium text-slate-900">{value || '—'}</span>
  </div>
);

export function Nom004Tab({ patient, theme, profile }: Props) {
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
    if (nota.tipoModalidad === 'pediatrico') {
      printAcheSwiftHcPed(patient, nota, profile);
    } else if (nota.tipoModalidad === 'rn') {
      printAcheSwiftHcRn(patient, nota, profile);
    } else {
      printAcheSwiftHistoriaClinica(patient, nota, profile);
    }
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
        subtitle="Documentos clínicos del expediente hospitalario"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOpenInNewWindow}
              className="his-btn-primary min-h-[44px] flex items-center gap-1.5 bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-500 hover:to-blue-500 shadow-xs font-bold"
              title="Abrir el formato completo diligenciado en una nueva ventana con membrete oficial"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Abrir en Nueva Ventana</span>
            </button>
          </div>
        }
      >
        <LetterSheetCanvas
          id="print-area-expediente"
          docId="expediente_resumen"
          patientId={patient.id}
          enableInlineEdit={false}
          showMarginControls={true}
        >
          <div className="as-doc w-full bg-white text-slate-900 font-sans text-xs">
            <div className="as-header mb-4 pb-2 border-b-2 border-[#1F4E79]">
              <h2>EXPEDIENTE CLÍNICO: {nombre}</h2>
            </div>

            <SheetSection title="FICHA DE IDENTIFICACIÓN">
              <SheetDataPoint label="Nombre" value={nombre} />
              <SheetDataPoint label="Edad" value={ageLabel(patient)} />
              <SheetDataPoint label="Fecha de nacimiento" value={formatBirthDate(fechaNacimiento)} />
              <SheetDataPoint label="Sexo" value={sexo as string} />
              <SheetDataPoint label="Fecha de Ingreso" value={fechaIngreso} />
              <SheetDataPoint label="Aseguradora" value={aseguradora} />
              <SheetDataPoint label="Póliza" value={poliza} />
              <SheetDataPoint label="Siniestro" value={siniestro} />
              <div className="mt-3">
                <p className="text-[10px] font-bold uppercase text-slate-600 mb-1">
                  Documentos de ingreso
                </p>
                <PatientScanLinks patient={patient} />
              </div>
            </SheetSection>

            <SheetSection title="SIGNOS VITALES Y TRIAGE">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                <SheetDataPoint label="T/A" value={signosVitales?.ta} />
                <SheetDataPoint
                  label="Frec. Cardiaca"
                  value={signosVitales?.fc ? `${signosVitales.fc} lpm` : '—'}
                />
                <SheetDataPoint
                  label="Frec. Respiratoria"
                  value={signosVitales?.fr ? `${signosVitales.fr} rpm` : '—'}
                />
                <SheetDataPoint
                  label="Temperatura"
                  value={signosVitales?.temp ? `${signosVitales.temp} °C` : '—'}
                />
                <SheetDataPoint
                  label="Glucosa"
                  value={signosVitales?.glucosa ? `${signosVitales.glucosa} mg/dL` : '—'}
                />
                <SheetDataPoint
                  label="Sat O₂"
                  value={signosVitales?.satO2 ? `${signosVitales.satO2} %` : '—'}
                />
              </div>
              {signosVitales?.notasTriage && (
                <p className="mt-2 text-slate-700">{signosVitales.notasTriage}</p>
              )}
            </SheetSection>

            <SheetSection title="HISTORIA CLÍNICA HOSPITALARIA">
              {NOM004_SECTIONS.map((s) => {
                const raw = nota[s.key];
                const val = typeof raw === 'string' ? raw.trim() : '';
                if (!val && s.key !== 'diagnostico') return null;
                return (
                  <div key={s.key} className="mb-3">
                    <p className="text-[10px] font-bold uppercase text-[#1F4E79]">{s.label}</p>
                    <p className="mt-0.5 text-slate-900">{val || 'Sin registrar.'}</p>
                  </div>
                );
              })}
              {nota.codigoCie10?.trim() && (
                <SheetDataPoint label="CIE-10" value={nota.codigoCie10} />
              )}
            </SheetSection>

            <SheetSection title="SOLICITUDES">
              <SheetDataPoint label="Laboratorio" value={solicitudes?.lab || 'Sin registrar.'} />
              <SheetDataPoint label="Imagenología" value={solicitudes?.imaging || 'Sin registrar.'} />
            </SheetSection>

            <SheetSection title="RECETA MÉDICA">
              {typeof receta === 'string'
                ? receta
                : Array.isArray(receta)
                  ? receta.map((r, i) => `${i + 1}. ${r.medicamento} — ${r.indicacion}`).join('\n')
                  : 'Sin registrar.'}
            </SheetSection>
          </div>
        </LetterSheetCanvas>
      </HisPanel>
    </div>
  );
}
