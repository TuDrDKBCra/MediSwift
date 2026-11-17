import { parseIneOcrText, type ExtractedIdData } from './ineOcrParser';
import { loadPdfJs } from './pdfViewerHelper';

export interface ScanProgress {
  stage: string;
  pct: number;
}

export type OcrFilterMode = 'auto' | 'sharp' | 'binarize';

export interface CropRectNormalized {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ExtractScanOptions {
  rotationDeg?: 0 | 90 | 180 | 270;
  cropRect?: CropRectNormalized | null;
  filterMode?: OcrFilterMode;
  pageNumber?: number;
  onProgress?: (progress: ScanProgress) => void;
}

type TesseractWorkerInstance = {
  recognize: (
    image: File | HTMLCanvasElement | string,
    opts?: { rotateAuto?: boolean },
  ) => Promise<{ data: { text: string; confidence?: number } }>;
  setParameters: (params: Record<string, string>) => Promise<unknown>;
  terminate: () => Promise<unknown>;
};

let workerPromise: Promise<TesseractWorkerInstance> | null = null;
let activeProgressListener: ((progress: ScanProgress) => void) | null = null;

function mapLoggerStatus(status: string): string {
  if (status.includes('loading tesseract core')) return 'Cargando motor óptico…';
  if (status.includes('initializing tesseract')) return 'Iniciando lector OCR…';
  if (status.includes('loading language')) return 'Descargando diccionario español…';
  if (status.includes('initializing api')) return 'Preparando reconocimiento…';
  if (status.includes('recognizing text')) return 'Leyendo texto de la identificación…';
  return 'Procesando identificación…';
}

async function createConfiguredWorker(useFallbackCdn: boolean): Promise<TesseractWorkerInstance> {
  const { createWorker, OEM } = await import('tesseract.js');
  const opts = {
    workerPath: '/vendor/tesseract/worker.min.js',
    workerBlobURL: false,
    corePath: useFallbackCdn
      ? 'https://cdn.jsdelivr.net/npm/tesseract.js-core@v7.0.0'
      : '/vendor/tesseract',
    ...(useFallbackCdn ? {} : { langPath: '/vendor/tesseract/tessdata' }),
    logger: (m: { status?: string; progress?: number }) => {
      if (activeProgressListener && m?.status) {
        activeProgressListener({
          stage: mapLoggerStatus(m.status),
          pct: Math.round((m.progress || 0) * 100),
        });
      }
    },
    errorHandler: (err: unknown) => {
      console.warn('[OCR Worker]', err);
    },
  };

  const worker = await createWorker('spa', OEM.LSTM_ONLY, opts);
  await worker.setParameters({
    user_defined_dpi: '300',
    preserve_interword_spaces: '1',
  });
  return worker as unknown as TesseractWorkerInstance;
}

async function getOcrWorker(onProgress?: (p: ScanProgress) => void): Promise<TesseractWorkerInstance> {
  activeProgressListener = onProgress || null;
  if (!workerPromise) {
    workerPromise = (async () => {
      try {
        return await createConfiguredWorker(false);
      } catch (primaryErr) {
        console.warn('[OCR] Reintentando con CDN de respaldo:', primaryErr);
        try {
          return await createConfiguredWorker(true);
        } catch (fallbackErr) {
          workerPromise = null;
          throw fallbackErr;
        }
      }
    })();
  }
  try {
    return await workerPromise;
  } catch (err) {
    workerPromise = null;
    throw err;
  }
}

function resetWorker(): void {
  const p = workerPromise;
  workerPromise = null;
  if (p) {
    p.then((w) => w.terminate().catch(() => {})).catch(() => {});
  }
}

export function mergeExtractedIdData(base: ExtractedIdData, extra: ExtractedIdData): ExtractedIdData {
  return {
    nombre: base.nombre || extra.nombre,
    primerNombre: base.primerNombre || extra.primerNombre,
    segundoNombre: base.segundoNombre || extra.segundoNombre,
    apellidoPaterno: base.apellidoPaterno || extra.apellidoPaterno,
    apellidoMaterno: base.apellidoMaterno || extra.apellidoMaterno,
    curp: base.curp || extra.curp,
    fechaNacimiento: base.fechaNacimiento || extra.fechaNacimiento,
    edad: base.edad ?? extra.edad,
    sexo: base.sexo || extra.sexo,
    claveElector: base.claveElector || extra.claveElector,
    entidad: base.entidad || extra.entidad,
    documentType: base.documentType || extra.documentType,
    rawText: [base.rawText, extra.rawText].filter(Boolean).join('\n--- PASS ---\n'),
    confidence: Math.min(1, Math.max(base.confidence || 0, extra.confidence || 0) + (base.confidence && extra.confidence ? 0.1 : 0)),
  };
}

function hasAllCoreFields(d: ExtractedIdData): boolean {
  return Boolean(d.nombre && d.curp && d.fechaNacimiento && d.sexo);
}

function hasAnyCoreField(d: ExtractedIdData): boolean {
  return Boolean(d.nombre || d.curp || d.fechaNacimiento || d.claveElector);
}

async function readBarcodesFromSource(src: File | HTMLCanvasElement): Promise<string> {
  const Detector = (window as unknown as {
    BarcodeDetector?: new (opts: { formats: string[] }) => {
      detect: (src: ImageBitmap | HTMLCanvasElement) => Promise<Array<{ rawValue?: string }>>;
    };
  }).BarcodeDetector;
  if (!Detector) return '';
  try {
    const detector = new Detector({ formats: ['qr_code', 'pdf417', 'aztec'] });
    if (src instanceof HTMLCanvasElement) {
      const codes = await detector.detect(src);
      return codes.map((c) => c.rawValue || '').filter(Boolean).join('\n');
    }
    const bitmap = await createImageBitmap(src);
    const codes = await detector.detect(bitmap);
    bitmap.close?.();
    return codes.map((c) => c.rawValue || '').filter(Boolean).join('\n');
  } catch {
    return '';
  }
}

export function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo leer la imagen'));
    };
    img.src = url;
  });
}

