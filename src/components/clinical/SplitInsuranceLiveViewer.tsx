import { useState, useEffect, useMemo, useRef } from 'react';
import type { Patient } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { NotaMedicaNom004 } from '../../types/nom004';
import type { FormatTemplate, InsurerConfig } from '../../types/settings';
import type { InsuranceTemplate } from '../../types/insuranceTemplate';
import {
  Shield,
  Printer,
  X,
  FileText,
  Eye,
  CheckCircle2,
  AlertTriangle,
} from '../../constants/icons';
import {
  clinicalNameParts,
  patientSexo,
  physicianFields,
  formatSignosVitales,
  buildResumenMedico,
  ingresoDateParts,
  todayDateParts,
} from '../../utils/pdfFormHelpers';
import { BRAND_NAME, BRAND_LOCATION } from '../../constants/brandMeta';
import { openFilePreview } from '../../utils/filePreview';
import { useInsuranceTemplates } from '../../hooks/useInsuranceTemplates';
import { useInsurerFormats } from '../../hooks/useInsurerFormats';
import { findInsurerForPatient } from '../../utils/insurerMatch';
import {
  detectBuiltinInsurerKey,
  generateInsurerAutofillPdf,
  normalizeInsurerKey,
  slugInsurerKey,
} from '../../insurance/resolveInsurerAutofill';
import { InsuranceSheetDocument } from '../insurance/InsuranceSheetDocument';
import { printMappedInsuranceSheet } from '../../utils/printInsuranceSheet';
import { PenTool, Check, Minus, Plus } from 'lucide-react';
import { DigitalSignatureModal } from '../insurance/DigitalSignatureModal';

interface Props {
  patient: Patient;
  nota: NotaMedicaNom004;
  profile?: UserProfile | null;
  onClose?: () => void;
  selectedAseguradora?: string;
  onSelectAseguradora?: (aseg: string) => void;
}

function safeString(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (Array.isArray(val)) {
    return val.map(safeString).filter(Boolean).join(', ');
  }
  if (typeof val === 'object') {
    try {
      const rec = val as Record<string, unknown>;
      if (typeof rec.texto === 'string') return rec.texto.trim();
      if (typeof rec.text === 'string') return rec.text.trim();
      if (typeof rec.descripcion === 'string') return rec.descripcion.trim();
      if (typeof rec.value === 'string') return rec.value.trim();
      if (typeof rec.nombre === 'string') return rec.nombre.trim();
      if (typeof rec.label === 'string') return rec.label.trim();
      if (typeof rec.code === 'string') {
        const desc = typeof rec.description === 'string' ? ` - ${rec.description}` : '';
        return `${rec.code}${desc}`;
      }
      return Object.values(rec).map(safeString).filter(Boolean).join(' ');
    } catch {
      return '';
    }
  }
  return String(val);
}

