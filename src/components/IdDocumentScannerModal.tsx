import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Crop,
  FileText,
  RefreshCw,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  SwitchCamera,
  X,
  ZoomIn,
  ZoomOut, ScanLine, Loader2 } from 'lucide-react';
import type { Theme } from '../types';
import {
  extractTextFromScan,
  renderDocumentPreviewCanvas,
  type CropRectNormalized,
  type OcrFilterMode,
  type ScanProgress,
} from '../utils/imageOcr';
import { parseCurpData, type ExtractedIdData } from '../utils/ineOcrParser';

interface Props {
  isOpen: boolean;
  initialMode: 'viewer' | 'camera';
  file: File | null;
  theme: Theme;
  initialExtracted?: ExtractedIdData | null;
  onClose: () => void;
  onApplyFileAndData: (file: File, data: ExtractedIdData) => void;
}

type VisualFilter = 'original' | OcrFilterMode;

export function IdDocumentScannerModal({
  isOpen,
  initialMode,
  file: propFile,
  theme,
  initialExtracted,
  onClose,
  onApplyFileAndData,
}: Props) {
  const [mode, setMode] = useState<'viewer' | 'camera'>(initialMode);
  const [activeFile, setActiveFile] = useState<File | null>(propFile);
  const [rotationDeg, setRotationDeg] = useState<0 | 90 | 180 | 270>(0);
  const [filterMode, setFilterMode] = useState<VisualFilter>('original');
  const [zoom, setZoom] = useState<number>(1);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageCount, setPageCount] = useState(1);

  const [isCropMode, setIsCropMode] = useState(false);
  const [cropRect, setCropRect] = useState<CropRectNormalized | null>(null);
  const [draftCrop, setDraftCrop] = useState<CropRectNormalized | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  const [isScanning, setIsScanning] = useState(false);
  const [progress, setProgress] = useState<ScanProgress>({ stage: '', pct: 0 });
  const [scanError, setScanError] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedIdData>(
    initialExtracted || { confidence: 0, rawText: '' },
  );
  const [showRawText, setShowRawText] = useState(false);

  // Estado de cámara en vivo
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const guideBoxRef = useRef<HTMLDivElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewWrapRef = useRef<HTMLDivElement | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (!isOpen || mode !== 'camera') {
      stopCamera();
      return;
    }
    let cancelled = false;

    async function start() {
      await Promise.resolve();
      if (cancelled) return;
      setCameraError(null);
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        setCameraError('Este navegador no permite acceso directo a cámara. Use "Tomar foto" o "Adjuntar archivo".');
        return;
      }
      try {
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = devices.filter((d) => d.kind === 'videoinput');
          if (!cancelled) setHasMultipleCameras(videoInputs.length > 1);
        } catch {
          // ignore
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : '';
          setCameraError(
            msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('permission')
              ? 'Permiso de cámara denegado. Habilite el acceso en el navegador o use "Tomar foto".'
              : 'No se pudo iniciar la cámara en vivo. Use "Tomar foto" o adjunte una imagen.',
          );
        }
      }
    }

    void start();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, mode, facingMode, stopCamera]);

  // Renderiza imagen o PDF en el canvas del visor
  useEffect(() => {
    if (!isOpen || mode !== 'viewer' || !activeFile) return;
    let cancelled = false;

    async function renderPreview() {
      if (!activeFile) return;
      try {
        const { canvas, pageCount: totalPages } = await renderDocumentPreviewCanvas(activeFile, {
          rotationDeg,
          cropRect,
          filterMode,
          pageNumber,
          maxWidth: 1600,
        });
        if (cancelled) return;
        setPageCount(totalPages);
        const target = previewCanvasRef.current;
        if (target) {
          target.width = canvas.width;
          target.height = canvas.height;
          const ctx = target.getContext('2d');
          ctx?.drawImage(canvas, 0, 0);
        }
      } catch (err) {
        if (!cancelled) {
          console.warn('[Visor ID] Error renderizando:', err);
        }
      }
    }

    void renderPreview();
    return () => {
      cancelled = true;
    };
  }, [isOpen, mode, activeFile, rotationDeg, cropRect, filterMode, pageNumber]);

  const runOcr = useCallback(
    async (
      targetFile: File,
      opts?: {
        rot?: 0 | 90 | 180 | 270;
        crop?: CropRectNormalized | null;
        filter?: VisualFilter;
        page?: number;
      },
    ) => {
      setIsScanning(true);
      setScanError(null);
      setProgress({ stage: 'Iniciando lectura óptica…', pct: 5 });
      try {
        const chosenFilter = opts?.filter ?? filterMode;
        const selectedFilter: OcrFilterMode =
          chosenFilter && chosenFilter !== 'original' ? chosenFilter : 'auto';
        const data = await extractTextFromScan(targetFile, {
          rotationDeg: opts?.rot ?? rotationDeg,
          cropRect: opts?.crop !== undefined ? opts.crop : cropRect,
          filterMode: selectedFilter,
          pageNumber: opts?.page ?? pageNumber,
          onProgress: (p) => setProgress(p),
        });
        setExtracted(data);
        if (!data.nombre && !data.curp && !data.fechaNacimiento) {
          setShowRawText(true);
          setScanError(
            'No se detectaron campos automáticos. Intente rotar 90°, recortar el área de texto o activar "Alto contraste".',
          );
        }
      } catch (err) {
        setScanError(
          err instanceof Error
            ? `Error en lectura OCR: ${err.message}`
            : 'No se pudo completar la lectura OCR. Revise su conexión o intente recortar el área.',
        );
      } finally {
        setIsScanning(false);
      }
    },
    [rotationDeg, cropRect, filterMode, pageNumber],
  );

  const handleCaptureFromCamera = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    // Calcula la región exacta del cuadro guía respecto al video mostrado (object-cover)
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    let sx = 0;
    let sy = 0;
    let sw = vw;
    let sh = vh;

    const guideEl = guideBoxRef.current;
    if (guideEl) {
      const vRect = video.getBoundingClientRect();
      const gRect = guideEl.getBoundingClientRect();
      if (vRect.width > 0 && vRect.height > 0) {
        const scale = Math.max(vRect.width / vw, vRect.height / vh);
        const dispW = vw * scale;
        const dispH = vh * scale;
        const offsetX = (dispW - vRect.width) / 2;
        const offsetY = (dispH - vRect.height) / 2;

        sx = Math.max(0, Math.round(((gRect.left - vRect.left) + offsetX) / scale));
        sy = Math.max(0, Math.round(((gRect.top - vRect.top) + offsetY) / scale));
        sw = Math.min(vw - sx, Math.round(gRect.width / scale));
        sh = Math.min(vh - sy, Math.round(gRect.height / scale));
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(600, sw);
    canvas.height = Math.max(380, sh);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.94),
    );
    if (!blob) return;

    const capturedFile = new File([blob], `identificacion_${Date.now()}.jpg`, {
      type: 'image/jpeg',
    });
    stopCamera();
    setActiveFile(capturedFile);
    setRotationDeg(0);
    setCropRect(null);
    setFilterMode('original');
    setMode('viewer');
    void runOcr(capturedFile, { rot: 0, crop: null, filter: 'original', page: 1 });
  }, [stopCamera, runOcr]);

  // Manejo de recorte manual por arrastre sobre el visor
  const getNormalizedPoint = (clientX: number, clientY: number) => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!isCropMode) return;
    const pt = getNormalizedPoint(e.clientX, e.clientY);
    if (!pt) return;
    dragStartRef.current = pt;
    setDraftCrop({ x: pt.x, y: pt.y, w: 0, h: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isCropMode || !dragStartRef.current) return;
    const pt = getNormalizedPoint(e.clientX, e.clientY);
    if (!pt) return;
    const start = dragStartRef.current;
    setDraftCrop({
      x: Math.min(start.x, pt.x),
      y: Math.min(start.y, pt.y),
      w: Math.abs(pt.x - start.x),
      h: Math.abs(pt.y - start.y),
    });
  };

  const handlePointerUp = () => {
    if (!isCropMode || !dragStartRef.current) return;
    dragStartRef.current = null;
    if (draftCrop && draftCrop.w > 0.06 && draftCrop.h > 0.06) {
      // Si ya había un recorte previo, lo reemplaza limpiamente desde la vista actual
      const applied: CropRectNormalized = cropRect
        ? {
            x: cropRect.x + draftCrop.x * cropRect.w,
            y: cropRect.y + draftCrop.y * cropRect.h,
            w: draftCrop.w * cropRect.w,
            h: draftCrop.h * cropRect.h,
          }
        : draftCrop;
      setCropRect(applied);
      setIsCropMode(false);
      setDraftCrop(null);
      if (activeFile) {
        void runOcr(activeFile, { crop: applied });
      }
    } else {
      setDraftCrop(null);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopCamera();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, stopCamera]);

  if (!isOpen) return null;

  const hasFields = Boolean(extracted.nombre || extracted.curp || extracted.fechaNacimiento);

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="id-scanner-title"
      onClick={() => {
        stopCamera();
        onClose();
      }}
    >
      <div
        className={`relative w-full max-w-5xl max-h-[94vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${theme.panel}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className={`flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b ${theme.border}`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
              {mode === 'camera' ? <Camera className="w-5 h-5" /> : <ScanLine className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h3 id="id-scanner-title" className={`text-base sm:text-lg font-bold truncate ${theme.text}`}>
                {mode === 'camera'
                  ? 'Cámara en vivo — Capturar identificación'
                  : 'Visor y lector de identificación oficial'}
              </h3>
              <p className={`text-xs truncate ${theme.muted}`}>
                {mode === 'camera'
                  ? 'Alinee la credencial (INE, pasaporte o licencia) dentro del marco'
                  : 'Rote, recorte o mejore el contraste y pulse Re-escanear si algún dato faltó'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className={`p-2 rounded-lg ${theme.muted} hover:bg-slate-500/10`}
            aria-label="Cerrar visor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo */}
        {mode === 'camera' ? (
          <div className="flex-1 flex flex-col bg-slate-950 relative min-h-[380px] sm:min-h-[480px] overflow-hidden">
            {cameraError ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-white gap-3">
                <Camera className="w-12 h-12 text-amber-400 opacity-80" />
                <p className="max-w-md text-sm font-medium text-slate-200">{cameraError}</p>
                {activeFile && (
                  <button
                    type="button"
                    onClick={() => setMode('viewer')}
                    className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold min-h-[40px]"
                  >
                    Volver al visor de archivo
                  </button>
                )}
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className="w-full h-full object-cover min-h-[360px] max-h-[65vh]"
                />
                {/* Overlay de marco guía estándar ID-1 */}
                <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-4">
                  <div
                    ref={guideBoxRef}
                    className="w-[88%] max-w-[460px] aspect-[1.586/1] rounded-2xl border-2 border-teal-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.58)] relative"
                  >
                    <span className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap px-3 py-0.5 rounded-full bg-slate-900/90 text-teal-300 text-[11px] font-bold tracking-wide">
                      Encuadre el frente de la credencial aquí
                    </span>
                    <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-teal-300 rounded-tl-xl" />
                    <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-teal-300 rounded-tr-xl" />
                    <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-teal-300 rounded-bl-xl" />
                    <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-teal-300 rounded-br-xl" />
                  </div>
                </div>
              </>
            )}

            <div className="p-4 bg-slate-900/95 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {hasMultipleCameras && (
                  <button
                    type="button"
                    onClick={() =>
                      setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))
                    }
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold min-h-[40px]"
                  >
                    <SwitchCamera className="w-4 h-4" />
                    Cambiar cámara
                  </button>
                )}
                {activeFile && (
                  <button
                    type="button"
                    onClick={() => setMode('viewer')}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold min-h-[40px]"
                  >
                    Ver imagen actual
                  </button>
                )}
              </div>

              {!cameraError && (
                <button
                  type="button"
                  onClick={() => void handleCaptureFromCamera()}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-bold min-h-[44px] shadow-lg"
                >
                  <Camera className="w-4 h-4" />
                  Capturar y leer datos
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-[1.35fr_1fr]">
            {/* Columna izquierda: Visor gráfico + Controles */}
            <div className={`flex flex-col border-b lg:border-b-0 lg:border-r ${theme.border}`}>
              {/* Barra de herramientas */}
              <div className={`flex flex-wrap items-center gap-1.5 px-3 py-2.5 border-b ${theme.border} ${theme.panelAlt}`}>
                <button
                  type="button"
                  onClick={() => {
                    const next = ((rotationDeg + 270) % 360) as 0 | 90 | 180 | 270;
                    setRotationDeg(next);
                    setCropRect(null);
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold min-h-[36px] ${theme.border} ${theme.text} hover:bg-slate-500/10`}
                  title="Rotar 90° a la izquierda"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  -90°
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = ((rotationDeg + 90) % 360) as 0 | 90 | 180 | 270;
                    setRotationDeg(next);
                    setCropRect(null);
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold min-h-[36px] ${theme.border} ${theme.text} hover:bg-slate-500/10`}
                  title="Rotar 90° a la derecha"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  +90°
                </button>

                <div className="flex items-center gap-1 ml-1">
                  <SlidersHorizontal className={`w-3.5 h-3.5 ${theme.muted}`} />
                  <select
                    aria-label="Filtro de lectura OCR"
                    value={filterMode}
                    onChange={(e) => setFilterMode(e.target.value as VisualFilter)}
                    className={`rounded-lg border px-2 py-1 text-xs font-semibold min-h-[36px] ${theme.input}`}
                  >
                    <option value="original">Vista original</option>
                    <option value="sharp">Nítido B&N</option>
                    <option value="binarize">Alto contraste</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsCropMode((v) => !v);
                    setDraftCrop(null);
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold min-h-[36px] ${
                    isCropMode
                      ? 'bg-teal-600 border-teal-600 text-white'
                      : `${theme.border} ${theme.text} hover:bg-slate-500/10`
                  }`}
                  title="Arrastre sobre la imagen para recortar el área de texto"
                >
                  <Crop className="w-3.5 h-3.5" />
                  {isCropMode ? 'Arrastre sobre la tarjeta…' : 'Recortar área'}
                </button>

                {cropRect && (
                  <button
                    type="button"
                    onClick={() => {
                      setCropRect(null);
                      if (activeFile) void runOcr(activeFile, { crop: null });
                    }}
                    className="px-2 py-1.5 rounded-lg text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline min-h-[36px]"
                  >
                    Restablecer recorte
                  </button>
                )}

                <div className="flex items-center gap-1 ml-auto">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                    className={`p-1.5 rounded-lg border min-h-[34px] ${theme.border} ${theme.text}`}
                    aria-label="Reducir zoom"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className={`text-xs font-mono w-10 text-center ${theme.muted}`}>
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                    className={`p-1.5 rounded-lg border min-h-[34px] ${theme.border} ${theme.text}`}
                    aria-label="Aumentar zoom"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {pageCount > 1 && (
                <div className={`flex items-center justify-between px-3 py-1.5 text-xs border-b ${theme.border}`}>
                  <span className={theme.muted}>
                    Página {pageNumber} de {pageCount}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={pageNumber <= 1}
                      onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                      className="px-2 py-1 rounded border disabled:opacity-40"
                    >
                      Anterior
                    </button>
                    <button
                      type="button"
                      disabled={pageNumber >= pageCount}
                      onClick={() => setPageNumber((p) => Math.min(pageCount, p + 1))}
                      className="px-2 py-1 rounded border disabled:opacity-40"
                    >
                      Siguiente
                    </button>
                  </div>
                </div>
              )}

              {/* Área de visualización del canvas */}
              <div
                ref={previewWrapRef}
                className="relative flex-1 min-h-[280px] max-h-[54vh] overflow-auto bg-slate-900/95 flex items-center justify-center p-3 select-none"
              >
                <div
                  className="relative inline-block"
                  style={{
                    width: `${zoom * 100}%`,
                    maxWidth: zoom === 1 ? '100%' : 'none',
                    cursor: isCropMode ? 'crosshair' : 'default',
                    touchAction: isCropMode ? 'none' : 'auto',
                  }}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                >
                  <canvas
                    ref={previewCanvasRef}
                    className="block max-w-full max-h-[50vh] w-auto h-auto mx-auto rounded-lg shadow-lg border border-white/10"
                  />
                  {draftCrop && (
                    <div
                      className="absolute border-2 border-teal-400 bg-teal-400/20 pointer-events-none"
                      style={{
                        left: `${draftCrop.x * 100}%`,
                        top: `${draftCrop.y * 100}%`,
                        width: `${draftCrop.w * 100}%`,
                        height: `${draftCrop.h * 100}%`,
                      }}
                    />
                  )}
                </div>

                {isScanning && (
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[90%] max-w-sm rounded-xl bg-slate-950/90 border border-teal-500/40 px-4 py-2.5 text-white shadow-xl">
                    <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                      <span className="flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 text-teal-400 animate-spin" />
                        {progress.stage || 'Leyendo texto…'}
                      </span>
                      <span className="font-mono text-teal-300">{progress.pct}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-teal-500 transition-[width] duration-200"
                        style={{ width: `${Math.max(8, progress.pct)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-t ${theme.border} ${theme.panelAlt}`}>
                <button
                  type="button"
                  onClick={() => setMode('camera')}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold min-h-[38px] ${theme.border} ${theme.text} hover:bg-slate-500/10`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  Cámara en vivo
                </button>
                <button
                  type="button"
                  disabled={!activeFile || isScanning}
                  onClick={() => activeFile && void runOcr(activeFile)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold min-h-[38px] disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                  {isScanning ? 'Analizando…' : 'Re-escanear con estos ajustes'}
                </button>
              </div>
            </div>

            {/* Columna derecha: Datos extraídos editables + Texto crudo */}
            <div className="p-4 flex flex-col gap-3 overflow-y-auto max-h-[60vh]">
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-bold uppercase tracking-wider ${theme.muted}`}>
                  Datos detectados
                </span>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    hasFields
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {extracted.documentType ? `${extracted.documentType} · ` : ''}
                  {hasFields
                    ? `${Math.round(Math.min(1, extracted.confidence || 0.5) * 100)}% lectura`
                    : 'Pendiente / Revisar'}
                </span>
              </div>

              {scanError && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                  {scanError}
                </div>
              )}

              <div className="space-y-2.5">
                <div>
                  <label className={`block text-[11px] font-bold uppercase ${theme.muted}`}>
                    Nombre completo
                  </label>
                  <input
                    type="text"
                    value={extracted.nombre || ''}
                    onChange={(e) =>
                      setExtracted((prev) => ({
                        ...prev,
                        nombre: e.target.value,
                        primerNombre: undefined,
                        segundoNombre: undefined,
                        apellidoPaterno: undefined,
                        apellidoMaterno: undefined,
                      }))
                    }
                    className={`mt-1 block w-full rounded-lg border px-2.5 py-2 text-sm min-h-[38px] ${theme.input}`}
                    placeholder="Nombre y apellidos"
                  />
                </div>

                <div>
                  <label className={`block text-[11px] font-bold uppercase ${theme.muted}`}>
                    CURP
                  </label>
                  <input
                    type="text"
                    maxLength={18}
                    value={extracted.curp || ''}
                    onChange={(e) => {
                      const nextCurp = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                      const curpParsed = nextCurp.length === 18 ? parseCurpData(nextCurp) : {};
                      setExtracted((prev) => ({
                        ...prev,
                        curp: nextCurp,
                        ...(curpParsed.fechaNacimiento ? { fechaNacimiento: curpParsed.fechaNacimiento } : {}),
                        ...(curpParsed.edad !== undefined ? { edad: curpParsed.edad } : {}),
                        ...(curpParsed.sexo ? { sexo: curpParsed.sexo } : {}),
                        ...(curpParsed.entidad ? { entidad: curpParsed.entidad } : {}),
                      }));
                    }}
                    className={`mt-1 block w-full rounded-lg border px-2.5 py-2 text-sm font-mono uppercase min-h-[38px] ${theme.input}`}
                    placeholder="18 caracteres"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className={`block text-[11px] font-bold uppercase ${theme.muted}`}>
                      Fecha nacimiento
                    </label>
                    <input
                      type="date"
                      value={extracted.fechaNacimiento || ''}
                      onChange={(e) =>
                        setExtracted((prev) => ({ ...prev, fechaNacimiento: e.target.value }))
                      }
                      className={`mt-1 block w-full rounded-lg border px-2.5 py-2 text-sm min-h-[38px] ${theme.input}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-[11px] font-bold uppercase ${theme.muted}`}>
                      Sexo
                    </label>
                    <select
                      value={extracted.sexo || ''}
                      onChange={(e) =>
                        setExtracted((prev) => ({
                          ...prev,
                          sexo: (e.target.value as 'M' | 'F' | '') || undefined,
                        }))
                      }
                      className={`mt-1 block w-full rounded-lg border px-2.5 py-2 text-sm min-h-[38px] ${theme.input}`}
                    >
                      <option value="">—</option>
                      <option value="M">Masculino</option>
                      <option value="F">Femenino</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className={`pt-2 border-t ${theme.border}`}>
                <button
                  type="button"
                  onClick={() => setShowRawText((v) => !v)}
                  className={`flex items-center gap-1.5 text-xs font-semibold ${theme.muted} hover:underline`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  {showRawText ? 'Ocultar texto OCR detectado' : 'Ver texto OCR detectado'}
                </button>
                {showRawText && (
                  <textarea
                    readOnly
                    value={extracted.rawText || '(Aún no hay texto extraído)'}
                    rows={5}
                    className={`mt-2 w-full rounded-lg border p-2 text-[11px] font-mono leading-relaxed ${theme.input}`}
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* Pie */}
        {mode === 'viewer' && (
          <div className={`flex flex-wrap items-center justify-end gap-2.5 px-4 sm:px-6 py-3 border-t ${theme.border}`}>
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 rounded-lg text-sm font-semibold min-h-[40px] ${theme.muted} hover:bg-slate-500/10`}
            >
              Cerrar
            </button>
            <button
              type="button"
              disabled={!activeFile}
              onClick={() => {
                if (activeFile) {
                  onApplyFileAndData(activeFile, {
                    ...extracted,
                    confidence: hasFields ? Math.max(0.5, extracted.confidence || 0.5) : 0,
                  });
                }
                onClose();
              }}
              className={`${theme.accent} flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-bold min-h-[40px] disabled:opacity-50`}
            >
              <Check className="w-4 h-4" />
              Aplicar datos al registro
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