export function rotateCanvas(src: HTMLCanvasElement, deg: 0 | 90 | 180 | 270): HTMLCanvasElement {
  if (deg === 0) return src;
  const out = document.createElement('canvas');
  const swap = deg === 90 || deg === 270;
  out.width = swap ? src.height : src.width;
  out.height = swap ? src.width : src.height;
  const ctx = out.getContext('2d');
  if (!ctx) return src;
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return out;
}

function drawCroppedScaledCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  srcW: number,
  srcH: number,
  rotationDeg: 0 | 90 | 180 | 270 = 0,
  cropRect?: CropRectNormalized | null,
  targetMinWidth = 1650,
  targetMaxWidth = 2200,
): HTMLCanvasElement {
  // Primero aplica rotación sobre base intacta para que cropRect coincida con lo que ve el usuario
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = srcW;
  baseCanvas.height = srcH;
  const baseCtx = baseCanvas.getContext('2d');
  if (!baseCtx) return baseCanvas;
  baseCtx.drawImage(source, 0, 0, srcW, srcH);

  const rotated = rotateCanvas(baseCanvas, rotationDeg);
  const rw = rotated.width;
  const rh = rotated.height;

  const cx = cropRect ? Math.max(0, Math.min(1, cropRect.x)) * rw : 0;
  const cy = cropRect ? Math.max(0, Math.min(1, cropRect.y)) * rh : 0;
  const cw = cropRect ? Math.max(20, Math.min(rw - cx, cropRect.w * rw)) : rw;
  const ch = cropRect ? Math.max(20, Math.min(rh - cy, cropRect.h * rh)) : rh;

  let scale = 1;
  if (cw < targetMinWidth) scale = targetMinWidth / cw;
  else if (cw > targetMaxWidth) scale = targetMaxWidth / cw;

  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(cw * scale));
  out.height = Math.max(1, Math.round(ch * scale));
  const outCtx = out.getContext('2d');
  if (!outCtx) return out;
  outCtx.fillStyle = '#ffffff';
  outCtx.fillRect(0, 0, out.width, out.height);
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(rotated, cx, cy, cw, ch, 0, 0, out.width, out.height);
  return out;
}

/**
 * Escala de grises con estiramiento de contraste por percentiles + enfoque suave.
 * Funciona de forma consistente incluso en iOS/Safari donde ctx.filter falla.
 */
