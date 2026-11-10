import { useEffect, useMemo, useState } from 'react';
import type { Patient, Theme } from '../types';
import type { UserProfile } from '../types/auth';
import { PdfExportService } from '../services/PdfExportService';
import { useInsurerFormats } from '../hooks/useInsurerFormats';
import { useInsuranceTemplates } from '../hooks/useInsuranceTemplates';
import { findInsurerForPatient } from '../utils/insurerMatch';
import {
  hasInsurerAutofillCapability,
  loadPublishedFormatForInsurer,
  type PublishedInsurerFormatMatch,
} from '../insurance/resolveInsurerAutofill';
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
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const { insurers } = useInsurerFormats(true);
  const { templates } = useInsuranceTemplates(true);
  const matchedInsurer = useMemo(
    () => findInsurerForPatient(patient.aseguradora, insurers),
    [patient.aseguradora, insurers],
  );
  const [publishedState, setPublishedState] = useState<{
    key: string;
    match: PublishedInsurerFormatMatch | null;
  }>({ key: '', match: null });

  const matchedId = matchedInsurer?.id;
  const matchedNombre = matchedInsurer?.nombre ?? patient.aseguradora ?? '';
  const publishedTargetKey =
    matchedInsurer || patient.aseguradora ? `${matchedId ?? ''}::${matchedNombre}` : '';
  const publishedMatch =
    publishedTargetKey && publishedState.key === publishedTargetKey ? publishedState.match : null;

  useEffect(() => {
    if (!publishedTargetKey) return;
    let cancelled = false;
    loadPublishedFormatForInsurer(matchedId, matchedNombre)
      .then((found) => {
        if (!cancelled) setPublishedState({ key: publishedTargetKey, match: found });
      })
      .catch(() => {
        if (!cancelled) setPublishedState({ key: publishedTargetKey, match: null });
      });
    return () => {
      cancelled = true;
    };
  }, [publishedTargetKey, matchedId, matchedNombre]);

  const capability = useMemo(
    () =>
      hasInsurerAutofillCapability({
        insurer: matchedInsurer,
        insurerName: patient.aseguradora,
        templates,
        hasPublishedEngineFormat: Boolean(publishedMatch),
      }),
    [matchedInsurer, patient.aseguradora, templates, publishedMatch],
  );

  const canAutofill = capability.capable;
  const detectedLabel =
    matchedInsurer?.nombre ||
    capability.fillableTemplates[0]?.name ||
    patient.aseguradora ||
    'Aseguradora';
  const hc = patient.historiaClinicaNom004;

  const filledCount = PREVIEW_KEYS.filter((k) => hc?.[k]?.trim()).length;
  const hasData = filledCount > 0 || !!patient.signosVitales;

  const handleGenerate = async () => {
    setErrorMsg(null);
    if (!canAutofill) {
      setErrorMsg(
        `No hay un formato PDF o plantilla con campos asignados todavía para ${patient.aseguradora || 'esta aseguradora'}.`,
      );
      return;
    }
    if (!hasData) {
      setErrorMsg('Capture primero la atención clínica o nota médica antes de generar el informe.');
      return;
    }
    setLoading(true);
    try {
      const ok = await PdfExportService.generateInsurerPdf(patient, profile);
      if (!ok) {
        setErrorMsg('No hay un formato con campos asignados disponible para esta aseguradora.');
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'No se pudo generar el informe de aseguradora.');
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
                <strong> Informe aseguradora</strong> = PDF o formato de siniestro de la compañía o convenio asignado, no es la HC.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                setLoading(true);
                setErrorMsg(null);
                try {
                  await downloadHistoriaClinicaDocx(patient, profile);
                } catch (e) {
                  console.error(e);
                  setErrorMsg('No se pudo generar el Word de historia clínica hospitalaria.');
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
              onClick={() => void handleGenerate()}
              disabled={loading || !canAutofill}
              className="his-btn-print disabled:opacity-50"
              title="Informe médico oficial de la aseguradora o convenio asignado. No es la historia clínica."
            >
              <FileText className="w-4 h-4" strokeWidth={1.75} />
              {loading ? 'Generando…' : 'Informe aseguradora (PDF)'}
            </button>
          </div>
        </div>

        {errorMsg ? (
          <div role="alert" className="mt-3 rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
            {errorMsg}
          </div>
        ) : null}

        {canAutofill ? (
          <p className={`text-xs mt-3 ${theme.muted}`}>
            Formato listo para autollenado: <strong className={theme.text}>{detectedLabel}</strong>
            {' · '}
            {filledCount} secciones con texto listas para el informe
          </p>
        ) : (
          <div className="flex items-start gap-2 mt-3 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
            <p className="text-xs">
              {!patient.aseguradora || capability.sheetOnlyNoConfig ? (
                <>
                  El paciente (<strong>{patient.aseguradora || 'Particular'}</strong>) utiliza la{' '}
                  <strong>Historia clínica hospitalaria</strong> o aún no tiene un formato con campos asignados en Aseguradoras.
                </>
              ) : (
                <>
                  La aseguradora <strong>{patient.aseguradora}</strong> aún no tiene un formato PDF o plantilla con campos asignados. Súbalo y asigne sus campos en <strong>Aseguradoras</strong>.
                </>
              )}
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