export function SplitInsuranceLiveViewer({
  patient,
  nota,
  profile,
  onClose,
  selectedAseguradora = '',
  onSelectAseguradora,
}: Props) {
  const [asegOverride, setAsegOverride] = useState<{ patientId: string; value: string } | null>(null);
  const activeAseg =
    asegOverride && asegOverride.patientId === patient.id
      ? asegOverride.value
      : (selectedAseguradora || patient.aseguradora || '');
  const { templates } = useInsuranceTemplates(true);
  const { insurers } = useInsurerFormats(true);
  const [manualPick, setManualPick] = useState<{ patientId: string; value: string } | null>(null);
  const [viewMode, setViewMode] = useState<'form' | 'pdf'>('pdf');
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [pdfFilename, setPdfFilename] = useState<string>('');
  const [isPdfGenerating, setIsPdfGenerating] = useState(false);
  const [pdfGenerationError, setPdfGenerationError] = useState<string | null>(null);
  const [pdfPageCount, setPdfPageCount] = useState<number>(0);
  const [pdfZoom, setPdfZoom] = useState<number>(1.15);
  const [filledPdfBytes, setFilledPdfBytes] = useState<Uint8Array | null>(null);
  const [isRenderingCanvas, setIsRenderingCanvas] = useState<boolean>(false);
  const [canvasRenderError, setCanvasRenderError] = useState<string | null>(null);
  const pdfCanvasContainerRef = useRef<HTMLDivElement | null>(null);
  const [showSignatureModal, setShowSignatureModal] = useState(false);
  const [capturedSignature, setCapturedSignature] = useState<string | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleAsegChange = (aseg: string) => {
    setAsegOverride({ patientId: patient.id, value: aseg });
    onSelectAseguradora?.(aseg);
  };

  type SelectableItem = {
    value: string;
    label: string;
    insurer?: InsurerConfig;
    format?: FormatTemplate;
    template?: InsuranceTemplate;
    insurerName: string;
    builtinKey?: 'qualitas' | 'chubb' | 'pemex' | null;
  };

  const selectableItems = useMemo<SelectableItem[]>(() => {
    const items: SelectableItem[] = [];
    const coveredInsurerNorm = new Set<string>();

    // 1. Formatos PDF subidos en Aseguradoras (hc_aseguradoras_cat)
    for (const ins of insurers) {
      const pdfFmts = (ins.formatos || []).filter((f) => Boolean(f.pdfUrl || f.pdfStoragePath));
      for (const fmt of pdfFmts) {
        coveredInsurerNorm.add(normalizeInsurerKey(ins.nombre));
        items.push({
          value: `fmt::${ins.id}::${fmt.id}`,
          label: `${ins.nombre} — ${fmt.nombre}`,
          insurer: ins,
          format: fmt,
          insurerName: ins.nombre,
          builtinKey: detectBuiltinInsurerKey(ins.id || ins.nombre),
        });
      }
    }

    // 2. Plantillas dinámicas (insurance_templates)
    for (const tpl of templates) {
      const matchedIns =
        findInsurerForPatient(tpl.insurerKey, insurers) ||
        findInsurerForPatient(tpl.name, insurers);
      coveredInsurerNorm.add(normalizeInsurerKey(matchedIns?.nombre || tpl.insurerKey));
      items.push({
        value: `tpl::${tpl.id}`,
        label: tpl.name,
        insurer: matchedIns,
        template: tpl,
        insurerName: matchedIns?.nombre || tpl.name,
        builtinKey: detectBuiltinInsurerKey(tpl.insurerKey || tpl.name),
      });
    }

    // 3. Aseguradoras restantes del catálogo (incluyendo recién creadas o con plantillas sin subir aún)
    for (const ins of insurers) {
      const norm = normalizeInsurerKey(ins.nombre);
      if (coveredInsurerNorm.has(norm)) continue;
      items.push({
        value: `ins::${ins.id}`,
        label: ins.nombre,
        insurer: ins,
        insurerName: ins.nombre,
        builtinKey: detectBuiltinInsurerKey(ins.id || ins.nombre),
      });
    }

    // 4. Oficiales integradas si no están ya listadas
    const builtins: Array<{ key: 'qualitas' | 'chubb' | 'pemex'; label: string }> = [
      { key: 'qualitas', label: 'Quálitas (Oficial)' },
      { key: 'chubb', label: 'CHUBB (Oficial)' },
      { key: 'pemex', label: 'PEMEX / AMHI (Oficial)' },
    ];
    for (const b of builtins) {
      if (!items.some((it) => it.builtinKey === b.key)) {
        items.push({
          value: `builtin::${b.key}`,
          label: b.label,
          insurerName: b.label,
          builtinKey: b.key,
        });
      }
    }

    return items;
  }, [insurers, templates]);

  const activeSelectionValue =
    manualPick && manualPick.patientId === patient.id ? manualPick.value : '';

  const activeItem = useMemo<SelectableItem | null>(() => {
    if (!selectableItems.length) return null;
    if (activeSelectionValue) {
      const explicit = selectableItems.find((it) => it.value === activeSelectionValue);
      if (explicit) return explicit;
    }
    const targetRaw = selectedAseguradora || patient.aseguradora || activeAseg || '';
    const targetNorm = normalizeInsurerKey(targetRaw);
    const targetSlug = slugInsurerKey(targetRaw);
    const targetBuiltin = detectBuiltinInsurerKey(targetRaw);

    let chosen: SelectableItem | undefined;
    if (targetNorm) {
      // Priorizar formato PDF subido para esa aseguradora
      chosen =
        selectableItems.find(
          (it) =>
            it.format &&
            (normalizeInsurerKey(it.insurer?.nombre) === targetNorm ||
              slugInsurerKey(it.insurer?.id) === targetSlug ||
              (targetBuiltin && it.builtinKey === targetBuiltin)),
        ) ??
        selectableItems.find(
          (it) =>
            it.template &&
            (slugInsurerKey(it.template.insurerKey) === targetSlug ||
              normalizeInsurerKey(it.insurer?.nombre) === targetNorm ||
              (targetBuiltin && it.builtinKey === targetBuiltin)),
        ) ??
        selectableItems.find(
          (it) =>
            normalizeInsurerKey(it.insurerName) === targetNorm ||
            (targetBuiltin && it.builtinKey === targetBuiltin) ||
            (targetNorm.length >= 3 && normalizeInsurerKey(it.insurerName).includes(targetNorm)),
        );
    }
    return (
      chosen ??
      selectableItems.find((it) => it.format && (it.format.fieldMap || []).some((b) => Boolean(b.hcKey))) ??
      selectableItems.find((it) => Boolean(it.format || it.template || it.builtinKey)) ??
      selectableItems[0] ??
      null
    );
  }, [selectableItems, activeSelectionValue, selectedAseguradora, patient.aseguradora, activeAseg]);

  const activeTemplate = activeItem?.template ?? null;
  const activeInsurer = activeItem?.insurer;
  const activeFormat = activeItem?.format;
  const activeInsurerLabel = activeItem?.insurerName || activeAseg || 'Aseguradora';
  const useDynamicSheet = activeTemplate?.kind === 'sheet';

  const handleTemplateChange = (val: string) => {
    setManualPick({ patientId: patient.id, value: val });
    const picked = selectableItems.find((it) => it.value === val);
    if (picked) {
      handleAsegChange(picked.template?.insurerKey || picked.insurer?.id || picked.insurerName);
    }
  };

  const resolvedBuiltin =
    activeItem?.builtinKey ?? detectBuiltinInsurerKey(activeInsurerLabel || activeAseg);
  const isQualitas = resolvedBuiltin === 'qualitas';
  const isChubb = resolvedBuiltin === 'chubb';
  const isPemex = resolvedBuiltin === 'pemex';

  // Sincronización precisa de datos de identidad y siniestro
  const fromPatient = clinicalNameParts(patient);
  const parsedName = (fromPatient.nombres || fromPatient.apellidoPaterno)
    ? fromPatient
    : clinicalNameParts({
        nombres: safeString(nota?.demograficos?.nombres),
        apellidoPaterno: safeString(nota?.demograficos?.apellidoPaterno),
        apellidoMaterno: safeString(nota?.demograficos?.apellidoMaterno),
        nombre: [
          safeString(nota?.demograficos?.nombres),
          safeString(nota?.demograficos?.apellidoPaterno),
          safeString(nota?.demograficos?.apellidoMaterno),
        ].filter(Boolean).join(' ') || 'PACIENTE NO REGISTRADO',
      });

  const nReporte = safeString(nota?.siniestro?.nReporte || patient?.aseguradoraReporte || patient?.reporte);
  const nSiniestro = safeString(nota?.siniestro?.nSiniestro || patient?.aseguradoraSiniestro || patient?.siniestro);
  const nPoliza = safeString(nota?.siniestro?.nPoliza || patient?.aseguradoraPoliza || patient?.poliza);
  const nInciso = safeString(nota?.siniestro?.nInciso);
  const fechaOcurrido = safeString(nota?.siniestro?.fechaOcurrido);
  const cinematica = safeString(nota?.siniestro?.cinematica) || 'Colisión';
  const planTipo = safeString(nota?.siniestro?.planTipo) || 'Médico';

  // Fechas desglosadas
  const today = todayDateParts();
  const atencion = ingresoDateParts(patient);
  const sexo = patientSexo(patient);
  const medico = physicianFields(profile);

  // Datos Clínicos
  const signos = formatSignosVitales(patient);
  const antecedentes = [
    safeString(nota?.antecedentesPersonalesPatologicos),
    safeString(nota?.antecedentesPersonalesNoPatologicos),
    safeString(nota?.antecedentesHeredofamiliares),
  ].filter(Boolean).join(' | ') || 'Interrogados y negados.';

  const motivoStr = safeString(nota?.motivoConsulta);
  const padecimientoStr = safeString(nota?.padecimientoActual);
  const exploracionStr = safeString(nota?.exploracionFisica);
  const auxiliaresStr = safeString(nota?.estudiosAuxiliares);

  const resumenQualitas = [
    signos ? `Signos vitales: ${signos}` : '',
    motivoStr ? `Motivo de atención: ${motivoStr}` : '',
    padecimientoStr ? `Padecimiento actual: ${padecimientoStr}` : '',
    exploracionStr ? `Exploración física: ${exploracionStr}` : '',
    auxiliaresStr ? `Estudios auxiliares: ${auxiliaresStr}` : '',
    buildResumenMedico(patient, nota),
  ].filter(Boolean).join('\n\n') || safeString(patient?.notaMedica) || 'Sin datos capturados.';

  const diagnosticoTexto =
    safeString(nota?.diagnostico) ||
    safeString(patient?.diagnostico) ||
    'Diagnóstico en estudio';

  const rawCie = safeString(nota?.codigoCie10);
  const cie10Codigo = rawCie ? `CIE-10: ${rawCie}` : '';
  const diagCompleto = [diagnosticoTexto, cie10Codigo].filter(Boolean).join('\n');

  const planTexto =
    safeString(nota?.tratamientoPlan) ||
    (patient?.receta
      ? Array.isArray(patient.receta)
        ? patient.receta.map((r) => `• ${safeString(r?.medicamento)} — ${safeString(r?.indicacion)}`).join('\n')
        : safeString(patient.receta)
      : '') ||
    'Reposo relativo, vigilancia y seguimiento médico.';


  // Generación reactiva del PDF oficial para modo vista previa en vivo (universal por aseguradora)
  useEffect(() => {
    if (viewMode !== 'pdf' || useDynamicSheet || !activeItem) return;

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    let cancelled = false;
    debounceTimerRef.current = setTimeout(async () => {
      try {
        setIsPdfGenerating(true);
        setPdfGenerationError(null);
        const pWithHc: Patient = {
          ...patient,
          historiaClinicaNom004: nota,
        };

        const res = await generateInsurerAutofillPdf({
          patient: pWithHc,
          nota,
          profile,
          insurer: activeInsurer,
          insurerName: activeInsurerLabel,
          activeFormat,
          templates,
          requestedTemplate: activeTemplate,
          signatureDataUrl: capturedSignature,
          builtinKeyHint: resolvedBuiltin,
        });

        if (cancelled) return;
        setFilledPdfBytes(res.bytes);
        setPdfFilename(res.filename);
        const blob = new Blob([res.bytes as BlobPart], { type: 'application/pdf' });
        setPdfBlob(blob);
      } catch (e) {
        if (cancelled) return;
        console.warn('No se pudo autogenerar la vista previa PDF en vivo:', e);
        setPdfBlob(null);
        setFilledPdfBytes(null);
        setPdfGenerationError(
          e instanceof Error
            ? e.message
            : `No hay un formato PDF con campos mapeados para ${activeInsurerLabel}.`,
        );
      } finally {
        if (!cancelled) setIsPdfGenerating(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [
    viewMode,
    useDynamicSheet,
    activeItem,
    activeInsurer,
    activeInsurerLabel,
    activeFormat,
    activeTemplate,
    templates,
    resolvedBuiltin,
    patient,
    nota,
    profile,
    capturedSignature,
  ]);

  // Renderizado reactivo a canvas vía PDF.js sobre el contenedor siempre montado
  useEffect(() => {
    if (!filledPdfBytes || viewMode !== 'pdf' || !pdfCanvasContainerRef.current) return;
    let active = true;

    const doRender = async () => {
      try {
        setIsRenderingCanvas(true);
        setCanvasRenderError(null);
        const { renderPdfToContainer } = await import('../../utils/pdfViewerHelper');
        if (!active || !pdfCanvasContainerRef.current) return;
        await renderPdfToContainer(filledPdfBytes, pdfCanvasContainerRef.current, {
          scale: pdfZoom,
          onPageCount: (cnt) => {
            if (active) setPdfPageCount(cnt);
          },
        });
      } catch (err) {
        console.warn('[SplitInsuranceLiveViewer] Falló renderizado a canvas:', err);
        if (active) setCanvasRenderError('No se pudo dibujar el lienzo en este dispositivo.');
      } finally {
        if (active) setIsRenderingCanvas(false);
      }
    };

    void doRender();

    return () => {
      active = false;
    };
  }, [filledPdfBytes, pdfZoom, viewMode]);

  const handleExportPdf = async () => {
    if (activeTemplate?.kind === 'sheet') {
      printMappedInsuranceSheet(activeTemplate, patient, profile, nota);
      return;
    }
    const pWithHc: Patient = { ...patient, historiaClinicaNom004: nota };
    try {
      const res = await generateInsurerAutofillPdf({
        patient: pWithHc,
        nota,
        profile,
        insurer: activeInsurer,
        insurerName: activeInsurerLabel,
        activeFormat,
        templates,
        requestedTemplate: activeTemplate,
        signatureDataUrl: capturedSignature,
        builtinKeyHint: resolvedBuiltin,
      });
      openFilePreview({
        blob: new Blob([res.bytes as BlobPart], { type: 'application/pdf' }),
        filename: res.filename,
        title: `Informe Oficial ${res.insurerLabel} — ${patient.nombre || 'Paciente'}`,
      });
      return;
    } catch (err) {
      if (
        !activeFormat &&
        !(activeTemplate?.kind === 'pdf' && (activeTemplate.pdfUrl || activeTemplate.pdfStoragePath))
      ) {
        const { generateInformeHospitalarioPdf } = await import('../../utils/informeAcheSwiftParity');
        await generateInformeHospitalarioPdf(pWithHc, nota, profile);
        return;
      }
      setPdfGenerationError(
        err instanceof Error ? err.message : 'No se pudo exportar el PDF de esta aseguradora.',
      );
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-100 dark:bg-slate-900 border-l border-slate-300 dark:border-slate-800 shadow-2xl overflow-hidden font-sans">
      {/* Barra superior de control de la Aseguradora en Vivo */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#0B2F64] text-white border-b border-blue-900 shadow-sm">
        <div className="flex items-center gap-2 min-w-0">
          <Shield className="w-4 h-4 text-cyan-400 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-black uppercase tracking-wider truncate flex items-center gap-1.5">
              <span>Formato Oficial de Aseguradora</span>
              <span className="text-[10px] bg-cyan-400/20 text-cyan-300 font-bold px-1.5 py-0.2 rounded border border-cyan-400/30 animate-pulse">
                Auto-Fill Live
              </span>
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <select
            value={activeItem?.value || ''}
            onChange={(e) => handleTemplateChange(e.target.value)}
            className="bg-blue-950/90 text-cyan-200 border border-cyan-700/60 rounded px-2 py-1 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer max-w-[14rem]"
            aria-label="Seleccionar formato de aseguradora"
          >
            {selectableItems.map((it) => (
              <option key={it.value} value={it.value}>
                {it.label}
              </option>
            ))}
          </select>

          {/* Toggle entre Formato Réplica y Visor de PDF Original Rellenado */}
          {!useDynamicSheet && (
            <div className="inline-flex rounded-md shadow-xs bg-blue-950/80 p-0.5 border border-cyan-700/50">
              <button
                type="button"
                onClick={() => setViewMode('form')}
                className={`px-2 py-0.5 text-[11px] font-bold rounded flex items-center gap-1 transition ${
                  viewMode === 'form'
                    ? 'bg-cyan-500 text-slate-950 shadow-xs'
                    : 'text-cyan-200 hover:text-white'
                }`}
                title="Ver réplica interactiva del formulario"
              >
                <FileText className="w-3 h-3" />
                <span>Réplica</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('pdf')}
                className={`px-2 py-0.5 text-[11px] font-bold rounded flex items-center gap-1 transition ${
                  viewMode === 'pdf'
                    ? 'bg-cyan-500 text-slate-950 shadow-xs'
                    : 'text-cyan-200 hover:text-white'
                }`}
                title="Ver informe oficial original rellenado en tiempo real"
              >
                <Eye className="w-3 h-3" />
                <span>PDF Original</span>
              </button>
            </div>
          )}

          {/* Botón de firma digital táctil */}
          <button
            type="button"
            onClick={() => setShowSignatureModal(true)}
            className={`px-2.5 py-1 rounded font-bold text-xs flex items-center gap-1 transition shadow-xs ${
              capturedSignature
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white'
            }`}
            title="Firmar digitalmente con lápiz o dedo táctil"
          >
            <PenTool className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {capturedSignature ? (
                <span className="inline-flex items-center gap-1">
                  <Check className="w-3 h-3 inline" />
                  <span>Firmado</span>
                </span>
              ) : (
                'Firmar'
              )}
            </span>
          </button>

          {/* Botón de exportación o descarga oficial */}
          <button
            type="button"
            onClick={handleExportPdf}
            className="px-2.5 py-1 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1 transition shadow-xs"
            title={useDynamicSheet ? 'Imprimir hoja hospitalaria' : 'Generar y descargar el PDF oficial'}
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{useDynamicSheet ? 'Imprimir' : 'Exportar'}</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-slate-300 hover:text-white rounded hover:bg-white/10 transition ml-1"
              title="Cerrar pantalla dividida"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Sub-barra de información rápida de sincronización */}
      <div className="bg-cyan-950/40 border-b border-cyan-900/40 px-3 py-1 text-[11px] flex items-center justify-between text-cyan-300/90 shrink-0">
        <div className="flex items-center gap-1.5 truncate">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="truncate">
            Sincronizando <strong>{parsedName.nombres} {parsedName.apellidoPaterno}</strong> · Póliza: <strong>{nPoliza || 'S/N'}</strong> · Siniestro: <strong>{nSiniestro || 'S/N'}</strong>
          </span>
        </div>
        <span className="text-[10px] text-slate-400 shrink-0 font-mono">
          {activeTemplate
            ? `${activeTemplate.kind === 'sheet' ? 'Hoja' : 'PDF'}: ${activeTemplate.name}`
            : activeFormat
              ? `PDF: ${activeFormat.nombre}`
              : isPemex
                ? 'Plantilla: PEMEX / AMHI 3 páginas'
                : isQualitas
                  ? 'Plantilla: Quálitas 42 campos'
                  : isChubb
                    ? 'Plantilla: CHUBB 1 página (2026)'
                    : `Informe: ${activeInsurerLabel}`}
        </span>
      </div>

      {/* CUERPO PRINCIPAL DEL SPLIT VIEW */}
      <div className="flex-1 overflow-y-auto p-2 sm:p-4 bg-slate-200/90 dark:bg-slate-950/80">
        {useDynamicSheet && activeTemplate ? (
          <InsuranceSheetDocument template={activeTemplate} patient={patient} profile={profile} nota={nota} />
        ) : viewMode === 'pdf' ? (
          /* MODO VISOR PDF ORIGINAL RELLENADO EN TIEMPO REAL */
          <div className="h-full flex flex-col min-h-[520px] bg-slate-900 rounded-lg border border-slate-700 shadow-inner overflow-hidden">
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-slate-800 border-b border-slate-700 text-xs">
              <div className="flex items-center gap-2 text-slate-300">
                <span className="font-bold text-cyan-400">
                  {activeInsurerLabel} — Formato Oficial Rellenado
                </span>
                {pdfPageCount > 0 && !pdfGenerationError && (
                  <span className="text-[11px] text-slate-400">
                    ({pdfPageCount} {pdfPageCount === 1 ? 'pág.' : 'págs.'})
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPdfZoom((z) => Math.max(0.65, +(z - 0.15).toFixed(2)))}
                  className="p-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-bold inline-flex items-center justify-center"
                  title="Reducir zoom"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono font-bold text-slate-300 min-w-[36px] text-center">
                  {Math.round(pdfZoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setPdfZoom((z) => Math.min(2.0, +(z + 0.15).toFixed(2)))}
                  className="p-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-bold inline-flex items-center justify-center"
                  title="Aumentar zoom"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPdfZoom(1.15)}
                  className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-bold ml-1"
                  title="Ajustar tamaño por defecto"
                >
                  100%
                </button>

                {pdfBlob && !pdfGenerationError && (
                  <button
                    type="button"
                    onClick={() =>
                      openFilePreview({
                        blob: pdfBlob,
                        filename:
                          pdfFilename ||
                          `${patient.nombre || 'Paciente'} - Informe_${slugInsurerKey(activeInsurerLabel) || 'aseguradora'}.pdf`,
                        title: `Informe Oficial ${activeInsurerLabel} — ${patient.nombre || 'Paciente'}`,
                      })
                    }
                    className="ml-2 px-2.5 py-0.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1 shadow-xs"
                    title="Abrir en pestaña completa para imprimir o ampliar"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Pestaña</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 flex flex-col items-center relative">
              {/* Spinner inicial si se está generando el PDF y aún no hay documento */}
              {(isPdfGenerating || isRenderingCanvas) && !pdfBlob && !pdfGenerationError && (
                <div className="text-center text-cyan-300 space-y-3 my-auto py-16">
                  <div className="w-9 h-9 border-3 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-bold">Rellenando documento oficial con la historia clínica en vivo...</p>
                </div>
              )}
              {pdfGenerationError && (
                <div className="my-auto max-w-md rounded-xl border border-amber-500/50 bg-amber-950/60 p-4 text-amber-100 space-y-2.5 text-center">
                  <AlertTriangle className="w-6 h-6 text-amber-400 mx-auto" />
                  <p className="text-xs font-bold">Autollenado PDF pendiente de asignación</p>
                  <p className="text-[11px] leading-relaxed text-amber-200/90">{pdfGenerationError}</p>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setViewMode('form')}
                      className="px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                    >
                      Ver vista réplica del informe
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExportPdf()}
                      className="px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold"
                    >
                      Exportar formato hospitalario
                    </button>
                  </div>
                </div>
              )}
              {isRenderingCanvas && pdfBlob && !pdfGenerationError && (
                <div className="absolute top-2 right-2 z-20 bg-cyan-950/90 text-cyan-300 text-[10px] font-bold px-2 py-1 rounded border border-cyan-500/40 flex items-center gap-1.5 shadow-md">
                  <div className="w-3 h-3 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
                  <span>Actualizando lienzo...</span>
                </div>
              )}
              {canvasRenderError && !pdfGenerationError && (
                <div className="p-3 my-2 bg-amber-950/60 border border-amber-600/50 rounded text-amber-200 text-xs text-center max-w-sm">
                  {canvasRenderError}
                </div>
              )}
              {!pdfGenerationError && (
                <div
                  ref={pdfCanvasContainerRef}
                  className="w-full flex flex-col items-center gap-4 transition-all"
                />
              )}
            </div>
          </div>
        ) : isQualitas ? (
          /* ========================================================================= */
          /* RÉPLICA 1:1 DEL FORMATO OFICIAL DE QUÁLITAS COMPAÑÍA DE SEGUROS (Text113-154) */
          /* ========================================================================= */
          <div className="max-w-[760px] mx-auto bg-white text-slate-900 shadow-2xl rounded-sm border-2 border-slate-400 p-4 sm:p-6 text-[10.5px] leading-tight space-y-2.5 font-sans">
            {/* Header Quálitas */}
            <div className="border-b-2 border-[#691B6B] pb-2 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="font-extrabold text-2xl tracking-tighter text-[#691B6B] flex items-center gap-1">
                  <span className="inline-block w-6 h-6 rounded-full border-4 border-[#691B6B] border-t-teal-500 mr-1" />
                  <span>Quálitas</span>
                </div>
                <div className="border-l border-slate-300 pl-2 text-[9px] text-slate-500 font-bold uppercase leading-none">
                  COMPAÑÍA DE SEGUROS
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-black uppercase text-[#691B6B]">
                  INFORME MÉDICO PACIENTE
                </div>
                <div className="text-[8px] text-slate-500 font-bold">
                  Quálitas Compañía de Seguros, S.A. de C.V.
                </div>
              </div>
            </div>

            {/* Fila 1: Reporte / Siniestro / Póliza / Inciso */}
            <div className="grid grid-cols-4 gap-1.5 text-[9.5px]">
              <div className="border border-slate-400 p-1 bg-slate-50">
                <span className="text-[8px] text-slate-500 uppercase block font-bold">N° DE REPORTE</span>
                <input
                  type="text"
                  readOnly
                  value={nReporte}
                  aria-label="Número de reporte"
                  className="w-full font-mono font-bold text-purple-950 bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-600 rounded-xs truncate"
                  placeholder=""
                />
              </div>
              <div className="border border-slate-400 p-1 bg-slate-50">
                <span className="text-[8px] text-slate-500 uppercase block font-bold">N° DE SINIESTRO</span>
                <input
                  type="text"
                  readOnly
                  value={nSiniestro}
                  aria-label="Número de siniestro"
                  className="w-full font-mono font-bold text-purple-950 bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-600 rounded-xs truncate"
                  placeholder=""
                />
              </div>
              <div className="border border-slate-400 p-1 bg-slate-50">
                <span className="text-[8px] text-slate-500 uppercase block font-bold">N° DE PÓLIZA</span>
                <input
                  type="text"
                  readOnly
                  value={nPoliza}
                  aria-label="Número de póliza"
                  className="w-full font-mono font-bold text-purple-950 bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-600 rounded-xs truncate"
                  placeholder=""
                />
              </div>
              <div className="border border-slate-400 p-1 bg-slate-50">
                <span className="text-[8px] text-slate-500 uppercase block font-bold">N° DE INCISO</span>
                <input
                  type="text"
                  readOnly
                  value={nInciso}
                  aria-label="Número de inciso"
                  className="w-full font-mono font-bold text-purple-950 bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-600 rounded-xs truncate"
                  placeholder=""
                />
              </div>
            </div>

            <div className="text-[8px] text-slate-500 font-semibold italic">
              (DEBE SER CONTESTADO POR EL MÉDICO TRATANTE)
            </div>

            {/* Fila 2: Nombre Completo y desglose */}
            <div className="border border-slate-400 p-1.5 bg-slate-50/70">
              <span className="text-[8.5px] text-slate-600 uppercase block font-bold">
                NOMBRE COMPLETO DEL PACIENTE
              </span>
              <div className="grid grid-cols-3 gap-2 mt-0.5 text-slate-900 font-bold uppercase text-[11px]">
                <div>
                  <span className="text-[7.5px] text-slate-400 uppercase block">Apellido Paterno</span>
                  <div className="border-b border-slate-300 pb-0.5 truncate">{parsedName.apellidoPaterno || '—'}</div>
                </div>
                <div>
                  <span className="text-[7.5px] text-slate-400 uppercase block">Apellido Materno</span>
                  <div className="border-b border-slate-300 pb-0.5 truncate">{parsedName.apellidoMaterno || '—'}</div>
                </div>
                <div>
                  <span className="text-[7.5px] text-slate-400 uppercase block">Nombre(s)</span>
                  <div className="border-b border-slate-300 pb-0.5 truncate">{parsedName.nombres || '—'}</div>
                </div>
              </div>
            </div>

            {/* Fila 3: Edad, Sexo, Fechas */}
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-1.5 items-center">
              <div className="border border-slate-400 p-1 flex items-center justify-between">
                <span className="text-[8.5px] text-slate-600 font-bold uppercase">Edad:</span>
                <span className="font-bold text-slate-900">{patient.edad ? `${patient.edad} AÑOS` : '—'}</span>
              </div>
              <div className="border border-slate-400 p-1 flex items-center gap-2">
                <span className="text-[8.5px] text-slate-600 font-bold uppercase">Sexo:</span>
                <span className="flex items-center gap-1 font-mono">
                  <span>M</span>
                  <span className={`w-3.5 h-3.5 border border-slate-500 flex items-center justify-center font-bold text-[9px] ${sexo === 'M' ? 'bg-purple-100 text-purple-900' : ''}`}>
                    {sexo === 'M' ? 'X' : ''}
                  </span>
                </span>
                <span className="flex items-center gap-1 font-mono">
                  <span>F</span>
                  <span className={`w-3.5 h-3.5 border border-slate-500 flex items-center justify-center font-bold text-[9px] ${sexo === 'F' ? 'bg-purple-100 text-purple-900' : ''}`}>
                    {sexo === 'F' ? 'X' : ''}
                  </span>
                </span>
              </div>
              <div className="border border-slate-400 p-1">
                <span className="text-[7.5px] text-slate-500 uppercase block font-bold">FECHA OCURRIDO</span>
                <span className="font-mono font-bold text-slate-800 text-[10px]">{fechaOcurrido || '—'}</span>
              </div>
              <div className="border border-slate-400 p-1">
                <span className="text-[7.5px] text-slate-500 uppercase block font-bold">FECHA EMISIÓN</span>
                <span className="font-mono font-bold text-slate-800 text-[10px]">{today.dd} / {today.mm} / {today.yyyy}</span>
              </div>
              <div className="border border-slate-400 p-1">
                <span className="text-[7.5px] text-slate-500 uppercase block font-bold">FECHA ATENCIÓN</span>
                <span className="font-mono font-bold text-slate-800 text-[10px]">{atencion.dd} / {atencion.mm} / {atencion.yyyy}</span>
              </div>
            </div>

            {/* Fila 4: Lugar de Atención y Residencia */}
            <div className="grid grid-cols-2 gap-1.5">
              <div className="border border-slate-400 p-1">
                <span className="text-[8px] text-slate-500 uppercase block font-bold">LUGAR DE ATENCIÓN</span>
                <span className="font-bold text-slate-900 uppercase text-[10px] truncate block">
                  {typeof window !== 'undefined' && localStorage.getItem('mediswift_active_tenant_id') === 'medicaciudad'
                    ? BRAND_NAME
                    : 'MediSwift Clinical Platform'}
                </span>
              </div>
              <div className="border border-slate-400 p-1">
                <span className="text-[8px] text-slate-500 uppercase block font-bold">LUGAR DE RESIDENCIA</span>
                <span className="font-bold text-slate-900 uppercase text-[10px] truncate block">{BRAND_LOCATION || '—'}</span>
              </div>
            </div>

            {/* Fila 5: Cinemática de Trauma */}
            <div className="border border-slate-400 p-1.5 bg-slate-50">
              <span className="text-[8.5px] text-slate-600 uppercase block font-bold mb-1">
                CINEMÁTICA DE TRAUMA:
              </span>
              <div className="flex flex-wrap gap-2 text-[9px]">
                {['Colisión', 'Atropello', 'Volcadura', 'Caída', 'Robo con violencia', 'Otro'].map((c) => {
                  const isChecked = cinematica.toLowerCase().includes(c.toLowerCase());
                  return (
                    <span key={c} className="flex items-center gap-1 font-medium">
                      <span className={`w-3.5 h-3.5 border border-slate-500 flex items-center justify-center font-bold text-[9px] ${isChecked ? 'bg-purple-100 text-purple-900' : ''}`}>
                        {isChecked ? 'X' : ''}
                      </span>
                      <span>{c.toUpperCase()}</span>
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Fila 6: Antecedentes Patológicos */}
            <div className="border border-slate-400 p-1.5">
              <span className="text-[8.5px] text-slate-600 uppercase block font-bold">
                ANTECEDENTES PATOLÓGICOS (ANOTAR QUIRÚRGICOS PREVIOS DIRIGIDOS A ARTICULACIONES, COLUMNA, CABEZA):
              </span>
              <p className="text-[9.5px] text-slate-800 bg-slate-50 p-1 rounded-xs mt-0.5 border border-slate-200">
                {antecedentes}
              </p>
            </div>

            {/* Fila 7: Resumen Médico */}
            <div className="border-2 border-teal-700 rounded-xs overflow-hidden">
              <div className="bg-[#008080] text-white font-black text-center text-[10px] py-0.5 uppercase tracking-wider">
                RESUMEN MÉDICO
              </div>
              <div className="p-2 bg-slate-50/60 min-h-[90px] text-[9.5px] text-slate-900 whitespace-pre-wrap leading-normal font-sans">
                {resumenQualitas}
              </div>
            </div>

            {/* Fila 8: Impresión Diagnóstica */}
            <div className="border border-slate-400 p-1.5">
              <span className="text-[8.5px] text-slate-600 uppercase block font-bold">
                IMPRESIÓN DIAGNÓSTICA (CIE-10):
              </span>
              <div className="p-1.5 bg-purple-50/50 border border-purple-200 rounded-xs mt-0.5">
                <p className="font-bold text-purple-950 text-[10.5px]">{diagCompleto}</p>
              </div>
            </div>

            {/* Fila 9: Plan de Manejo */}
            <div className="border border-slate-400 p-1.5">
              <div className="flex items-center gap-3 mb-1">
                <span className="text-[8.5px] text-slate-600 uppercase font-bold">PLAN DE MANEJO:</span>
                <span className="flex items-center gap-1 text-[9px] font-mono">
                  <span className="w-3.5 h-3.5 border border-slate-500 flex items-center justify-center font-bold text-[9px] bg-purple-100 text-purple-900">
                    X
                  </span>
                  <span>MÉDICO</span>
                </span>
                <span className="flex items-center gap-1 text-[9px] font-mono">
                  <span className="w-3.5 h-3.5 border border-slate-500 flex items-center justify-center font-bold text-[9px]">
                    {planTipo.toLowerCase().includes('hosp') ? 'X' : ''}
                  </span>
                  <span>HOSPITALARIO</span>
                </span>
                <span className="flex items-center gap-1 text-[9px] font-mono">
                  <span className="w-3.5 h-3.5 border border-slate-500 flex items-center justify-center font-bold text-[9px]">
                    {planTipo.toLowerCase().includes('quir') ? 'X' : ''}
                  </span>
                  <span>QUIRÚRGICO</span>
                </span>
              </div>
              <p className="text-[9.5px] text-slate-800 bg-slate-50 p-1.5 rounded-xs border border-slate-200 whitespace-pre-wrap">
                {planTexto}
              </p>
            </div>

            {/* Fila 10: Datos del Médico y Firma */}
            <div className="border border-slate-400 p-1.5 space-y-1 bg-slate-50/50 text-[9.5px]">
              <div className="flex items-center gap-2">
                <span className="text-[8px] text-slate-500 uppercase font-bold">NOMBRE DEL MÉDICO:</span>
                <span className="font-bold text-slate-900">{medico.nombre}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-1">
                <div>
                  <span className="text-[8px] text-slate-500 uppercase font-bold">ESPECIALIDAD: </span>
                  <span className="font-semibold text-slate-800">{medico.especialidad && medico.especialidad !== 'Médico General' ? medico.especialidad : '—'}</span>
                </div>
                <div>
                  <span className="text-[8px] text-slate-500 uppercase font-bold">CÉDULA PROFESIONAL: </span>
                  <span className="font-mono font-bold text-slate-900">{medico.cedula || '—'}</span>
                </div>
              </div>
              <div className="border-t border-slate-300 pt-2 mt-2 flex items-center justify-between">
                <div className="text-[8.5px] text-slate-600">
                  {BRAND_LOCATION ? <div>LUGAR: {BRAND_LOCATION}</div> : null}
                  <div>FECHA: {new Date().toLocaleDateString('es-MX')}</div>
                </div>
                <div className="w-48 text-center border-t border-slate-400 pt-0.5 flex flex-col items-center">
                  {capturedSignature ? (
                    <img src={capturedSignature} alt="Firma Médico" className="h-9 max-w-[140px] object-contain mb-0.5" />
                  ) : (
                    <div className="h-6" />
                  )}
                  <span className="text-[8px] text-slate-500 uppercase font-bold block">
                    NOMBRE Y FIRMA DEL MÉDICO
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : isChubb ? (
          /* ========================================================================= */
          /* RÉPLICA 1:1 DEL FORMATO OFICIAL DE CHUBB SEGUROS MÉXICO 2026 (1 página)  */
          /* ========================================================================= */
          (() => {
            const sin = nota?.siniestro;
            const bag = (patient?.acheSwift?.data || {}) as Record<string, unknown>;
            const isMale = sexo === 'M' || safeString(nota?.demograficos?.genero).toLowerCase() === 'masculino';
            const ocupacionChubb = safeString(nota?.demograficos?.ocupacion || patient?.ocupacion || bag.ocupacion);
            const causaExp = safeString(sin?.causaAtencion || bag.causa_atencion_chubb).toLowerCase();
            const causaBag = `${motivoStr} ${diagnosticoTexto} ${padecimientoStr} ${safeString(sin?.cinematica)}`.toLowerCase();
            const isCausaEmb = /embaraz/.test(causaExp) || (!causaExp && /embaraz|gesta|puerper|parto|cesárea|cesarea|obstét/.test(causaBag));
            const isCausaAcc = !isCausaEmb && (/acciden/.test(causaExp) || (!causaExp && Boolean(safeString(sin?.cinematica) || /accident|choque|colisi|atropell|volcad|caída|caida|traumat|esguince|fractura|contusi|herida|lesión|lesion/.test(causaBag))));
            const isCausaEnf = !isCausaEmb && !isCausaAcc && (/enferm/.test(causaExp) || Boolean(causaBag.trim()));
            const referidoRaw = safeString(sin?.referido || bag.referido);
            const referidoIsNo = /^(no|neg|negado|ninguno)$/i.test(referidoRaw);
            const referidoIsSi = Boolean(referidoRaw) && !referidoIsNo;
            const tipoPad = safeString(sin?.tipoPadecimiento || bag.tipo_padecimiento).toLowerCase();
            const relOtro = safeString(sin?.relacionadoOtro || bag.relacionado_otro);
            const relCual = safeString(sin?.relacionadoOtroCual || bag.relacionado_otro_cual);
            const cptChubb = safeString(sin?.cpt || bag.cpt);
            const compChubb = safeString(sin?.complicaciones || bag.complicaciones);
            const incTipo = safeString(sin?.incapacidadTipo || bag.incapacidad_tipo);
            const incIni = safeString(sin?.incapacidadInicio || bag.incapacidad_inicio);
            const incTer = safeString(sin?.incapacidadTermino || bag.incapacidad_termino);
            const terIni = safeString(sin?.terapiasInicio || bag.terapias_inicio);
            const goChubb = isMale ? '' : safeString(nota?.antecedentesGinecoObstetricos);
            const ped = nota?.pediatrico;
            const perinatalesChubb = ped
              ? [
                  ['Gesta', ped.gesta],
                  ['CPN', ped.cpn],
                  ['SDG', ped.semanasGestacion],
                  ['Parto', ped.tipoParto],
                  ['APGAR', ped.apgar],
                ]
                  .filter(([, v]) => safeString(v))
                  .map(([k, v]) => `${k}: ${safeString(v)}`)
                  .join(' · ')
              : '';
            const stays = (patient?.hospitalizaciones || []).filter((h) => !h.ambulatorio && h.fechaIngreso);
            const latestStay = [...stays].sort((a, b) => String(b.fechaIngreso).localeCompare(String(a.fechaIngreso)))[0];
            const lugarFechaStr = [BRAND_LOCATION, new Date().toLocaleDateString('es-MX')].filter(Boolean).join(', ');
            const hasDx = Boolean(diagnosticoTexto && diagnosticoTexto !== 'Diagnóstico en estudio') || Boolean(rawCie);
            const hasPlan = Boolean(safeString(nota?.tratamientoPlan));

            return (
              <div className="max-w-[760px] mx-auto bg-white text-slate-900 shadow-2xl rounded-sm border-2 border-slate-400 p-4 sm:p-5 text-[10px] leading-tight space-y-2.5 font-sans">
                {/* Header Chubb 2026 */}
                <div className="flex items-center justify-between border-b-2 border-[#0B2F64] pb-2">
                  <div>
                    <div className="text-xl font-black tracking-widest text-[#0B2F64] font-sans">CHUBB</div>
                    <div className="text-[8.5px] text-slate-500">Chubb Seguros México, S.A. · Autos / Accidentes Personales</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-black uppercase text-slate-900">Informe Médico (2026)</div>
                    <div className="text-[8.5px] text-slate-500">
                      {nPoliza ? `Póliza: ${nPoliza}` : ''}{nPoliza && nSiniestro ? ' · ' : ''}{nSiniestro ? `Siniestro: ${nSiniestro}` : ''}
                    </div>
                  </div>
                </div>

                {/* 1. Ficha de Identificación */}
                <div className="space-y-1">
                  <div className="bg-[#0B2F64] text-white font-bold text-[9px] px-2 py-0.5 uppercase tracking-wider">
                    Ficha de Identificación y Causa de Atención
                  </div>
                  <div className="border border-slate-300 p-1.5 grid grid-cols-4 gap-2 text-[9px]">
                    <div>
                      <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Apellidos del Paciente</span>
                      <span className="font-bold uppercase text-slate-900">{[parsedName.apellidoPaterno, parsedName.apellidoMaterno].filter(Boolean).join(' ') || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Nombre(s)</span>
                      <span className="font-bold uppercase text-slate-900">{parsedName.nombres || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Edad / Sexo</span>
                      <span className="font-bold text-slate-900">{patient.edad ? `${patient.edad} años` : '—'} · {sexo || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Ocupación</span>
                      <span className="font-semibold text-slate-900">{ocupacionChubb || '—'}</span>
                    </div>
                    <div className="col-span-2 border-t border-slate-200 pt-1">
                      <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Causa de Atención</span>
                      <span className="font-semibold text-slate-900">
                        {isCausaEmb ? '[X] Embarazo' : isCausaAcc ? '[X] Accidente' : isCausaEnf ? '[X] Enfermedad' : 'Sin seleccionar'}
                      </span>
                    </div>
                    <div className="col-span-2 border-t border-slate-200 pt-1">
                      <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Referido por otro Médico</span>
                      <span className="font-semibold text-slate-900">
                        {referidoIsSi ? `Sí — ${referidoRaw}` : referidoIsNo ? 'No' : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Historia Clínica */}
                <div className="space-y-1">
                  <div className="bg-[#0B2F64] text-white font-bold text-[9px] px-2 py-0.5 uppercase tracking-wider">
                    Antecedentes Clínicos
                  </div>
                  <div className="border border-slate-300 p-1.5 grid grid-cols-2 gap-2 text-[9px]">
                    <div className="border-r border-slate-200 pr-2">
                      <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Antecedentes Patológicos</span>
                      <p className="text-slate-800 mt-0.5">{safeString(nota?.antecedentesPersonalesPatologicos) || '—'}</p>
                    </div>
                    <div>
                      <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Antecedentes No Patológicos</span>
                      <p className="text-slate-800 mt-0.5">{safeString(nota?.antecedentesPersonalesNoPatologicos) || '—'}</p>
                    </div>
                    <div className="border-r border-slate-200 border-t pt-1 pr-2">
                      <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Antecedentes Gineco-Obstétricos</span>
                      <p className="text-slate-800 mt-0.5">{goChubb || '—'}</p>
                    </div>
                    <div className="border-t pt-1">
                      <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Antecedentes Perinatales</span>
                      <p className="text-slate-800 mt-0.5">{perinatalesChubb || '—'}</p>
                    </div>
                  </div>
                </div>

                {/* 3. Padecimiento Actual y Diagnóstico */}
                <div className="space-y-1">
                  <div className="bg-[#0B2F64] text-white font-bold text-[9px] px-2 py-0.5 uppercase tracking-wider">
                    Padecimiento Actual, Diagnóstico y Estudios
                  </div>
                  <div className="border border-slate-300 p-1.5 space-y-1.5 text-[9px]">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[7.5px] text-slate-500 uppercase font-bold">Signos y Síntomas</span>
                        <span className="text-[8px] text-slate-600">Inicio: {atencion.dd}/{atencion.mm}/{atencion.yyyy}</span>
                      </div>
                      <p className="text-slate-900 whitespace-pre-wrap bg-slate-50 p-1.5 rounded-xs border border-slate-200 mt-0.5">
                        {resumenQualitas}
                      </p>
                    </div>
                    <div className="grid grid-cols-4 gap-2 border-t border-slate-200 pt-1">
                      <div>
                        <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Código CIE-10</span>
                        <span className="font-mono font-bold text-[#0B2F64]">{rawCie || '—'}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Diagnóstico</span>
                        <span className="font-bold text-slate-900">{diagnosticoTexto}</span>
                      </div>
                      <div>
                        <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Fecha Dx / Tipo</span>
                        <span className="text-slate-800">
                          {hasDx ? `${atencion.dd}/${atencion.mm}/${atencion.yyyy}` : '—'}{tipoPad ? ` · ${tipoPad}` : ''}
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-1">
                      <div>
                        <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Relacionado con otro padecimiento</span>
                        <span className="text-slate-800">
                          {relOtro ? `${relOtro}${relCual ? ` — ${relCual}` : ''}` : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Estudios de Laboratorio y Gabinete</span>
                        <span className="text-slate-800">{auxiliaresStr || '—'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. Tratamiento, Incapacidad y Hospitalización */}
                <div className="space-y-1">
                  <div className="bg-[#0B2F64] text-white font-bold text-[9px] px-2 py-0.5 uppercase tracking-wider">
                    Tratamiento, Complicaciones e Incapacidad / Hospitalización
                  </div>
                  <div className="border border-slate-300 p-1.5 space-y-1.5 text-[9px]">
                    <div className="grid grid-cols-4 gap-2">
                      <div>
                        <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Código CPT-4</span>
                        <span className="font-mono font-bold text-slate-900">{cptChubb || '—'}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Tratamiento</span>
                        <p className="text-slate-900 whitespace-pre-wrap">{planTexto}</p>
                      </div>
                      <div>
                        <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Inicio Tx</span>
                        <span className="text-slate-800">{hasPlan ? `${atencion.dd}/${atencion.mm}/${atencion.yyyy}` : '—'}</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 border-t border-slate-200 pt-1">
                      <div>
                        <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Complicaciones</span>
                        <span className="text-slate-800">{compChubb || '—'}</span>
                      </div>
                      <div>
                        <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Incapacidad / Terapias</span>
                        <span className="text-slate-800">
                          {incTipo || incIni || incTer || terIni
                            ? [incTipo, incIni && `Del ${incIni}`, incTer && `al ${incTer}`, terIni && `Terapias: ${terIni}`].filter(Boolean).join(' ')
                            : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Hospitalización</span>
                        <span className="text-slate-800">
                          {latestStay
                            ? `${BRAND_NAME} (${String(latestStay.fechaIngreso).slice(0, 16).replace('T', ' ')}${latestStay.fechaEgreso ? ` - ${String(latestStay.fechaEgreso).slice(0, 16).replace('T', ' ')}` : ''})`
                            : patient?.estado === 'Hospitalizado'
                              ? BRAND_NAME
                              : 'Ambulatorio'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 5. Datos Generales del Médico Tratante y Firmas */}
                <div className="space-y-1">
                  <div className="bg-[#0B2F64] text-white font-bold text-[9px] px-2 py-0.5 uppercase tracking-wider">
                    Médico Tratante y Firmas
                  </div>
                  <div className="border border-slate-300 p-2 text-[9px] space-y-2">
                    <div className="grid grid-cols-4 gap-2">
                      <div className="col-span-2">
                        <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Nombre del Médico</span>
                        <span className="font-bold text-slate-900 uppercase">{medico.nombre}</span>
                      </div>
                      <div>
                        <span className="text-[7.5px] text-slate-500 uppercase block font-bold">Especialidad / Cédula</span>
                        <span className="font-semibold text-slate-900">{medico.especialidad} · {medico.cedula || '—'}</span>
                      </div>
                      <div>
                        <span className="text-[7.5px] text-slate-500 uppercase block font-bold">RFC / Teléfono / Email</span>
                        <span className="text-slate-800">{[profile?.rfc, profile?.telefono, profile?.celular, profile?.email].filter(Boolean).join(' · ') || '—'}</span>
                      </div>
                    </div>
                    <div className="text-[8.5px] text-slate-600 border-t border-slate-200 pt-1">
                      Hospital: {BRAND_NAME} · Lugar y Fecha: {lugarFechaStr}
                    </div>
                    <div className="grid grid-cols-2 gap-6 pt-3">
                      <div className="text-center border-t border-slate-400 pt-1">
                        <div className="h-7" />
                        <span className="text-[8px] text-slate-500 uppercase font-bold block">Firma del Paciente</span>
                      </div>
                      <div className="text-center border-t border-slate-400 pt-1 flex flex-col items-center">
                        {capturedSignature ? (
                          <img src={capturedSignature} alt="Firma Médico" className="h-9 max-w-[140px] object-contain mb-0.5" />
                        ) : (
                          <div className="h-7" />
                        )}
                        <span className="text-[8px] text-slate-500 uppercase font-bold block">Firma del Médico Tratante</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()
        ) : (
          /* ========================================================================= */
          /* RÉPLICA GENÉRICA PARA CUALQUIER ASEGURADORA / CONVENIO / FORMATO          */
          /* ========================================================================= */
          <div className="max-w-[760px] mx-auto bg-white text-slate-900 shadow-2xl rounded-sm border-2 border-slate-400 p-4 sm:p-6 text-[10.5px] leading-tight space-y-3 font-sans">
            <div className="flex items-center justify-between border-b-2 border-[#0B2F64] pb-2">
              <div>
                <div className="text-base font-black uppercase text-[#0B2F64]">{activeInsurerLabel}</div>
                <div className="text-[8.5px] text-slate-500 font-semibold">{BRAND_NAME}</div>
              </div>
              <div className="text-right">
                <div className="text-xs font-black uppercase text-slate-900">Informe Médico de Aseguradora</div>
                <div className="text-[8.5px] text-slate-500">
                  {today.dd} / {today.mm} / {today.yyyy}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5 text-[9.5px]">
              <div className="border border-slate-300 p-1.5 bg-slate-50">
                <span className="text-[8px] text-slate-500 uppercase block font-bold">Póliza</span>
                <span className="font-mono font-bold">{nPoliza || '—'}</span>
              </div>
              <div className="border border-slate-300 p-1.5 bg-slate-50">
                <span className="text-[8px] text-slate-500 uppercase block font-bold">Siniestro</span>
                <span className="font-mono font-bold">{nSiniestro || '—'}</span>
              </div>
              <div className="border border-slate-300 p-1.5 bg-slate-50">
                <span className="text-[8px] text-slate-500 uppercase block font-bold">Reporte</span>
                <span className="font-mono font-bold">{nReporte || '—'}</span>
              </div>
              <div className="border border-slate-300 p-1.5 bg-slate-50">
                <span className="text-[8px] text-slate-500 uppercase block font-bold">Edad / Sexo</span>
                <span className="font-bold">{patient.edad ? `${patient.edad} años` : '—'} · {sexo}</span>
              </div>
            </div>

            <div className="border border-slate-300 p-2 bg-slate-50/70">
              <span className="text-[8px] text-slate-500 uppercase block font-bold">Nombre completo del paciente</span>
              <span className="font-bold uppercase text-xs">
                {[parsedName.apellidoPaterno, parsedName.apellidoMaterno, parsedName.nombres].filter(Boolean).join(' ') || '—'}
              </span>
            </div>

            <div className="border border-slate-300 p-2 space-y-1">
              <span className="text-[8px] text-slate-500 uppercase block font-bold">Antecedentes</span>
              <p className="text-[9.5px] text-slate-800">{antecedentes}</p>
            </div>

            <div className="border border-slate-300 p-2 space-y-1">
              <span className="text-[8px] text-slate-500 uppercase block font-bold">Padecimiento actual y resumen médico</span>
              <p className="text-[9.5px] text-slate-900 whitespace-pre-wrap leading-relaxed">{resumenQualitas}</p>
            </div>

            <div className="border border-slate-300 p-2 space-y-1">
              <span className="text-[8px] text-slate-500 uppercase block font-bold">Diagnóstico y CIE-10</span>
              <p className="font-bold text-slate-900 whitespace-pre-wrap">{diagCompleto}</p>
            </div>

            <div className="border border-slate-300 p-2 space-y-1">
              <span className="text-[8px] text-slate-500 uppercase block font-bold">Tratamiento y plan</span>
              <p className="text-[9.5px] text-slate-800 whitespace-pre-wrap">{planTexto}</p>
            </div>

            <div className="border border-slate-300 p-2 flex items-center justify-between">
              <div className="text-[9px] text-slate-700 space-y-0.5">
                <div className="font-bold uppercase">{medico.nombre || '—'}</div>
                <div>{medico.especialidad && medico.especialidad !== 'Médico General' ? `${medico.especialidad} · ` : ''}Cédula: {medico.cedula || '—'}</div>
                {BRAND_LOCATION ? <div className="text-[8px] text-slate-500">{BRAND_LOCATION}</div> : null}
              </div>
              <div className="w-44 text-center border-t border-slate-400 pt-1 flex flex-col items-center">
                {capturedSignature ? (
                  <img src={capturedSignature} alt="Firma Médico" className="h-9 max-w-[140px] object-contain mb-0.5" />
                ) : (
                  <div className="h-6" />
                )}
                <span className="text-[8px] text-slate-500 uppercase font-bold block">Firma del médico tratante</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Firma Digital Táctil */}
      <DigitalSignatureModal
        isOpen={showSignatureModal}
        onClose={() => setShowSignatureModal(false)}
        onConfirmSignature={(sig) => setCapturedSignature(sig)}
        title="Firma Digital del Médico Tratante"
        roleHint={[medico.nombre, medico.especialidad && medico.especialidad !== 'Médico General' ? medico.especialidad : ''].filter(Boolean).join(' · ') || 'Firma del médico tratante'}
      />
    </div>
  );
}

