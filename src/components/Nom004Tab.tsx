import { useMemo, useRef, useState } from 'react';
import type { Patient, Theme } from '../types';
import type { UserProfile } from '../types/auth';
import { HisPanel } from './ui/HisPanel';
import { PdfExportService } from '../services/PdfExportService';
import { downloadHistoriaClinicaDocx } from '../utils/historiaClinicaDocx';
import { NOM004_SECTIONS, parseNotaFromPatient } from '../types/nom004';
import { formatBirthDate } from '../utils/datetime';
import { ageLabel } from '../utils/patientAge';
import { PatientScanLinks } from './PatientScanLinks';
import { ResumenClinicoModal } from './ResumenClinicoModal';
import { Nom024PrintModal } from './clinical/Nom024PrintModal';
import { FileText, Download, Printer, ExternalLink, Sparkles } from '../constants/icons';
import { openClinicalPrintWindow, type ClinicalPrintSection } from '../utils/clinicalPrintViewer';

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
  const [showNom024Modal, setShowNom024Modal] = useState(false);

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

  const handlePrintHospital = () => {
    PdfExportService.generateAndOpenPdf(patient, 'hospital', profile);
  };

  const handleOpenInNewWindow = () => {
    const sections: ClinicalPrintSection[] = [
      {
        title: '1. SIGNOS VITALES Y SOMATOMETRÍA',
        items: [
          { label: 'T/A', value: signosVitales?.ta ? `${signosVitales.ta} mmHg` : undefined },
          { label: 'FC', value: signosVitales?.fc ? `${signosVitales.fc} lpm` : undefined },
          { label: 'FR', value: signosVitales?.fr ? `${signosVitales.fr} rpm` : undefined },
          { label: 'Temp', value: signosVitales?.temp ? `${signosVitales.temp} °C` : undefined },
          { label: 'SatO2', value: signosVitales?.satO2 ? `${signosVitales.satO2} %` : undefined },
          { label: 'Glucosa', value: signosVitales?.glucosa ? `${signosVitales.glucosa} mg/dL` : undefined },
          { label: 'Peso', value: nota.somatometria?.peso ? `${nota.somatometria.peso} kg` : undefined },
          { label: 'Talla', value: nota.somatometria?.talla ? `${nota.somatometria.talla} cm` : undefined },
          { label: 'IMC', value: nota.somatometria?.imc ? `${nota.somatometria.imc} kg/m²` : undefined },
        ],
      },
    ];

    if (nota.motivoConsulta) sections.push({ title: '2. MOTIVO DE CONSULTA', content: String(nota.motivoConsulta) });
    if (nota.padecimientoActual) sections.push({ title: '3. PADECIMIENTO ACTUAL', content: String(nota.padecimientoActual) });
    if (nota.antecedentesHeredofamiliares) sections.push({ title: '4. ANTECEDENTES HEREDO-FAMILIARES', content: String(nota.antecedentesHeredofamiliares) });
    if (nota.antecedentesPersonalesNoPatologicos) sections.push({ title: '5. ANTECEDENTES PERSONALES NO PATOLÓGICOS', content: String(nota.antecedentesPersonalesNoPatologicos) });
    if (nota.antecedentesPersonalesPatologicos) sections.push({ title: '6. ANTECEDENTES PERSONALES PATOLÓGICOS', content: String(nota.antecedentesPersonalesPatologicos) });
    if (nota.antecedentesGinecoObstetricos) sections.push({ title: '7. ANTECEDENTES GINECO-OBSTÉTRICOS', content: String(nota.antecedentesGinecoObstetricos) });
    if (nota.interrogatorioAparatosSistemas) sections.push({ title: '8. INTERROGATORIO POR APARATOS Y SISTEMAS', content: String(nota.interrogatorioAparatosSistemas) });
    if (nota.exploracionFisica) sections.push({ title: '9. EXPLORACIÓN FÍSICA SEGMENTARIA', content: String(nota.exploracionFisica) });
    if (nota.estudiosAuxiliares || solicitudes?.lab || solicitudes?.imaging) {
      sections.push({
        title: '10. ESTUDIOS AUXILIARES Y SOLICITUDES',
        content: nota.estudiosAuxiliares ? String(nota.estudiosAuxiliares) : undefined,
        items: [
          ...(solicitudes?.lab ? [{ label: 'Laboratorio', value: String(solicitudes.lab) }] : []),
          ...(solicitudes?.imaging ? [{ label: 'Imagenología', value: String(solicitudes.imaging) }] : []),
        ],
      });
    }

    sections.push({
      title: '11. DIAGNÓSTICO(S) CLÍNICO(S) Y PRONÓSTICO',
      items: [
        { label: 'Diagnóstico Principal', value: nota.diagnostico ? String(nota.diagnostico) : patient.diagnostico ? String(patient.diagnostico) : 'Por determinar' },
        { label: 'Código CIE-10', value: nota.codigoCie10 ? String(nota.codigoCie10) : '—' },
        { label: 'Pronóstico', value: nota.pronostico ? String(nota.pronostico) : 'Reservado a evolución' },
      ],
    });

    if (nota.tratamientoPlan) sections.push({ title: '12. PLAN DE TRATAMIENTO E INDICACIONES MÉDICAS', content: String(nota.tratamientoPlan) });
    if (receta) {
      sections.push({
        title: '13. RECETA FARMACOLÓGICA ASOCIADA',
        content:
          typeof receta === 'string'
            ? receta
            : Array.isArray(receta)
            ? receta.map((r, i) => `${i + 1}. ${r.medicamento} — ${r.indicacion}`).join('\n')
            : undefined,
      });
    }

    openClinicalPrintWindow({
      documentTitle: 'HISTORIA CLÍNICA HOSPITALARIA COMPLETA (NOM-004)',
      documentSubtitle: 'Norma Oficial Mexicana NOM-004-SSA3-2012 / NOM-024-SSA3-2012',
      badge: 'EXPEDIENTE CLÍNICO',
      patient,
      profile,
      timestamp: new Date(),
      sections,
    });
  };

  return (
    <div className="space-y-5">
      <HisPanel
        title="Expediente / historia clínica hospitalaria"
        subtitle="NOM-004 · Documentos clínicos del hospital (no es informe de aseguradora ni cobranza)"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNom024Modal(true)}
              className="his-btn-primary min-h-[44px] flex items-center gap-1.5 bg-gradient-to-r from-[#0B2F64] via-[#1F4E79] to-[#2563eb] hover:from-[#1F4E79] hover:to-[#1e40af] text-white shadow-xs font-bold"
              title="Abrir catálogo oficial de los 8 formatos clínicos NOM-024 (Indicaciones, Evolución, Interconsulta, etc.)"
            >
              <Sparkles className="w-4 h-4 text-blue-200" />
              <span>Formatos NOM-024 (8 Docs)</span>
            </button>
            <button
              type="button"
              onClick={handleOpenInNewWindow}
              className="his-btn-primary min-h-[44px] flex items-center gap-1.5 bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-500 hover:to-blue-500 shadow-xs font-bold"
              title="Abrir el formato completo diligenciado en una nueva ventana con membrete, timestamp oficial y firma digital"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Abrir en Nueva Ventana</span>
            </button>
            <button
              type="button"
              onClick={() => downloadHistoriaClinicaDocx(patient, profile, nota)}
              className="his-btn-secondary min-h-[44px] flex items-center gap-1.5"
              title="Historia clínica hospitalaria en Word con los datos capturados"
            >
              <Download className="w-4 h-4" strokeWidth={1.75} />
              <span>Historia clínica (Word)</span>
            </button>
            <button
              type="button"
              onClick={handlePrintHospital}
              className="his-btn-print min-h-[44px] flex items-center gap-1.5"
              title="PDF genérico hospital (no es informe de aseguradora)"
            >
              <Printer className="w-4 h-4" strokeWidth={1.75} />
              <span>Formato hospital PDF</span>
            </button>
            <button
              type="button"
              onClick={() => setShowResumenModal(true)}
              className="his-btn-print min-h-[44px] flex items-center gap-1.5"
              title="Abre el editor y visor del resumen en prosa para la unidad de derechohabiencia (SOAP)"
            >
              <FileText className="w-4 h-4" strokeWidth={1.75} />
              <span>Resumen derechohabiencia (SOAP)</span>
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

          <Section title="HISTORIA CLÍNICA (NOM-004)" theme={theme}>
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

      {/* Modal de Impresión de los 8 Documentos NOM-024 */}
      <Nom024PrintModal
        isOpen={showNom024Modal}
        onClose={() => setShowNom024Modal(false)}
        patient={patient}
        theme={theme}
        profile={profile}
        nota={nota}
      />
    </div>
  );
};
