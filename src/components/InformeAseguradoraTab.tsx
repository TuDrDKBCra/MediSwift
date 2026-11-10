import { useEffect, useMemo, useState } from 'react';
import type { Patient, Theme } from '../types';
import type { UserProfile } from '../types/auth';
import { HisPanel } from './ui/HisPanel';
import { useInsurerFormats } from '../hooks/useInsurerFormats';
import { useInsuranceTemplates } from '../hooks/useInsuranceTemplates';
import { PdfViewer } from './PdfViewer';
import { findInsurerForPatient, formatsWithPdf } from '../utils/insurerMatch';
import { Shield, FileText, Download, AlertTriangle, CheckCircle2, XCircle, Zap } from '../constants/icons';
import { useToast, ToastContainer } from './ui/Toast';
import { fillLegacyBindings } from '../insurance/fillInsurerPdf';
import {
  fetchInsurerPdfBytes,
  generateInsurerAutofillPdf,
  hasInsurerAutofillCapability,
  loadPublishedFormatForInsurer,
  type PublishedInsurerFormatMatch,
} from '../insurance/resolveInsurerAutofill';
import type { PdfFieldBinding } from '../utils/informeHcMap';
import { extractInformeClinical, applyInformeToHc } from '../utils/informeHcMap';
import { mediSwiftToAcheSwiftFormData } from '../utils/acheSwiftAdapter';
import { printMappedInsuranceSheet } from '../utils/printInsuranceSheet';
import { openFilePreview, openUrlPreview } from '../utils/filePreview';
import { InsurerValidator } from '../utils/insurerValidator';
import { InsurerDocumentsVault } from './insurance/InsurerDocumentsVault';
import { FOCUS_RING } from './insurance/engine/focus';

interface Props {
  patient: Patient;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
  /** Abre la pestaña de nota / expediente clínico (HC del hospital). */
  onOpenClinical?: (tab: 'nota' | 'nom004') => void;
  onSavePatient?: (patch: Partial<Patient> & { id: string }) => void;
}

/**
 * Solo: llenado de informe médico de aseguradora (PDF siniestro o plantilla asignada).
 * No incluye finanzas ni historia clínica hospitalaria.
 */
