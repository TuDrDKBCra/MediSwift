import { parseIneOcrText, type ExtractedIdData } from './ineOcrParser';

type TesseractWorker = {
  recognize: (image: File | HTMLCanvasElement | string) => Promise<{ data: { text: string } }>;
};

let workerPromise: Promise<TesseractWorker> | null = null;

async function getOcrWorker(): Promise<TesseractWorker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import('tesseract.js');
      try {
        const worker = await createWorker('spa');
        return worker as TesseractWorker;
      } catch {
        const worker = await createWorker('eng');
        return worker as TesseractWorker;
      }
    })();
  }
  return workerPromise;
}

function mergeExtracted(base: ExtractedIdData, extra: ExtractedIdData): ExtractedIdData {
  return {
    nombre: extra.nombre || base.nombre,
    curp: extra.curp || base.curp,
    fechaNacimiento: extra.fechaNacimiento || base.fechaNacimiento,
    edad: extra.edad ?? base.edad,
    sexo: extra.sexo || base.sexo,
    claveElector: extra.claveElector || base.claveElector,
    entidad: extra.entidad || base.entidad,
    rawText: [base.rawText, extra.rawText].filter(Boolean).join('\n'),
    confidence: Math.min(1, (base.confidence || 0) + (extra.confidence || 0)),
  };
}

async function readQrFromImage(file: File): Promise<string> {
  const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => {
    detect: (src: ImageBitmap) => Promise<Array<{ rawValue?: string }>>;
  } }).BarcodeDetector;
  if (!Detector) return '';
  try {
    const detector = new Detector({ formats: ['qr_code', 'pdf417', 'aztec'] });
    const bitmap = await createImageBitmap(file);
    const codes = await detector.detect(bitmap);
    bitmap.close?.();
    return codes.map((c) => c.rawValue || '').filter(Boolean).join('\n');
  } catch {
    return '';
  }
}

function preprocessForOcr(img: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const maxW = 1600;
  const scale = img.width > maxW ? maxW / img.width : img.width < 700 ? 700 / img.width : 1;
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.filter = 'grayscale(1) contrast(1.35) brightness(1.05)';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function loadImage(file: File): Promise<HTMLImageElement> {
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

/**
 * Extrae nombre, CURP, fecha de nacimiento y sexo de una foto o PDF de INE.
 */
export async function extractTextFromScan(file: File): Promise<ExtractedIdData> {
  let result = parseIneOcrText(file.name);

  if (file.type === 'application/pdf') {
    result.rawText = file.name;
    if (!result.nombre && !result.curp) {
      result.confidence = 0;
    }
    return result;
  }

  if (!file.type.startsWith('image/')) {
    return result;
  }

  try {
    const qr = await readQrFromImage(file);
    if (qr) {
      result = mergeExtracted(result, parseIneOcrText(qr));
    }
  } catch {
    // QR opcional
  }

  try {
    const img = await loadImage(file);
    const canvas = preprocessForOcr(img);
    const worker = await getOcrWorker();
    const { data } = await worker.recognize(canvas);
    const parsed = parseIneOcrText(data.text || '');
    result = mergeExtracted(result, parsed);
  } catch (err) {
    console.warn('OCR de identificación:', err);
  }

  if (!result.nombre && !result.curp && !result.fechaNacimiento) {
    result.confidence = 0;
  }
  return result;
}