export function buildSharpGrayscaleCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const srcCtx = src.getContext('2d', { willReadFrequently: true });
  const outCtx = out.getContext('2d');
  if (!srcCtx || !outCtx) return src;

  const imgData = srcCtx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const n = w * h;
  const gray = new Uint8ClampedArray(n);
  const hist = new Uint32Array(256);

  for (let i = 0; i < n; i++) {
    const idx = i * 4;
    const g = Math.round(0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2]);
    gray[i] = g;
    hist[g]++;
  }

  // Estiramiento por percentiles 1.5% - 98.5%
  const lowTarget = Math.floor(n * 0.015);
  const highTarget = Math.floor(n * 0.985);
  let acc = 0;
  let lo = 0;
  let hi = 255;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= lowTarget) {
      lo = v;
      break;
    }
  }
  acc = 0;
  for (let v = 255; v >= 0; v--) {
    acc += hist[v];
    if (n - acc <= highTarget) {
      hi = v;
      break;
    }
  }

  const range = Math.max(24, hi - lo);
  const stretched = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) {
    const val = ((gray[i] - lo) * 255) / range;
    stretched[i] = val < 0 ? 0 : val > 255 ? 255 : Math.round(val);
  }

  // Enfoque suave (unsharp mask 3x3) para letras pequeñas de credencial
  const outData = outCtx.createImageData(w, h);
  const od = outData.data;
  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const i = rowOff + x;
      let v = stretched[i];
      if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
        const lap =
          4 * v -
          stretched[i - 1] -
          stretched[i + 1] -
          stretched[i - w] -
          stretched[i + w];
        v = Math.max(0, Math.min(255, Math.round(v + 0.35 * lap)));
      }
      const p = i * 4;
      od[p] = v;
      od[p + 1] = v;
      od[p + 2] = v;
      od[p + 3] = 255;
    }
  }
  outCtx.putImageData(outData, 0, 0);
  return out;
}

/**
 * Binarización adaptativa local mediante imagen integral (Bradley threshold).
 * Aísla texto negro sobre fondos de seguridad INE, sombras o reflejos desiguales.
 */
export function buildAdaptiveBinarizedCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const srcCtx = src.getContext('2d', { willReadFrequently: true });
  const outCtx = out.getContext('2d');
  if (!srcCtx || !outCtx) return src;

  const imgData = srcCtx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const n = w * h;
  const gray = new Uint8Array(n);
  const integral = new Float64Array((w + 1) * (h + 1));

  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    const rowOff = y * w;
    const intRow = (y + 1) * (w + 1);
    const prevIntRow = y * (w + 1);
    for (let x = 0; x < w; x++) {
      const idx = (rowOff + x) * 4;
      const g = Math.round(0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2]);
      gray[rowOff + x] = g;
      rowSum += g;
      integral[intRow + x + 1] = integral[prevIntRow + x + 1] + rowSum;
    }
  }

  const radius = Math.max(14, Math.min(36, Math.round(w / 55)));
  const outData = outCtx.createImageData(w, h);
  const od = outData.data;

  for (let y = 0; y < h; y++) {
    const y1 = Math.max(0, y - radius);
    const y2 = Math.min(h - 1, y + radius);
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const x1 = Math.max(0, x - radius);
      const x2 = Math.min(w - 1, x + radius);
      const count = (x2 - x1 + 1) * (y2 - y1 + 1);
      const sum =
        integral[(y2 + 1) * (w + 1) + (x2 + 1)] -
        integral[y1 * (w + 1) + (x2 + 1)] -
        integral[(y2 + 1) * (w + 1) + x1] +
        integral[y1 * (w + 1) + x1];
      const localMean = sum / count;
      const val = gray[rowOff + x] < localMean * 0.87 ? 0 : 255;
      const p = (rowOff + x) * 4;
      od[p] = val;
      od[p + 1] = val;
      od[p + 2] = val;
      od[p + 3] = 255;
    }
  }
  outCtx.putImageData(outData, 0, 0);
  return out;
}

interface PdfPageLike {
  getViewport: (opts: { scale: number }) => { width: number; height: number };
  render: (opts: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }) => { promise: Promise<void> };
  getTextContent: () => Promise<{ items?: Array<{ str?: string; hasEOL?: boolean }> }>;
}

interface PdfDocumentLike {
  numPages?: number;
  getPage: (pageNumber: number) => Promise<PdfPageLike>;
}

async function renderPdfPageCanvas(pdfDoc: PdfDocumentLike, pageNum: number, targetMinWidth = 1750): Promise<{
  canvas: HTMLCanvasElement;
  textContent: string;
}> {
  const page = await pdfDoc.getPage(pageNum);
  const baseVp = page.getViewport({ scale: 1 });
  const scale = Math.max(1.8, Math.min(3.2, targetMinWidth / Math.max(1, baseVp.width)));
  const vp = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(vp.width);
  canvas.height = Math.round(vp.height);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
  }

  let textContent = '';
  try {
    const tc = await page.getTextContent();
    textContent = (tc.items || [])
      .map((item) => `${item.str || ''}${item.hasEOL ? '\n' : ' '}`)
      .join('');
  } catch {
    // Escaneo como imagen si no hay capa de texto accesible
  }

  return { canvas, textContent };
}