export function InformeAseguradoraTab({
  patient,
  theme,
  readOnly,
  profile,
  onOpenClinical,
  onSavePatient,
}: Props) {
  const { insurers, loading } = useInsurerFormats(true);
  const { templates } = useInsuranceTemplates(true);
  const { toasts, toast, dismiss } = useToast();
  const patientInsurer = useMemo(
    () => findInsurerForPatient(patient.aseguradora, insurers),
    [patient.aseguradora, insurers],
  );
  const [selected, setSelected] = useState('');
  const [formatId, setFormatId] = useState('');
  const [generating, setGenerating] = useState(false);
  const [publishedState, setPublishedState] = useState<{
    key: string;
    match: PublishedInsurerFormatMatch | null;
  }>({ key: '', match: null });

  const insurer =
    insurers.find((a) => a.id === (selected || patientInsurer?.id || insurers[0]?.id)) ?? insurers[0];
  const pdfFormats = insurer ? formatsWithPdf(insurer.formatos) : [];

  // Paciente sin aseguradora reconocida (Particular, Desconocido, sin asignar) y sin elección manual:
  // el listado cae a la primera compañía, pero NO debe ofrecerse autollenar esa por defecto.
  const needsInsurerPick = !selected && !patientInsurer && insurers.length > 0;

  const insurerId = insurer?.id ?? '';
  const insurerNombre = insurer?.nombre ?? '';
  const publishedTargetKey = !needsInsurerPick && insurerId ? `${insurerId}::${insurerNombre}` : '';
  const publishedMatch =
    publishedTargetKey && publishedState.key === publishedTargetKey ? publishedState.match : null;

  useEffect(() => {
    if (!publishedTargetKey) return;
    let cancelled = false;
    loadPublishedFormatForInsurer(insurerId, insurerNombre)
      .then((found) => {
        if (!cancelled) setPublishedState({ key: publishedTargetKey, match: found });
      })
      .catch(() => {
        if (!cancelled) setPublishedState({ key: publishedTargetKey, match: null });
      });
    return () => {
      cancelled = true;
    };
  }, [publishedTargetKey, insurerId, insurerNombre]);

  const capability = useMemo(
    () =>
      hasInsurerAutofillCapability({
        insurer,
        insurerName: insurer?.nombre ?? patient.aseguradora,
        templates,
        hasPublishedEngineFormat: Boolean(publishedMatch),
      }),
    [insurer, patient.aseguradora, templates, publishedMatch],
  );

  const onlyHc = capability.sheetOnlyNoConfig;
  const isAutoFillable = capability.capable && !needsInsurerPick;
  const activeFormat = pdfFormats.find((f) => f.id === formatId);

  const validation = useMemo(
    () => InsurerValidator.validatePatientForExport(patient, insurer?.nombre),
    [patient, insurer?.nombre]
  );

  const hasClinical =
    !!patient.historiaClinicaNom004 &&
    Object.values(patient.historiaClinicaNom004).some((v) => String(v ?? '').trim());

  const generatePdfAuto = async () => {
    if (!insurer || !isAutoFillable || readOnly) return;
    setGenerating(true);
    try {
      if (capability.sourceKind === 'dynamic_sheet') {
        const sheetTpl = capability.fillableTemplates.find((t) => t.kind === 'sheet');
        if (sheetTpl) {
          printMappedInsuranceSheet(sheetTpl, patient, profile, patient.historiaClinicaNom004);
          return;
        }
      }

      const res = await generateInsurerAutofillPdf({
        patient,
        profile,
        insurer,
        insurerName: insurer.nombre,
        activeFormat,
        templates,
      });

      const blob = new Blob([res.bytes as BlobPart], { type: 'application/pdf' });
      openFilePreview({
        blob,
        filename: res.filename,
        title: `Informe aseguradora ${res.insurerLabel} — ${patient.nombre}`,
      });
    } catch (e) {
      console.error(e);
      toast(
        e instanceof Error
          ? e.message
          : 'No se pudo generar el informe PDF con los campos asignados.',
        'error',
      );
    } finally {
      setGenerating(false);
    }
  };

  const [syncSuccess, setSyncSuccess] = useState<string | null>(null);

  const handleSyncAcheSwiftToInsurer = () => {
    try {
      const formData = mediSwiftToAcheSwiftFormData(patient, patient.historiaClinicaNom004);
      const clinicalExtracted = extractInformeClinical(formData);
      
      const patch: Partial<Patient> & { id: string } = {
        id: patient.id,
      };

      let changesCount = 0;
      if (clinicalExtracted && Object.keys(clinicalExtracted).length > 0) {
        patch.historiaClinicaNom004 = applyInformeToHc(
          patient.historiaClinicaNom004,
          clinicalExtracted,
        );
        changesCount += Object.keys(clinicalExtracted).length;
      }

      // Sincronizar siniestro y poliza si estaban presentes en AcheSwift
      if (formData.siniestro && formData.siniestro !== patient.siniestro) {
        patch.siniestro = String(formData.siniestro);
        changesCount++;
      }
      if (formData.poliza && formData.poliza !== patient.poliza) {
        patch.poliza = String(formData.poliza);
        changesCount++;
      }
      if (formData.diagnostico && !patient.diagnostico) {
        patch.diagnostico = String(formData.diagnostico);
        changesCount++;
      }

      if (onSavePatient && changesCount > 0) {
        onSavePatient(patch);
      }

      setSyncSuccess(`¡Sincronización completada! Se precargaron ${changesCount || 'los'} parámetros clínicos para ${insurer?.nombre || 'la aseguradora'}.`);
      setTimeout(() => setSyncSuccess(null), 4000);
    } catch (e) {
      console.error('Error al sincronizar datos clínicos:', e);
      toast('Hubo un error al sincronizar con la Historia Clínica.', 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto w-full space-y-4">
      <div
        className={`rounded-xl border-2 border-sky-500/40 bg-sky-500/5 px-4 py-3 ${theme.border}`}
        role="note"
      >
        <p className={`text-sm font-bold ${theme.text}`}>Informe médico de aseguradora (PDF)</p>
        <p className={`text-xs mt-1 ${theme.muted}`}>
          Esta área es solo para el <strong>informe de siniestro / aseguradora</strong> (p. ej. Quálitas,
          CHUBB o cualquier aseguradora o convenio con formato asignado). No es la historia clínica del
          hospital ni la cobranza.
        </p>
        <div className="flex flex-wrap gap-2 mt-2">
          <button
            type="button"
            className={`his-btn-secondary text-xs ${FOCUS_RING}`}
            onClick={() => onOpenClinical?.('nota')}
          >
            Ir a nota médica (clínica)
          </button>
          <button
            type="button"
            className={`his-btn-secondary text-xs ${FOCUS_RING}`}
            onClick={() => onOpenClinical?.('nom004')}
          >
            Ir a expediente / HC hospitalaria
          </button>
        </div>
      </div>

      <HisPanel
        title={`Informe — ${patient.aseguradora || 'Sin aseguradora'}`}
        subtitle={`Paciente: ${patient.nombre} · Use la nota médica ya capturada para autollenar el PDF`}
      >
        {/* Banner de Sincronización Exitosa */}
        {syncSuccess && (
          <div className="p-3 mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-400 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{syncSuccess}</span>
          </div>
        )}

        {/* Botón de Sincronización Técnica AcheSwift */}
        <div className="p-3 mb-4 rounded-2xl bg-gradient-to-r from-blue-900/15 via-teal-900/10 to-sky-900/15 border border-sky-500/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-500/20 text-sky-600 dark:text-sky-300">
              <Zap className="w-5 h-5 text-amber-500 fill-amber-500" />
            </div>
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                Sincronización Inteligente AcheSwift ↔ Aseguradora
              </h4>
              <p className={`text-[11px] ${theme.muted}`}>
                Extrae somatometría, signos vitales, CIE-10, CIE-9, póliza y antecedentes para autocompletar el informe.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={readOnly}
            onClick={handleSyncAcheSwiftToInsurer}
            className={`min-h-[44px] w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-blue-700 via-sky-600 to-teal-600 hover:from-blue-600 hover:to-teal-500 text-white shadow-md transition active:scale-95 flex items-center justify-center gap-2 text-left disabled:opacity-50 ${FOCUS_RING}`}
          >
            <Zap className="w-4 h-4 text-amber-300 fill-amber-300 shrink-0" />
            <span>Sincronizar y Precargar datos desde Historia Clínica (Técnica AcheSwift)</span>
          </button>
        </div>

        {/* Pre-Flight Checklist de Aseguradora (Opción 3B) */}
        <div className={`p-4 mb-5 rounded-2xl border ${validation.isValidForExport ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-amber-500/10 border-amber-500/30'} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-mdc-blue" />
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                  Validador Pre-Flight de Requisitos para Siniestro
                </h4>
                <p className={`text-[11px] ${theme.muted}`}>
                  Auditoría de {validation.totalChecks} parámetros requeridos por {insurer?.nombre || 'la aseguradora'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-xs font-black px-3 py-1 rounded-full border ${validation.isValidForExport ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'}`}>
                {validation.score}% Completo
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1 border-t border-slate-200 dark:border-slate-800 text-xs">
            {validation.checks.map((c) => (
              <div key={c.id} className="flex items-start gap-2 p-2 rounded-lg bg-white/70 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60">
                {c.isValid ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <p className="font-bold truncate text-[11px]">{c.label}</p>
                  <p className={`text-[10px] truncate ${c.isValid ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                    {c.message}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Repositorio Documental Digital (Opción 3C) */}
        <div className="mb-5">
          <InsurerDocumentsVault key={patient.id} patient={patient} theme={theme} />
        </div>

        {onlyHc && (
          <div className="flex gap-2 p-3 mb-4 rounded-lg border border-amber-400 bg-amber-50 dark:bg-amber-900/20">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" strokeWidth={1.75} />
            <p className={`text-sm ${theme.text}`}>
              <strong>Consultas privadas / convenio sin informe de siniestro:</strong> no aplica PDF de
              aseguradora. Genere la <strong>historia clínica hospitalaria (Word)</strong> desde Nota
              médica o Expediente / HC.
            </p>
          </div>
        )}

        {!hasClinical && !onlyHc && (
          <div className="flex gap-2 p-3 mb-4 rounded-lg border border-amber-400 bg-amber-50 dark:bg-amber-900/20">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" strokeWidth={1.75} />
            <div className={`text-sm ${theme.text}`}>
              <p>
                Aún no hay nota médica capturada. El informe saldrá incompleto. Capture primero la
                atención clínica.
              </p>
              <button
                type="button"
                className={`his-btn-primary text-xs mt-2 ${FOCUS_RING}`}
                onClick={() => onOpenClinical?.('nota')}
              >
                Completar nota médica
              </button>
            </div>
          </div>
        )}

        <p className={`text-xs font-semibold uppercase tracking-wide mb-2 ${theme.muted}`}>
          Compañía del informe
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-5">
          {insurers.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                setSelected(a.id);
                setFormatId('');
              }}
              className={`p-3 rounded-lg border text-left text-sm transition min-h-[64px] ${FOCUS_RING} ${
                (selected || patientInsurer?.id || (needsInsurerPick ? '' : insurers[0]?.id)) === a.id
                  ? 'border-sky-500 bg-sky-50 dark:bg-slate-700 ring-1 ring-sky-400/50'
                  : `${theme.panel} hover:border-mdc-teal`
              }`}
            >
              <Shield className="w-4 h-4 text-sky-600 mb-1" strokeWidth={1.75} />
              <div className="font-bold">{a.nombre}</div>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="p-4 text-center text-sm text-slate-500">Cargando formatos…</div>
        ) : (
          <>
            {needsInsurerPick && !onlyHc && (
              <div
                className="p-4 rounded-lg border border-slate-300 dark:border-slate-600 mb-4"
                data-testid="informe-elegir-compania"
              >
                <p className={`text-xs ${theme.muted}`}>
                  Este paciente no tiene una aseguradora reconocida ({patient.aseguradora || 'sin aseguradora'}).
                  Elija arriba la <strong>compañía del informe</strong> para ver el botón de autollenado.
                </p>
              </div>
            )}

            {isAutoFillable && !onlyHc && (
              <div className="p-4 rounded-lg border border-sky-500/40 bg-sky-500/10 mb-4">
                <p className={`text-xs mb-3 ${theme.muted}`}>
                  {capability.sourceKind === 'dynamic_sheet' ? (
                    <>
                      Se llenará el formato mapeado de <strong>{insurer?.nombre}</strong> con los datos clínicos
                      ya guardados de <strong>{patient.nombre}</strong>.
                    </>
                  ) : (
                    <>
                      Se llenará el <strong>informe oficial de {insurer?.nombre}</strong> con los datos clínicos
                      ya guardados de <strong>{patient.nombre}</strong> (no genera Word de HC).
                    </>
                  )}
                </p>
                <button
                  type="button"
                  onClick={generatePdfAuto}
                  disabled={generating || readOnly}
                  className={`his-btn-primary min-h-[44px] w-full text-center justify-center disabled:opacity-50 ${FOCUS_RING}`}
                >
                  <FileText className="w-4 h-4 mr-2" strokeWidth={1.75} />
                  {generating
                    ? 'Generando informe…'
                    : capability.sourceKind === 'dynamic_sheet'
                      ? `Autollenar formato (${insurer?.nombre})`
                      : `Autollenar informe PDF (${insurer?.nombre})`}
                </button>
              </div>
            )}

            {!isAutoFillable && !needsInsurerPick && !onlyHc && (
              <div className="p-4 rounded-lg border border-amber-400/60 bg-amber-50 dark:bg-amber-900/20 mb-4">
                <p className={`text-xs ${theme.text}`}>
                  <strong>{insurer?.nombre || patient.aseguradora}</strong> todavía no tiene un PDF rellenable ni
                  una plantilla con campos asignados. En <strong>Aseguradoras</strong> puede subir el formato PDF y
                  asignar qué campos se llenan desde la historia clínica.
                </p>
              </div>
            )}

            {(insurer?.formatos.some((f) => (f.pdfUrl || f.pdfStoragePath) && (f.fieldMap || []).some((b) => Boolean(b.hcKey))) ||
              capability.fillableTemplates.length > 0) && (
              <div className="p-4 rounded-lg border mb-4 space-y-2">
                <p className={`text-xs ${theme.muted}`}>
                  Plantillas con campos asignados. Se rellenan con la historia clínica de{' '}
                  <strong>{patient.nombre}</strong>.
                </p>
                {insurer?.formatos
                  .filter((f) => (f.pdfUrl || f.pdfStoragePath) && (f.fieldMap || []).some((b) => Boolean(b.hcKey)))
                  .map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      disabled={generating || readOnly}
                      className={`his-btn-secondary min-h-[44px] text-xs w-full justify-center ${FOCUS_RING}`}
                      onClick={async () => {
                        setGenerating(true);
                        try {
                          const buf = await fetchInsurerPdfBytes({
                            storagePath: f.pdfStoragePath,
                            url: f.pdfUrl,
                          });
                          const assigned = (f.fieldMap || []).filter((b) => Boolean(b.hcKey));
                          const filled = await fillLegacyBindings(
                            buf,
                            assigned as PdfFieldBinding[],
                            patient,
                            profile,
                          );
                          openFilePreview({
                            blob: new Blob([filled as BlobPart], { type: 'application/pdf' }),
                            filename: `${patient.nombre} - ${f.nombre}.pdf`,
                            title: `${f.nombre} — ${patient.nombre}`,
                          });
                        } catch (e) {
                          toast(e instanceof Error ? e.message : 'No se pudo rellenar la plantilla.', 'error');
                        } finally {
                          setGenerating(false);
                        }
                      }}
                    >
                      Autollenar «{f.nombre}» según mapa HC
                    </button>
                  ))}
                {capability.fillableTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={generating || readOnly}
                    className={`his-btn-secondary min-h-[44px] text-xs w-full justify-center ${FOCUS_RING}`}
                    onClick={async () => {
                      if (tpl.kind === 'sheet') {
                        printMappedInsuranceSheet(tpl, patient, profile, patient.historiaClinicaNom004);
                        return;
                      }
                      setGenerating(true);
                      try {
                        const res = await generateInsurerAutofillPdf({
                          patient,
                          profile,
                          insurer,
                          insurerName: insurer?.nombre || tpl.name,
                          templates,
                          requestedTemplate: tpl,
                        });
                        openFilePreview({
                          blob: new Blob([res.bytes as BlobPart], { type: 'application/pdf' }),
                          filename: `${patient.nombre} - ${tpl.name}.pdf`,
                          title: `${tpl.name} — ${patient.nombre}`,
                        });
                      } catch (e) {
                        toast(e instanceof Error ? e.message : 'No se pudo rellenar la plantilla.', 'error');
                      } finally {
                        setGenerating(false);
                      }
                    }}
                  >
                    Autollenar plantilla «{tpl.name}»
                  </button>
                ))}
              </div>
            )}

            <h3 className={`font-bold mb-2 ${theme.text}`}>
              Plantillas en blanco — {insurer?.nombre ?? patient.aseguradora}
            </h3>
            <ul className="space-y-3 mb-5">
              {insurer?.formatos.map((f) => (
                <li key={f.id} className={`p-3 rounded border ${theme.border}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-sky-600 shrink-0" strokeWidth={1.75} />
                      <span className="font-semibold text-sm">{f.nombre}</span>
                    </div>
                    {(f.pdfUrl || f.pdfStoragePath) && (
                      <button
                        type="button"
                        onClick={() => setFormatId(f.id)}
                        aria-pressed={activeFormat?.id === f.id}
                        aria-label={`Ver PDF de ${f.nombre}`}
                        className={`inline-flex items-center justify-center min-h-[44px] min-w-[44px] text-xs font-bold px-3 py-2 rounded-lg shrink-0 ${FOCUS_RING} ${
                          activeFormat?.id === f.id
                            ? 'bg-sky-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-700 text-sky-700 dark:text-sky-300'
                        }`}
                      >
                        Ver PDF
                      </button>
                    )}
                  </div>
                  {(f.pdfUrl || f.pdfStoragePath) ? (
                    <button
                      type="button"
                      onClick={async () => {
                        const rawName = f.pdfFileName || f.pdfUrl?.split('/').pop()?.split('?')[0] || `${f.nombre}.pdf`;
                        try {
                          if (f.pdfStoragePath) {
                            const bytes = await fetchInsurerPdfBytes({
                              storagePath: f.pdfStoragePath,
                              url: f.pdfUrl,
                            });
                            openFilePreview({
                              blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
                              filename: rawName,
                              title: f.nombre,
                            });
                          } else if (f.pdfUrl) {
                            await openUrlPreview(f.pdfUrl, rawName, f.nombre);
                          }
                        } catch (e) {
                          console.error(e);
                          toast('No se pudo abrir la vista previa de la plantilla.', 'error');
                        }
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] text-xs font-semibold px-3 py-2 rounded-lg border ${theme.border} ${FOCUS_RING}`}
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      Vista previa en blanco
                    </button>
                  ) : (
                    <span className="text-[10px] text-amber-600 font-bold">
                      Plantilla no subida (admin en módulo Seguros)
                    </span>
                  )}
                </li>
              ))}
              {!insurer?.formatos?.length && (
                <li className={`text-sm ${theme.muted}`}>No hay formatos cargados para esta compañía.</li>
              )}
            </ul>

            {activeFormat?.pdfUrl && (
              <div className="mb-5 border rounded overflow-hidden">
                <div className="bg-slate-100 dark:bg-slate-800 p-2 text-xs font-bold flex justify-between items-center border-b">
                  <span>Vista previa: {activeFormat.nombre}</span>
                  <button type="button" onClick={() => setFormatId('')} className={`min-h-[44px] min-w-[44px] px-3 text-slate-600 dark:text-slate-300 rounded-lg ${FOCUS_RING}`}>
                    Cerrar
                  </button>
                </div>
                <PdfViewer url={activeFormat.pdfUrl} theme={theme} />
              </div>
            )}
          </>
        )}
      </HisPanel>
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}

/** Alias: el antiguo nombre mezclaba HC + finanzas + informe. */
export { InformeAseguradoraTab as AseguradorasTab };
