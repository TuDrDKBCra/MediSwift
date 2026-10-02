import { useMemo, useState } from 'react';
import type { Patient, Theme } from '../types';
import type { UserProfile } from '../types/auth';
import { PdfExportService } from '../services/PdfExportService';
import { detectInsurerTemplate } from '../utils/pdfFormHelpers';
import { NOM004_SECTIONS } from '../types/nom004';
import { FileText, Shield, AlertTriangle, Download } from '../constants/icons';
import { InsurerTemplateViewer } from './InsurerTemplateViewer';
import { downloadHistoriaClinicaDocx } from '../utils/historiaClinicaDocx';

interface Props {
  patient: Patient;
  theme: Theme;
  profile?: UserProfile | null;
  context?: 'informe' | 'historial';
}

const PREVIEW_KEYS = [
  'motivoConsulta',
  'padecimientoActual',
  'antecedentesPersonalesPatologicos',
  'diagnostico',
  'codigoCie10',
  'estudiosAuxiliares',
  'tratamientoPlan',
] as const;

export function InsurerPdfPanel({ patient, theme, profile, context = 'historial' }: Props) {
  const [loading, setLoading] = useState(false);
  const template = useMemo(() => detectInsurerTemplate(patient.aseguradora ?? ''), [patient.aseguradora]);
  const hc = patient.historiaClinicaNom004;

  const filledCount = PREVIEW_KEYS.filter((k) => hc?.[k]?.trim()).length;
  const hasData = filledCount > 0 || !!patient.signosVitales;

  const handleGenerate = async () => {
    if (!template) {
      console.warn('No hay plantilla de autollenado para esta aseguradora. Disponible: CHUBB y Quálitas.');
      return;
    }
    if (!hasData) {
      console.warn('Complete la nota médica antes de generar el informe.');
      return;
    }
    setLoading(true);
    try {
      const ok = await PdfExportService.generateInsurerPdf(patient, profile);
      if (!ok) console.error('No se pudo generar el informe para esta aseguradora.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className={`rounded-xl border p-4 ${theme.border} ${theme.panelAlt}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <Shield className="w-5 h-5 text-mdc-teal shrink-0 mt-0.5" strokeWidth={1.75} />
            <div>
              <p className={`text-sm font-bold ${theme.text}`}>Documentos del paciente</p>
              <p className={`text-xs mt-1 ${theme.muted}`}>
                <strong>Historia clínica</strong> = formato hospitalario con los campos de la app.
                <strong> Informe aseguradora</strong> = PDF de siniestro (CHUBB / Quálitas), no es la HC.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                setLoading(true);
                try {
                  await downloadHistoriaClinicaDocx(patient, profile);
                } catch (e) {
                  console.error(e);
                  console.error('No se pudo generar el Word de historia clínica hospitalaria.');
                } finally {
                  setLoading(false);
                }
              }}
              disabled={loading}
              className="his-btn-primary disabled:opacity-50"
            >
              <Download className="w-4 h-4" strokeWidth={1.75} />
              Historia clínica (Word)
            </button>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading || !template}
              className="his-btn-print disabled:opacity-50"
              title="PDF de informe de aseguradora (CHUBB o Quálitas). No es la historia clínica."
            >
              <FileText className="w-4 h-4" strokeWidth={1.75} />
              {loading ? 'Generando…' : 'Informe aseguradora (PDF)'}
            </button>
          </div>
        </div>

        {template ? (
          <p className={`text-xs mt-3 ${theme.muted}`}>
            Plantilla detectada: <strong className={theme.text}>{template === 'chubb' ? 'CHUBB' : 'Quálitas'}</strong>
            {' · '}
            {filledCount} secciones con texto listas para el informe
          </p>
        ) : (
          <div className="flex items-start gap-2 mt-3 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
            <p className="text-xs">
              La aseguradora <strong>{patient.aseguradora}</strong> aún no tiene autollenado. CHUBB y Quálitas están configuradas.
            </p>
          </div>
        )}

        {hc && filledCount > 0 && (
          <div className={`mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] ${theme.text}`}>
            {hc.codigoCie10?.trim() && (
              <div className={`rounded-lg border px-2 py-1.5 ${theme.border}`}>
                <span className={`font-semibold ${theme.muted}`}>CIE-10: </span>
                <span className="font-mono">{hc.codigoCie10}</span>
              </div>
            )}
            {NOM004_SECTIONS.filter((s) => PREVIEW_KEYS.includes(s.key as typeof PREVIEW_KEYS[number]))
              .map((s) => {
                const raw = hc[s.key];
                const val = typeof raw === 'string' ? raw.trim() : '';
                if (!val) return null;
                return (
                  <div key={s.key} className={`rounded-lg border px-2 py-1.5 ${theme.border}`}>
                    <span className={`font-semibold ${theme.muted}`}>{s.label}: </span>
                    <span className="line-clamp-2">{val}</span>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      <InsurerTemplateViewer
        patient={patient}
        theme={theme}
        context={context}
        title="Vista previa del formato oficial"
        subtitle="Referencia del PDF de la aseguradora (campos en blanco)"
        compact
      />
    </div>
  );
}