/**
 * Renderiza un File (imagen o página de PDF) aplicando rotación, recorte y filtro visual para el Visor.
 */
export async function renderDocumentPreviewCanvas(
  file: File,
  opts?: {
    rotationDeg?: 0 | 90 | 180 | 270;
    cropRect?: CropRectNormalized | null;
    filterMode?: 'original' | OcrFilterMode;
    pageNumber?: number;
    maxWidth?: number;
  },
): Promise<{ canvas: HTMLCanvasElement; pageCount: number }> {
  let rawCanvas: HTMLCanvasElement;
  let pageCount = 1;

  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    const pdfjs = await loadPdfJs();
    if (!pdfjs) throw new Error('No se pudo cargar el visor de PDF.');
    const buf = new Uint8Array(await file.arrayBuffer());
    const pdfDoc = await pdfjs.getDocument({ data: buf }).promise;
    pageCount = pdfDoc.numPages || 1;
    const targetPage = Math.max(1, Math.min(pageCount, opts?.pageNumber || 1));
    const rendered = await renderPdfPageCanvas(pdfDoc, targetPage, opts?.maxWidth || 1750);
    rawCanvas = rendered.canvas;
  } else {
    const img = await loadImageElement(file);
    rawCanvas = document.createElement('canvas');
    rawCanvas.width = img.width;
    rawCanvas.height = img.height;
    const ctx = rawCanvas.getContext('2d');
    ctx?.drawImage(img, 0, 0);
  }

  const maxW = opts?.maxWidth || 1800;
  const base = drawCroppedScaledCanvas(
    rawCanvas,
    rawCanvas.width,
    rawCanvas.height,
    opts?.rotationDeg || 0,
    opts?.cropRect,
    Math.min(1650, maxW),
    maxW,
  );

  if (opts?.filterMode === 'sharp') {
    return { canvas: buildSharpGrayscaleCanvas(base), pageCount };
  }
  if (opts?.filterMode === 'binarize') {
    return { canvas: buildAdaptiveBinarizedCanvas(base), pageCount };
  }
  return { canvas: base, pageCount };
}

async function runTesseractRecognize(
  worker: TesseractWorkerInstance,
  canvas: HTMLCanvasElement,
  psmMode: string,
): Promise<string> {
  const { PSM } = await import('tesseract.js');
  const resolvedPsm = psmMode === '11' ? PSM.SPARSE_TEXT : PSM.AUTO;
  await worker.setParameters({
    tessedit_pageseg_mode: resolvedPsm,
    user_defined_dpi: '300',
    preserve_interword_spaces: '1',
  });
  const { data } = await worker.recognize(canvas);
  return data?.text || '';
}

/**
 * Ejecuta extracción multipaso (Barcode/QR + Grises enfocados + Binarización adaptativa + Auto-rotación opcional)
 * sobre un canvas ya recortado/rotado al tamaño objetivo.
 */
