import { useState, useEffect, useRef } from 'react';
import type { Patient } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { NotaMedicaNom004 } from '../../types/nom004';
import {
  Shield,
  Printer,
  X,
  FileText,
  Eye,
  CheckCircle2,
} from '../../constants/icons';
import { PdfExportService } from '../../services/PdfExportService';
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
  selectedAseguradora = 'qualitas',
  onSelectAseguradora,
}: Props) {
  const [activeAseg, setActiveAseg] = useState<string>(selectedAseguradora || 'qualitas');
  const { templates } = useInsuranceTemplates(true);
  const [templateId, setTemplateId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'form' | 'pdf'>('pdf');
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [isPdfGenerating, setIsPdfGenerating] = useState(false);
  const [pdfPageCount, setPdfPageCount] = useState<number>(0);
  const [pdfZoom, setPdfZoom] = useState<number>(1.15);
  const [filledPdfBytes, setFilledPdfBytes] = useState<Uint8Array | null>(null);
  const [isRenderingCanvas, setIsRenderingCanvas] = useState<boolean>(false);
  const [canvasRenderError, setCanvasRenderError] = useState<string | null>(null);
  const pdfCanvasContainerRef = useRef<HTMLDivElement | null>(null);
  const [showSignatureModal, setShowSignatureModal] = useState(false);
  const [capturedSignature, setCapturedSignature] = useState<string | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pdfObjectUrlRef = useRef<string | null>(null);

  const revokePdfUrl = () => {
    if (pdfObjectUrlRef.current) {
      URL.revokeObjectURL(pdfObjectUrlRef.current);
      pdfObjectUrlRef.current = null;
    }
  };

  const handleAsegChange = (aseg: string) => {
    setActiveAseg(aseg);
    onSelectAseguradora?.(aseg);
  };

  useEffect(() => {
    if (!templates.length) return;
    if (templateId && templates.some((t) => t.id === templateId)) return;
    const n = (selectedAseguradora || activeAseg || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const match =
      templates.find((t) => n.includes(t.insurerKey.replace(/-/g, ' ')) || n.includes(t.insurerKey)) ||
      templates.find((t) => n.includes(t.name.toLowerCase())) ||
      templates[0];
    if (match) setTemplateId(match.id);
  }, [templates, selectedAseguradora, activeAseg, templateId]);

  const activeTemplate = templates.find((t) => t.id === templateId) ?? null;
  const useDynamicSheet = activeTemplate?.kind === 'sheet';

  const handleTemplateChange = (id: string) => {
    setTemplateId(id);
    const tpl = templates.find((t) => t.id === id);
    if (tpl) handleAsegChange(tpl.insurerKey);
  };

  const isQualitas =
    activeAseg.toLowerCase().includes('qualitas') ||
    activeAseg.toLowerCase().includes('quálitas') ||
    activeAseg === 'qualitas';
  const isChubb = activeAseg.toLowerCase().includes('chubb') || activeAseg === 'chubb';
  const isPemex =
    activeAseg.toLowerCase().includes('pemex') ||
    activeAseg.toLowerCase().includes('amhi') ||
    activeAseg === 'pemex';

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


  // Generación reactiva del PDF oficial para modo vista previa en vivo
  useEffect(() => {
    if (viewMode !== 'pdf' || useDynamicSheet) return;

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    debounceTimerRef.current = setTimeout(async () => {
      try {
        setIsPdfGenerating(true);
        const pWithHc: Patient = {
          ...patient,
          historiaClinicaNom004: nota,
        };

        const templateType: 'pemex' | 'chubb' | 'qualitas' = isPemex ? 'pemex' : isChubb ? 'chubb' : 'qualitas';
        const templateUrl =
          templateType === 'pemex'
            ? '/pdfs/pemex_informe.pdf'
            : templateType === 'chubb'
              ? '/pdfs/chubb_informe.pdf'
              : '/pdfs/qualitas_informe.pdf';

        const res = await fetch(templateUrl);
        if (!res.ok) {
          throw new Error(`No se pudo cargar la plantilla oficial ${templateUrl}`);
        }
        const pdfBytes = await res.arrayBuffer();

        let filledBytes: Uint8Array;
        const { fillBuiltinInsurerPdf } = await import('../../insurance/fillInsurerPdf');
        filledBytes = await fillBuiltinInsurerPdf(templateType, pdfBytes, pWithHc, profile, nota);

        // Estampar firma digital si se ha capturado
        if (capturedSignature && capturedSignature.startsWith('data:image/')) {
          try {
            const { PDFDocument } = await import('pdf-lib');
            const sigDoc = await PDFDocument.load(filledBytes, { ignoreEncryption: true });
            const pngImage = await sigDoc.embedPng(capturedSignature);
            const pages = sigDoc.getPages();
            const lastPage = pages[pages.length - 1];
            if (lastPage) {
              const { width } = lastPage.getSize();
              lastPage.drawImage(pngImage, {
                x: width - 190,
                y: 42,
                width: 130,
                height: 45,
              });
              filledBytes = await sigDoc.save();
            }
          } catch (sigErr) {
            console.warn('Error estampando firma en visor en vivo:', sigErr);
          }
        }

        setFilledPdfBytes(filledBytes);
        const blob = new Blob([filledBytes as BlobPart], { type: 'application/pdf' });
        revokePdfUrl();
        const objectUrl = URL.createObjectURL(blob);
        pdfObjectUrlRef.current = objectUrl;
        setPdfBlob(blob);
        setPdfBlobUrl(objectUrl);
      } catch (e) {
        console.warn('Error generando visor de informe original en vivo:', e);
        revokePdfUrl();
        setPdfBlob(null);
        setPdfBlobUrl(null);
        setFilledPdfBytes(null);
      } finally {
        setIsPdfGenerating(false);
      }
    }, 350);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [viewMode, useDynamicSheet, activeAseg, patient, nota, profile, isChubb, isQualitas, capturedSignature]);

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

  useEffect(() => () => revokePdfUrl(), []);

  const handleExportPdf = async () => {
    if (activeTemplate?.kind === 'sheet') {
      printMappedInsuranceSheet(activeTemplate, patient, profile, nota);
      return;
    }
    const key = `${activeTemplate?.insurerKey || ''} ${activeTemplate?.pdfUrl || ''} ${activeAseg}`.toLowerCase();
    const pWithHc: Patient = { ...patient, historiaClinicaNom004: nota };
    if (key.includes('chubb')) {
      await PdfExportService.generateAndOpenPdf(pWithHc, 'chubb', profile, capturedSignature);
      return;
    }
    if (key.includes('qualitas') || key.includes('quálitas')) {
      await PdfExportService.generateAndOpenPdf(pWithHc, 'qualitas', profile, capturedSignature);
      return;
    }
    const { previewOrDownloadInformeAseguradora } = await import('../../utils/informeAcheSwiftParity');
    await previewOrDownloadInformeAseguradora(patient, nota, profile);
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
            value={templateId || activeAseg}
            onChange={(e) => handleTemplateChange(e.target.value)}
            className="bg-blue-950/90 text-cyan-200 border border-cyan-700/60 rounded px-2 py-1 text-xs font-bold focus:outline-none cursor-pointer max-w-[14rem]"
            aria-label="Seleccionar formato de aseguradora"
          >
            {templates.length > 0
              ? templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name}
                  </option>
                ))
              : (
                <>
                  <option value="qualitas">Quálitas</option>
                  <option value="chubb">CHUBB Seguros</option>
                  <option value="general-seguros">General de Seguros</option>
                  <option value="convenio-laser">Convenio Láser</option>
                  <option value="convenio-farms">Convenio Farms LLC</option>
                  <option value="mapfre">MAPFRE</option>
                  <option value="particular">Particular</option>
                  <option value="consultas-privadas">Consultas privadas</option>
                </>
              )}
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
            : isPemex
              ? 'Plantilla: PEMEX / AMHI 3 páginas'
              : isQualitas
                ? 'Plantilla: Quálitas 42 campos'
                : isChubb
                  ? 'Plantilla: CHUBB 2 páginas'
                  : 'Plantilla genérica'}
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
                  {isPemex ? 'PEMEX / AMHI Formato Oficial Rellenado' : isChubb ? 'CHUBB Formato Oficial Rellenado' : 'Quálitas Formato Oficial Rellenado'}
                </span>
                {pdfPageCount > 0 && (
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

                {pdfBlob && (
                  <button
                    type="button"
                    onClick={() =>
                      openFilePreview({
                        blob: pdfBlob,
                        filename: `${patient.nombre || 'Paciente'} - ${isPemex ? 'Informe_PEMEX' : isChubb ? 'Informe_CHUBB' : 'Informe_Qualitas'}.pdf`,
                        title: `Informe Oficial ${isPemex ? 'PEMEX' : isChubb ? 'CHUBB' : 'Quálitas'} — ${patient.nombre || 'Paciente'}`,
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
              {(isPdfGenerating || isRenderingCanvas) && !pdfBlob && (
                <div className="text-center text-cyan-300 space-y-3 my-auto py-16">
                  <div className="w-9 h-9 border-3 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-bold">Rellenando documento oficial con la historia clínica en vivo...</p>
                </div>
              )}
              {isRenderingCanvas && pdfBlob && (
                <div className="absolute top-2 right-2 z-20 bg-cyan-950/90 text-cyan-300 text-[10px] font-bold px-2 py-1 rounded border border-cyan-500/40 flex items-center gap-1.5 shadow-md">
                  <div className="w-3 h-3 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
                  <span>Actualizando lienzo...</span>
                </div>
              )}
              {canvasRenderError && (
                <div className="p-3 my-2 bg-amber-950/60 border border-amber-600/50 rounded text-amber-200 text-xs text-center max-w-sm">
                  {canvasRenderError}
                </div>
              )}
              <div
                ref={pdfCanvasContainerRef}
                className="w-full flex flex-col items-center gap-4 transition-all"
              />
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
                  className="w-full font-mono font-bold text-purple-950 bg-transparent outline-none truncate"
                  placeholder="—"
                />
              </div>
              <div className="border border-slate-400 p-1 bg-slate-50">
                <span className="text-[8px] text-slate-500 uppercase block font-bold">N° DE SINIESTRO</span>
                <input
                  type="text"
                  readOnly
                  value={nSiniestro}
                  className="w-full font-mono font-bold text-purple-950 bg-transparent outline-none truncate"
                  placeholder="—"
                />
              </div>
              <div className="border border-slate-400 p-1 bg-slate-50">
                <span className="text-[8px] text-slate-500 uppercase block font-bold">N° DE PÓLIZA</span>
                <input
                  type="text"
                  readOnly
                  value={nPoliza}
                  className="w-full font-mono font-bold text-purple-950 bg-transparent outline-none truncate"
                  placeholder="—"
                />
              </div>
              <div className="border border-slate-400 p-1 bg-slate-50">
                <span className="text-[8px] text-slate-500 uppercase block font-bold">N° DE INCISO</span>
                <input
                  type="text"
                  readOnly
                  value={nInciso}
                  className="w-full font-mono font-bold text-purple-950 bg-transparent outline-none truncate"
                  placeholder="—"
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
                <span className="font-bold text-slate-900 uppercase text-[10px] truncate block">{BRAND_LOCATION}</span>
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
                  <span className="font-semibold text-slate-800">{medico.especialidad || 'MÉDICO GENERAL'}</span>
                </div>
                <div>
                  <span className="text-[8px] text-slate-500 uppercase font-bold">CÉDULA PROFESIONAL: </span>
                  <span className="font-mono font-bold text-slate-900">{medico.cedula || '—'}</span>
                </div>
              </div>
              <div className="border-t border-slate-300 pt-2 mt-2 flex items-center justify-between">
                <div className="text-[8.5px] text-slate-600">
                  <div>LUGAR: {BRAND_LOCATION}</div>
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
        ) : (
          /* ========================================================================= */
          /* RÉPLICA 1:1 DEL FORMATO OFICIAL DE CHUBB SEGUROS MÉXICO (Informe Médico)   */
          /* ========================================================================= */
          <div className="max-w-[760px] mx-auto bg-white text-slate-900 shadow-2xl rounded-sm border-2 border-slate-400 p-4 sm:p-6 text-[10.5px] leading-tight space-y-3 font-sans">
            {/* Header Chubb */}
            <div className="flex items-center justify-between border-b-2 border-[#D97706] pb-2">
              <div className="text-2xl font-black tracking-widest text-[#B45309] font-sans">
                CHUBB
              </div>
              <div className="text-right">
                <div className="text-sm font-black uppercase text-slate-900">Informe Médico</div>
                <div className="text-[8.5px] text-slate-500">Chubb Seguros México, S.A.</div>
              </div>
            </div>

            {/* Ficha de Identificación Chubb */}
            <div className="space-y-1">
              <div className="bg-[#D97706] text-white font-bold text-[9.5px] px-2 py-0.5 uppercase tracking-wider">
                Ficha Identificación
              </div>
              <div className="border border-slate-300 p-1.5 grid grid-cols-4 gap-2 text-[9.5px]">
                <div className="col-span-2">
                  <span className="text-[8px] text-slate-500 uppercase block font-bold">Apellidos del Paciente</span>
                  <span className="font-bold uppercase text-slate-900">{[parsedName.apellidoPaterno, parsedName.apellidoMaterno].filter(Boolean).join(' ') || '—'}</span>
                </div>
                <div>
                  <span className="text-[8px] text-slate-500 uppercase block font-bold">Nombre (s)</span>
                  <span className="font-bold uppercase text-slate-900">{parsedName.nombres || '—'}</span>
                </div>
                <div>
                  <span className="text-[8px] text-slate-500 uppercase block font-bold">Edad / Sexo</span>
                  <span className="font-bold text-slate-900">{patient.edad ? `${patient.edad} AÑOS` : '—'} · {sexo}</span>
                </div>
              </div>
            </div>

            {/* Historia Clínica Chubb */}
            <div className="space-y-1">
              <div className="bg-[#D97706] text-white font-bold text-[9.5px] px-2 py-0.5 uppercase tracking-wider">
                Historia Clínica (Importante Especificar el Tiempo de Evolución)
              </div>
              <div className="border border-slate-300 p-1.5 grid grid-cols-2 gap-2 text-[9.5px]">
                <div className="border-r border-slate-200 pr-2">
                  <span className="text-[8px] text-slate-500 uppercase block font-bold">Antecedentes Personales Patológicos</span>
                  <p className="text-[9px] text-slate-800 mt-0.5">{safeString(nota?.antecedentesPersonalesPatologicos) || 'Interrogados y negados.'}</p>
                </div>
                <div>
                  <span className="text-[8px] text-slate-500 uppercase block font-bold">Antecedentes Personales no Patológicos</span>
                  <p className="text-[9px] text-slate-800 mt-0.5">{safeString(nota?.antecedentesPersonalesNoPatologicos) || 'Interrogados y negados.'}</p>
                </div>
              </div>
            </div>

            {/* Padecimiento Actual Chubb */}
            <div className="space-y-1">
              <div className="bg-[#D97706] text-white font-bold text-[9.5px] px-2 py-0.5 uppercase tracking-wider">
                Padecimiento Actual
              </div>
              <div className="border border-slate-300 p-1.5 space-y-1.5 text-[9.5px]">
                <div>
                  <span className="text-[8px] text-slate-500 uppercase block font-bold">Signos y Síntomas</span>
                  <p className="text-[9.5px] text-slate-900 whitespace-pre-wrap bg-slate-50 p-1.5 rounded-xs border border-slate-200 leading-relaxed">
                    {resumenQualitas}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2 border-t border-slate-200 pt-1">
                  <div>
                    <span className="text-[8px] text-slate-500 uppercase block font-bold">Código CIE-10</span>
                    <span className="font-mono font-bold text-amber-900">{safeString(nota?.codigoCie10) || '—'}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[8px] text-slate-500 uppercase block font-bold">Diagnóstico</span>
                    <span className="font-bold text-slate-900">{diagnosticoTexto}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Tratamiento Chubb */}
            <div className="space-y-1">
              <div className="bg-[#D97706] text-white font-bold text-[9.5px] px-2 py-0.5 uppercase tracking-wider">
                Tratamiento e Indicaciones
              </div>
              <div className="border border-slate-300 p-1.5 text-[9.5px]">
                <p className="text-[9.5px] text-slate-900 whitespace-pre-wrap bg-slate-50 p-1.5 rounded-xs border border-slate-200 leading-relaxed">
                  {planTexto}
                </p>
              </div>
            </div>

            {/* Datos Generales del Médico Tratante Chubb */}
            <div className="space-y-1">
              <div className="bg-[#D97706] text-white font-bold text-[9.5px] px-2 py-0.5 uppercase tracking-wider">
                Datos Generales del Médico Tratante
              </div>
              <div className="border border-slate-300 p-2 text-[9.5px] space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[8px] text-slate-500 uppercase block font-bold">Apellido Paterno, Materno y Nombre</span>
                    <span className="font-bold text-slate-900 uppercase">{medico.nombre}</span>
                  </div>
                  <div>
                    <span className="text-[8px] text-slate-500 uppercase block font-bold">Cédula Profesional</span>
                    <span className="font-mono font-bold text-slate-900">{medico.cedula || '—'}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-slate-300 pt-2">
                  <div className="text-[8.5px] text-slate-600">
                    <div>Hospital: {BRAND_NAME}</div>
                    <div>Lugar y Fecha: {BRAND_LOCATION}, {new Date().toLocaleDateString('es-MX')}</div>
                  </div>
                  <div className="w-48 text-center border-t border-slate-400 pt-1 flex flex-col items-center">
                    {capturedSignature ? (
                      <img src={capturedSignature} alt="Firma Médico" className="h-9 max-w-[140px] object-contain mb-0.5" />
                    ) : (
                      <div className="h-6" />
                    )}
                    <span className="text-[8px] text-slate-500 uppercase font-bold block">Firma del médico tratante</span>
                  </div>
                </div>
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
        roleHint={`${medico.nombre || 'Médico Tratante'} · ${medico.especialidad || 'Médico General'}`}
      />
    </div>
  );
}

