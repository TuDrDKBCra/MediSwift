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
  <div style={{ marginBottom: '12px' }}>
    <div className="as-sec">{title}</div>
    <div style={{ padding: '6px 8px', whiteSpace: 'pre-wrap', border: '1px solid #cbd5e1', borderTop: 'none', background: '#ffffff', color: '#0f172a', fontSize: '10.5px', lineHeight: 1.4 }}>
      {children}
    </div>
  </div>
);

const SheetDataPoint: React.FC<{ label: string; value?: string | number | null }> = ({
  label,
  value,
}) => (
  <div className="as-field">
    <span className="as-lbl">{label}:</span>
    <span className="as-val">{value || '—'}</span>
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
          <div className="as-doc" style={{ width: '100%', background: '#ffffff', color: '#0f172a' }}>
            <div className="as-header">
              <h2>EXPEDIENTE CLÍNICO: {nombre}</h2>
            </div>

            <SheetSection title="FICHA DE IDENTIFICACIÓN">
              <div className="as-grid">
                <SheetDataPoint label="Nombre" value={nombre} />
                <SheetDataPoint label="Edad" value={ageLabel(patient)} />
                <SheetDataPoint label="Fecha de nacimiento" value={formatBirthDate(fechaNacimiento)} />
                <SheetDataPoint label="Sexo" value={sexo as string} />
                <SheetDataPoint label="Fecha de Ingreso" value={fechaIngreso} />
                <SheetDataPoint label="Aseguradora" value={aseguradora} />
                <SheetDataPoint label="Póliza" value={poliza} />
                <SheetDataPoint label="Siniestro" value={siniestro} />
              </div>
              <div style={{ marginTop: '8px' }}>
                <p style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', color: '#475569', margin: '0 0 4px' }}>
                  Documentos de ingreso
                </p>
                <PatientScanLinks patient={patient} />
              </div>
            </SheetSection>

            <SheetSection title="SIGNOS VITALES Y TRIAGE">
              <div className="as-grid">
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
                <p style={{ marginTop: '6px', color: '#334155' }}>{signosVitales.notasTriage}</p>
              )}
            </SheetSection>

            <SheetSection title="HISTORIA CLÍNICA HOSPITALARIA">
              {NOM004_SECTIONS.map((s) => {
                const raw = nota[s.key];
                const val = typeof raw === 'string' ? raw.trim() : '';
                if (!val && s.key !== 'diagnostico') return null;
                return (
                  <div key={s.key} style={{ marginBottom: '8px' }}>
                    <p style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', color: '#1F4E79', margin: 0 }}>{s.label}</p>
                    <p style={{ margin: '2px 0 0', color: '#0f172a' }}>{val || 'Sin registrar.'}</p>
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