export async function extractTextFromCanvas(
  baseCanvas: HTMLCanvasElement,
  options?: {
    filterMode?: OcrFilterMode;
    autoRotateFallback?: boolean;
    onProgress?: (p: ScanProgress) => void;
  },
): Promise<ExtractedIdData> {
  const notify = options?.onProgress;
  let result: ExtractedIdData = { confidence: 0, rawText: '' };

  try {
    notify?.({ stage: 'Buscando códigos QR / barras…', pct: 10 });
    const qr = await readBarcodesFromSource(baseCanvas);
    if (qr) {
      result = mergeExtractedIdData(result, parseIneOcrText(qr));
      if (hasAllCoreFields(result)) {
        notify?.({ stage: 'Lectura completada por código QR', pct: 100 });
        return result;
      }
    }
  } catch {
    // BarcodeDetector es opcional según navegador
  }

  let worker: TesseractWorkerInstance;
  try {
    notify?.({ stage: 'Inicializando motor de lectura óptica…', pct: 20 });
    worker = await getOcrWorker(notify);
  } catch (err) {
    resetWorker();
    console.warn('[OCR] No se pudo inicializar worker:', err);
    throw err;
  }

  try {
    // Pasada 1: Escala de grises con estiramiento de contraste + enfoque (o binarización directa si se pidió)
    const primaryMode = options?.filterMode === 'binarize' ? 'binarize' : 'sharp';
    const pass1Canvas =
      primaryMode === 'binarize'
        ? buildAdaptiveBinarizedCanvas(baseCanvas)
        : buildSharpGrayscaleCanvas(baseCanvas);

    notify?.({ stage: 'Analizando texto frontal…', pct: 45 });
    const text1 = await runTesseractRecognize(worker, pass1Canvas, '3');
    result = mergeExtractedIdData(result, parseIneOcrText(text1));

    // Pasada 2: Si falta nombre, CURP o fecha, ejecuta binarización adaptativa local + SPARSE_TEXT
    if (!hasAllCoreFields(result) && options?.filterMode !== 'sharp') {
      notify?.({ stage: 'Refinando lectura sobre textura de credencial…', pct: 75 });
      const pass2Canvas = buildAdaptiveBinarizedCanvas(baseCanvas);
      const text2 = await runTesseractRecognize(worker, pass2Canvas, '11');
      result = mergeExtractedIdData(result, parseIneOcrText(text2));
    }

    // Pasada 3: Si no extrajo nada y no se fijó rotación manual, prueba 90°, 270° y 180°
    const denseAlnum = (result.rawText || '').replace(/[^a-zA-Z0-9]/g, '').length;
    if (!hasAnyCoreField(result) && denseAlnum < 24 && options?.autoRotateFallback !== false) {
      for (const deg of [90, 270, 180] as const) {
        notify?.({ stage: `Probando orientación ${deg}°…`, pct: 88 });
        const rotated = rotateCanvas(baseCanvas, deg);
        const rotGray = buildSharpGrayscaleCanvas(rotated);
        const rotText = await runTesseractRecognize(worker, rotGray, '3');
        const rotParsed = parseIneOcrText(rotText);
        result = mergeExtractedIdData(result, rotParsed);
        if (hasAnyCoreField(result)) break;
      }
    }
  } catch (err) {
    resetWorker();
    console.warn('[OCR] Error durante reconocimiento:', err);
    throw err;
  }

  if (!hasAnyCoreField(result)) {
    result.confidence = 0;
  }

  notify?.({ stage: 'Lectura finalizada', pct: 100 });
  return result;
}

/**
 * Extrae nombre, CURP, fecha de nacimiento, sexo y entidad de una foto o PDF de identificación oficial.
 */
export async function extractTextFromScan(
  file: File,
  options?: ExtractScanOptions,
): Promise<ExtractedIdData> {
  const notify = options?.onProgress;
  let result = parseIneOcrText('');

  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    try {
      notify?.({ stage: 'Abriendo documento PDF…', pct: 15 });
      const pdfjs = await loadPdfJs();
      if (!pdfjs) throw new Error('Visor PDF no disponible.');
      const buf = new Uint8Array(await file.arrayBuffer());
      const pdfDoc = await pdfjs.getDocument({ data: buf }).promise;
      const pagesToScan = Math.min(2, pdfDoc.numPages || 1);

      for (let p = 1; p <= pagesToScan; p++) {
        if (options?.pageNumber && p !== options.pageNumber) continue;
        const { canvas, textContent } = await renderPdfPageCanvas(pdfDoc, p, 1800);
        if (textContent && textContent.trim().length > 15) {
          result = mergeExtractedIdData(result, parseIneOcrText(textContent));
        }
        if (!hasAllCoreFields(result)) {
          const transformed = drawCroppedScaledCanvas(
            canvas,
            canvas.width,
            canvas.height,
            options?.rotationDeg || 0,
            options?.cropRect,
            1650,
            2200,
          );
          const ocrPage = await extractTextFromCanvas(transformed, {
            filterMode: options?.filterMode,
            autoRotateFallback: !options?.rotationDeg,
            onProgress: notify,
          });
          result = mergeExtractedIdData(result, ocrPage);
        }
        if (hasAllCoreFields(result)) break;
      }
    } catch (err) {
      console.warn('[OCR PDF]:', err);
    }

    if (!hasAnyCoreField(result)) {
      result.confidence = 0;
    }
    return result;
  }

  if (!file.type.startsWith('image/')) {
    return result;
  }

  try {
    notify?.({ stage: 'Cargando imagen…', pct: 8 });
    const img = await loadImageElement(file);
    const scaled = drawCroppedScaledCanvas(
      img,
      img.width,
      img.height,
      options?.rotationDeg || 0,
      options?.cropRect,
      1650,
      2200,
    );
    const extracted = await extractTextFromCanvas(scaled, {
      filterMode: options?.filterMode,
      autoRotateFallback: !options?.rotationDeg && !options?.cropRect,
      onProgress: notify,
    });
    result = mergeExtractedIdData(result, extracted);
  } catch (err) {
    console.warn('OCR de identificación:', err);
  }

  if (!hasAnyCoreField(result)) {
    result.confidence = 0;
  }
  return result;
}
