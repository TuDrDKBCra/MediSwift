import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Loader2,
  X,
  ZoomIn,
  ZoomOut,
  Move,
  Contrast,
  RotateCcw,
  SunMedium,
  Download,
  Maximize2,
  Sliders,
  AlertCircle,
  FileCheck,
} from 'lucide-react';

interface DicomMetadata {
  patientName?: string;
  patientId?: string;
  modality?: string;
  studyDescription?: string;
  studyDate?: string;
  institutionName?: string;
  rows?: number;
  columns?: number;
  bitsAllocated?: number;
  windowWidth?: number;
  windowCenter?: number;
}

interface DicomViewerProps {
  url: string;
  title?: string;
  onClose: () => void;
}

type ActiveTool = 'Wwwc' | 'Pan' | 'Zoom';

export function DicomViewer({ url, title, onClose }: DicomViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<ActiveTool>('Wwwc');
  const [metadata, setMetadata] = useState<DicomMetadata | null>(null);
  const [isInverted, setIsInverted] = useState(false);
  const [decoderUsed, setDecoderUsed] = useState<'cornerstone' | 'native_dicom' | 'image' | null>(null);

  // Transformación de la vista
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  // Niveles de Ventana (Windowing)
  const [windowWidth, setWindowWidth] = useState(1000);
  const [windowCenter, setWindowCenter] = useState(500);
  const baseWindowingRef = useRef({ ww: 1000, wc: 500 });

  // Píxeles crudos almacenados para redibujado instantáneo de contraste
  const rawDataRef = useRef<{
    pixelValues: Int16Array | Uint16Array | Uint8Array;
    rows: number;
    cols: number;
    rescaleSlope: number;
    rescaleIntercept: number;
    photometricInterpretation: string;
  } | null>(null);

  // Imagen estándar en caso de no ser DICOM
  const standardImageRef = useRef<HTMLImageElement | null>(null);

  // Estado del mouse / arrastre
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const dragInitialValuesRef = useRef({
    scale: 1,
    pan: { x: 0, y: 0 },
    ww: 1000,
    wc: 500,
  });

  // Renderizar los píxeles DICOM en el canvas
  const renderDicomPixels = useCallback((ww: number, wc: number, inverted: boolean) => {
    const raw = rawDataRef.current;
    const canvas = canvasRef.current;
    if (!raw || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { rows, cols, pixelValues, rescaleSlope, rescaleIntercept, photometricInterpretation } = raw;
    if (canvas.width !== cols || canvas.height !== rows) {
      canvas.width = cols;
      canvas.height = rows;
    }

    const imgData = ctx.createImageData(cols, rows);
    const data32 = new Uint32Array(imgData.data.buffer);
    const numPixels = cols * rows;

    const safeWw = Math.max(1, ww);
    const low = wc - safeWw / 2;
    const high = wc + safeWw / 2;
    const range = high - low;

    const isMono1 = photometricInterpretation === 'MONOCHROME1';
    const invertFinal = isMono1 ? !inverted : inverted;

    for (let i = 0; i < numPixels; i++) {
      const val = pixelValues[i] * rescaleSlope + rescaleIntercept;
      let norm = Math.round(((val - low) / range) * 255);
      if (norm < 0) norm = 0;
      else if (norm > 255) norm = 255;

      if (invertFinal) {
        norm = 255 - norm;
      }

      // 0xAABBGGRR en little-endian
      data32[i] = (255 << 24) | (norm << 16) | (norm << 8) | norm;
    }

    ctx.putImageData(imgData, 0, 0);
  }, []);

  // Cargar imagen estándar (JPG / PNG / WebP)
  const loadStandardImage = useCallback(async (blobOrUrl: string | Blob) => {
    return new Promise<void>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        standardImageRef.current = img;
        const canvas = canvasRef.current;
        if (canvas) {
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0);
          }
        }
        setMetadata({
          patientName: 'IMAGENOLOGÍA',
          studyDescription: 'Estudio de Imagenología',
          modality: 'RX',
          rows: img.height,
          columns: img.width,
        });
        setDecoderUsed('image');
        setLoading(false);
        resolve();
      };
      img.onerror = () => {
        reject(new Error('No se pudo cargar como imagen estándar'));
      };
      img.src = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
    });
  }, []);

  // Decodificador DICOM nativo usando dicomParser
  const loadWithNativeDicomParser = useCallback(async (arrayBuffer: ArrayBuffer) => {
    const dicomParser = (window as unknown as { dicomParser?: any }).dicomParser;
    if (!dicomParser) {
      throw new Error('El analizador dicomParser no está disponible en el entorno');
    }

    const byteArray = new Uint8Array(arrayBuffer);
    const dataSet = dicomParser.parseDicom(byteArray);

    const rows = dataSet.uint16('x00280010');
    const cols = dataSet.uint16('x00280011');
    if (!rows || !cols) {
      throw new Error('El archivo DICOM no contiene dimensiones válidas de imagen (Rows/Columns)');
    }

    const bitsAllocated = dataSet.uint16('x00280100') || 16;
    const pixelRepresentation = dataSet.uint16('x00280103') || 0;
    const rescaleIntercept = parseFloat(dataSet.string('x00281052') || '0') || 0;
    const rescaleSlope = parseFloat(dataSet.string('x00281053') || '1') || 1;
    const photometricInterpretation = dataSet.string('x00280004') || 'MONOCHROME2';

    const parsedWc = parseFloat(dataSet.string('x00281050') || '500') || 500;
    const parsedWw = parseFloat(dataSet.string('x00281051') || '1000') || 1000;

    const pixelDataElement = dataSet.elements.x7fe00010;
    if (!pixelDataElement) {
      throw new Error('El archivo DICOM no contiene elemento de Pixel Data (7FE0,0010)');
    }

    const pixelOffset = pixelDataElement.dataOffset;
    const pixelLength = pixelDataElement.length;

    let pixelValues: Int16Array | Uint16Array | Uint8Array;
    if (bitsAllocated === 16) {
      const slice = arrayBuffer.slice(pixelOffset, pixelOffset + pixelLength);
      pixelValues = pixelRepresentation === 1 ? new Int16Array(slice) : new Uint16Array(slice);
    } else {
      pixelValues = new Uint8Array(arrayBuffer, pixelOffset, pixelLength);
    }

    rawDataRef.current = {
      pixelValues,
      rows,
      cols,
      rescaleSlope,
      rescaleIntercept,
      photometricInterpretation,
    };

    const meta: DicomMetadata = {
      patientName: dataSet.string('x00100010') || 'PACIENTE REGISTRADO',
      patientId: dataSet.string('x00100020') || 'MDC-DICOM',
      modality: dataSet.string('x00080060') || 'CR',
      studyDescription: dataSet.string('x00081030') || 'Estudio Radiológico',
      studyDate: dataSet.string('x00080020') || '',
      institutionName: dataSet.string('x00080080') || 'MÉDICA DE LA CIUDAD',
      rows,
      columns: cols,
      bitsAllocated,
      windowWidth: parsedWw,
      windowCenter: parsedWc,
    };

    setMetadata(meta);
    setWindowWidth(parsedWw);
    setWindowCenter(parsedWc);
    baseWindowingRef.current = { ww: parsedWw, wc: parsedWc };

    renderDicomPixels(parsedWw, parsedWc, false);
    setDecoderUsed('native_dicom');
    setLoading(false);
  }, [renderDicomPixels]);

  // Carga e inicialización principal
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setScale(1);
    setPan({ x: 0, y: 0 });
    setIsInverted(false);
    rawDataRef.current = null;
    standardImageRef.current = null;

    const loadStudy = async () => {
      try {
        // 1. Obtener bytes del archivo (soporta blob:, http:, https:, data:)
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`Error de red al descargar el estudio (${response.status})`);
        }
        const buffer = await response.arrayBuffer();
        if (!active) return;

        // Comprobar si tiene cabecera DICOM "DICM" en el offset 128
        const bytes = new Uint8Array(buffer);
        const isDicom =
          bytes.length > 132 &&
          bytes[128] === 0x44 && // 'D'
          bytes[129] === 0x49 && // 'I'
          bytes[130] === 0x43 && // 'C'
          bytes[131] === 0x4d;   // 'M'

        if (isDicom) {
          // Es un archivo DICOM genuino
          await loadWithNativeDicomParser(buffer);
        } else {
          // Verificar si es imagen rasterizada (JPEG, PNG, WebP)
          const isJpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
          const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
          const isWebp = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;

          if (isJpg || isPng || isWebp || /\.jpe?g|\.png|\.webp/i.test(url)) {
            const blob = new Blob([buffer], { type: isPng ? 'image/png' : isWebp ? 'image/webp' : 'image/jpeg' });
            await loadStandardImage(blob);
          } else {
            // Intentar dicomParser directo por si carece de preámbulo de 128 bytes (Implicit VR Headerless)
            try {
              await loadWithNativeDicomParser(buffer);
            } catch {
              // Fallback a imagen estándar
              const blob = new Blob([buffer]);
              await loadStandardImage(blob);
            }
          }
        }
      } catch (err: unknown) {
        if (!active) return;
        console.error('Error al decodificar estudio médico:', err);
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudo decodificar el estudio. El archivo puede estar dañado o no es un formato compatible.'
        );
        setLoading(false);
      }
    };

    loadStudy();

    return () => {
      active = false;
    };
  }, [url, loadWithNativeDicomParser, loadStandardImage]);

  // Manejo de herramientas y ratón
  const handleMouseDown = (e: React.MouseEvent) => {
    if (loading || error) return;
    isDraggingRef.current = true;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    dragInitialValuesRef.current = {
      scale,
      pan: { ...pan },
      ww: windowWidth,
      wc: windowCenter,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current) return;

    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    const init = dragInitialValuesRef.current;

    if (activeTool === 'Pan') {
      setPan({
        x: init.pan.x + dx,
        y: init.pan.y + dy,
      });
    } else if (activeTool === 'Zoom') {
      // Arrastrar hacia arriba amplía, hacia abajo reduce
      const factor = 1 - dy * 0.01;
      const nextScale = Math.max(0.1, Math.min(10, init.scale * factor));
      setScale(nextScale);
    } else if (activeTool === 'Wwwc') {
      // dx modifica Window Width (contraste)
      // dy modifica Window Center (brillo)
      const nextWw = Math.max(1, Math.round(init.ww + dx * 2));
      const nextWc = Math.round(init.wc - dy * 2);
      setWindowWidth(nextWw);
      setWindowCenter(nextWc);

      if (rawDataRef.current) {
        renderDicomPixels(nextWw, nextWc, isInverted);
      }
    }
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  // Zoom con la rueda del ratón
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (loading || error) return;
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    setScale((prev) => Math.max(0.1, Math.min(10, prev * factor)));
  };

  // Gestos táctiles para tablets y móviles (Pinch-to-zoom, Pan y Ventana W/L)
  const touchStartDistRef = useRef<number | null>(null);
  const touchStartScaleRef = useRef<number>(1);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (loading || error) return;
    if (e.touches.length === 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      touchStartDistRef.current = dist;
      touchStartScaleRef.current = scale;
      isDraggingRef.current = false;
    } else if (e.touches.length === 1) {
      touchStartDistRef.current = null;
      isDraggingRef.current = true;
      dragStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      dragInitialValuesRef.current = {
        scale,
        pan: { ...pan },
        ww: windowWidth,
        wc: windowCenter,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (loading || error) return;
    if (e.touches.length === 2 && touchStartDistRef.current != null) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const currentDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const factor = currentDist / touchStartDistRef.current;
      const nextScale = Math.max(0.1, Math.min(10, touchStartScaleRef.current * factor));
      setScale(nextScale);
    } else if (e.touches.length === 1 && isDraggingRef.current) {
      const t = e.touches[0];
      const dx = t.clientX - dragStartRef.current.x;
      const dy = t.clientY - dragStartRef.current.y;
      const init = dragInitialValuesRef.current;

      if (activeTool === 'Pan') {
        setPan({ x: init.pan.x + dx, y: init.pan.y + dy });
      } else if (activeTool === 'Zoom') {
        const factor = 1 - dy * 0.01;
        setScale(Math.max(0.1, Math.min(10, init.scale * factor)));
      } else if (activeTool === 'Wwwc') {
        const nextWw = Math.max(1, Math.round(init.ww + dx * 2));
        const nextWc = Math.round(init.wc - dy * 2);
        setWindowWidth(nextWw);
        setWindowCenter(nextWc);
        if (rawDataRef.current) {
          renderDicomPixels(nextWw, nextWc, isInverted);
        }
      }
    }
  };

  const handleTouchEnd = () => {
    isDraggingRef.current = false;
    touchStartDistRef.current = null;
  };

  // Alternar inversión
  const handleToggleInvert = () => {
    const next = !isInverted;
    setIsInverted(next);
    if (rawDataRef.current) {
      renderDicomPixels(windowWidth, windowCenter, next);
    }
  };

  // Resetear vista
  const handleReset = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
    setIsInverted(false);
    const base = baseWindowingRef.current;
    setWindowWidth(base.ww);
    setWindowCenter(base.wc);
    if (rawDataRef.current) {
      renderDicomPixels(base.ww, base.wc, false);
    }
  };

  // Ajustar a pantalla (Fit)
  const handleFit = () => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || !canvas.width || !canvas.height) return;

    const contW = container.clientWidth - 40;
    const contH = container.clientHeight - 40;
    const scaleW = contW / canvas.width;
    const scaleH = contH / canvas.height;
    const fitScale = Math.min(scaleW, scaleH, 1.5);

    setScale(Math.max(0.2, fitScale));
    setPan({ x: 0, y: 0 });
  };

  // Descargar archivo original
  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = url;
    a.download = `estudio_${metadata?.patientId || 'dicom'}.dcm`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/95 flex flex-col backdrop-blur-md select-none font-sans text-slate-100">
      {/* Barra de Herramientas Superior */}
      <header className="flex flex-wrap items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800 text-xs gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-400 animate-pulse" />
            <h2 className="font-bold text-sm tracking-wide text-white uppercase">
              {title || 'Visor Radiológico (PACS/DICOM)'}
            </h2>
          </div>
          {decoderUsed && (
            <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px] text-teal-300 font-mono flex items-center gap-1">
              <FileCheck className="w-3 h-3 text-teal-400" />
              {decoderUsed === 'native_dicom'
                ? 'DICOM Nativo 16-bit'
                : decoderUsed === 'image'
                ? 'Imagen Médica'
                : 'Cornerstone WADO'}
            </span>
          )}
        </div>

        {/* Botones de herramientas */}
        <div className="flex items-center gap-1.5 bg-slate-800/80 p-1 rounded-xl border border-slate-700">
          <button
            type="button"
            onClick={() => setActiveTool('Wwwc')}
            className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
              activeTool === 'Wwwc'
                ? 'bg-teal-500 text-slate-950 font-bold shadow-sm'
                : 'text-slate-300 hover:bg-slate-700/80 hover:text-white'
            }`}
            title="Ajustar Ventana: Contraste y Brillo (Arrastra vertical u horizontal)"
          >
            <Contrast className="w-3.5 h-3.5" />
            <span>Ventana / Brillo</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTool('Pan')}
            className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
              activeTool === 'Pan'
                ? 'bg-teal-500 text-slate-950 font-bold shadow-sm'
                : 'text-slate-300 hover:bg-slate-700/80 hover:text-white'
            }`}
            title="Mover placa en el lienzo"
          >
            <Move className="w-3.5 h-3.5" />
            <span>Mover</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTool('Zoom')}
            className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
              activeTool === 'Zoom'
                ? 'bg-teal-500 text-slate-950 font-bold shadow-sm'
                : 'text-slate-300 hover:bg-slate-700/80 hover:text-white'
            }`}
            title="Zoom interactivo (Arrastra o rueda del ratón)"
          >
            <ZoomIn className="w-3.5 h-3.5" />
            <span>Zoom</span>
          </button>

          <div className="w-px h-5 bg-slate-700 mx-1" />

          <button
            type="button"
            onClick={handleToggleInvert}
            className={`px-2.5 py-1.5 rounded-lg transition flex items-center gap-1 text-xs cursor-pointer ${
              isInverted
                ? 'bg-amber-400 text-slate-950 font-bold'
                : 'text-slate-300 hover:bg-slate-700/80 hover:text-white'
            }`}
            title="Invertir escala de grises (Positivo ⇄ Negativo)"
          >
            <SunMedium className="w-3.5 h-3.5" />
            <span>{isInverted ? 'Positivo' : 'Invertir'}</span>
          </button>

          <button
            type="button"
            onClick={handleFit}
            className="px-2.5 py-1.5 rounded-lg text-slate-300 hover:bg-slate-700/80 hover:text-white transition flex items-center gap-1 text-xs cursor-pointer"
            title="Ajustar imagen al tamaño de la pantalla"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Ajustar</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="px-2.5 py-1.5 rounded-lg text-slate-300 hover:bg-slate-700/80 hover:text-white transition flex items-center gap-1 text-xs cursor-pointer"
            title="Restablecer posición, zoom y niveles originales"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restablecer</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="px-2.5 py-1.5 rounded-lg text-slate-300 hover:bg-slate-700/80 hover:text-white transition flex items-center gap-1 text-xs cursor-pointer"
            title="Descargar archivo original del estudio"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar</span>
          </button>
        </div>

        {/* Botón cerrar */}
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-red-950/80 text-slate-400 hover:text-red-400 transition cursor-pointer"
          title="Cerrar visor"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Área Principal del Visor */}
      <div
        ref={containerRef}
        className="flex-1 relative overflow-hidden bg-black flex items-center justify-center cursor-crosshair touch-none select-none"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* Loading Spinner */}
        {loading && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 text-white">
            <Loader2 className="w-12 h-12 animate-spin text-teal-400 mb-4" />
            <p className="font-semibold text-sm tracking-wide">Decodificando estudio radiológico...</p>
            <p className="text-xs text-slate-400 mt-1">Cargando matriz de imagen médica y metadatos DICOM</p>
          </div>
        )}

        {/* Error Box */}
        {error && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/90 p-4">
            <div className="bg-red-950/90 border border-red-700/80 rounded-2xl p-6 max-w-md w-full text-center space-y-4 shadow-2xl">
              <div className="w-12 h-12 rounded-full bg-red-900/50 flex items-center justify-center mx-auto text-red-300">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-white text-base">Error al Cargar Imagenología</h3>
                <p className="text-xs text-red-200 mt-1">{error}</p>
              </div>
              <div className="flex gap-2 justify-center pt-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-xs font-semibold rounded-lg text-white"
                >
                  Descargar Archivo Crudo
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-red-700 hover:bg-red-600 text-xs font-semibold rounded-lg text-white"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Lienzo Canvas con Transformación */}
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            transformOrigin: 'center center',
            transition: isDraggingRef.current ? 'none' : 'transform 0.08s ease-out',
            filter:
              decoderUsed === 'image'
                ? `contrast(${Math.max(0.2, (windowWidth / 1000) * 100)}%) brightness(${Math.max(0.1, (windowCenter / 500) * 100)}%) ${isInverted ? 'invert(1)' : ''}`
                : undefined,
          }}
          className="shadow-2xl ring-1 ring-white/10"
        >
          <canvas ref={canvasRef} className="block max-w-none" />
        </div>

        {/* Overlay Clínico Esquina Superior Izquierda */}
        {metadata && !loading && !error && (
          <div className="absolute top-4 left-4 z-10 pointer-events-none text-xs text-teal-300 font-mono leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] bg-black/40 p-2.5 rounded-lg border border-teal-500/20 backdrop-blur-sm space-y-0.5">
            <p className="font-bold text-white text-sm">{metadata.patientName || 'PACIENTE REGISTRADO'}</p>
            <p>ID: {metadata.patientId || 'SIN ID'}</p>
            <p>Mod: <span className="font-bold text-teal-400">{metadata.modality || 'CR'}</span> · {metadata.studyDescription || 'Estudio'}</p>
            {metadata.studyDate && <p>Fecha: {metadata.studyDate}</p>}
          </div>
        )}

        {/* Overlay Clínico Esquina Superior Derecha */}
        {metadata && !loading && !error && (
          <div className="absolute top-4 right-4 z-10 pointer-events-none text-right text-xs text-teal-300 font-mono leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] bg-black/40 p-2.5 rounded-lg border border-teal-500/20 backdrop-blur-sm space-y-0.5">
            <p className="font-bold text-white">{metadata.institutionName || 'MÉDICA DE LA CIUDAD'}</p>
            <p className="text-[11px] text-slate-300">HIS Urgencias · PACS Integrado</p>
            <p className="text-[11px] text-teal-400">{metadata.columns || 0} × {metadata.rows || 0} px</p>
          </div>
        )}

        {/* Overlay Clínico Esquina Inferior Izquierda */}
        {!loading && !error && (
          <div className="absolute bottom-4 left-4 z-10 pointer-events-none text-xs text-slate-300 font-mono leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] bg-black/40 p-2 rounded-lg border border-white/10 backdrop-blur-sm">
            <p>Zoom: <span className="text-white font-bold">{Math.round(scale * 100)}%</span></p>
            <p>Invertido: <span className="text-white">{isInverted ? 'Sí' : 'No'}</span></p>
          </div>
        )}

        {/* Overlay Clínico Esquina Inferior Derecha (WW / WC) */}
        {!loading && !error && (
          <div className="absolute bottom-4 right-4 z-10 pointer-events-none text-right text-xs text-slate-300 font-mono leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] bg-black/40 p-2 rounded-lg border border-white/10 backdrop-blur-sm">
            <p>WW: <span className="text-teal-300 font-bold">{windowWidth}</span> (Ancho)</p>
            <p>WC: <span className="text-teal-300 font-bold">{windowCenter}</span> (Nivel)</p>
          </div>
        )}

        {/* Leyenda de Referencia Intrahospitalaria */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 pointer-events-none text-center hidden sm:block">
          <span className="text-[10px] tracking-wider uppercase font-mono px-3 py-1 rounded-full bg-black/60 border border-white/10 text-slate-400 backdrop-blur-xs">
            Visor Clínico de Referencia Intrahospitalaria · No Diagnóstico Primario
          </span>
        </div>
      </div>
    </div>
  );
}
