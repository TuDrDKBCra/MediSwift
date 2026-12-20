import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Loader2,
  AlertCircle,
  FileUp,
  ExternalLink,
  BookOpen,
  Layers,
} from 'lucide-react';
import type { Patient } from '../../types';
import { OverlayPortal } from '../ui/OverlayPortal';
import { PacsTopBar } from './PacsTopBar';
import type { PacsTab } from './pacsPresets';
import { PacsFloatingDock } from './PacsFloatingDock';
import { PacsStudyTab } from './PacsStudyTab';
import { PacsReportTab } from './PacsReportTab';

// ============================================================================
// TIPOS Y MODELO DE DATOS
// ============================================================================

export interface DicomMetadata {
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
  pixelSpacing?: [number, number];
}

export interface DicomSlice {
  image: HTMLImageElement;
  pixelValues?: Int16Array | Uint16Array | Uint8Array;
  rows: number;
  cols: number;
  rescaleSlope: number;
  rescaleIntercept: number;
  photometricInterpretation: string;
  sliceIndex: number;
  instanceNumber?: number;
  sliceLocation?: number;
  sopInstanceUid?: string;
  title?: string;
  pixelSpacing?: [number, number];
  minVal?: number;
  maxVal?: number;
  defaultWw?: number;
  defaultWc?: number;
}

export interface DicomViewerProps {
  url?: string;
  title?: string;
  patient?: Patient;
  onClose: () => void;
  onTransferReport?: (report: { hallazgos: string; conclusion: string }) => void;
  studyInstanceUid?: string;
  orthancId?: string;
  initialMode?: 'integrated' | 'stone';
}

type ActiveTool = 'wl' | 'pan' | 'zoom' | 'magnify' | 'ruler' | 'ctr';
type ViewMode = 'dual' | 'single';

interface LineCoords {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface CtrLines {
  cardiac: LineCoords | null;
  thoracic: LineCoords | null;
  step: number; // 0: inactivo, 1: midiendo cardiaco, 2: midiendo torácico
}

interface AtlasEntry {
  key: string;
  title: string;
  license: string;
  author: string;
  imgUrl: string;
  sourcePage: string;
  criteria: string[];
  roiOverlay?: (ctx: CanvasRenderingContext2D) => void;
  pubmed: string;
  radiopaedia: string;
}

// URL base con soporte CORS libre (Wikimedia Commons)
const BASE_OPEN_CXR_URL = 'https://upload.wikimedia.org/wikipedia/commons/c/c8/Chest_Xray_PA_3-8-2010.png';

// ============================================================================
// BASE DE DATOS DEL ATLAS DE REFERENCIA (LICENCIA ABIERTA)
// ============================================================================

function drawROIBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, label: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(x, y, w, h);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(4, 7, 13, 0.85)';
  const textWidth = ctx.measureText(label).width;
  ctx.fillRect(x, y - 20, textWidth + 14, 18);
  ctx.fillStyle = color;
  ctx.font = 'bold 11px Consolas, monospace';
  ctx.fillText(label, x + 6, y - 7);
  ctx.restore();
}

function drawROILine(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, label: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const textWidth = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(4, 7, 13, 0.85)';
  ctx.fillRect(mx - textWidth / 2 - 6, my - 18, textWidth + 12, 18);
  ctx.fillStyle = color;
  ctx.font = 'bold 11px Consolas, monospace';
  ctx.fillText(label, mx - textWidth / 2, my - 5);
  ctx.restore();
}

const OPEN_ATLAS_DB: Record<string, AtlasEntry> = {
  normal: {
    key: 'normal',
    title: 'Tórax PA Normal',
    license: 'CC0 1.0 Dominio Público',
    author: 'Stillwaterising (Wikimedia Commons)',
    imgUrl: BASE_OPEN_CXR_URL,
    sourcePage: 'https://commons.wikimedia.org/wiki/File:Chest_Xray_PA_3-8-2010.png',
    criteria: [
      'Radiografía PA de adulto sano con inspiración adecuada (10 arcos costales posteriores visibles).',
      'Columna aérea traqueal central radiolúcida; botón aórtico izquierdo bien delimitado.',
      'Trama broncovascular de distribución y calibre cónico decreciente; ángulos costofrénicos agudos y libres.',
      'Índice Cardiotorácico (ICT): Menor o igual a 0.50 en proyección posteroanterior estricta.',
    ],
    roiOverlay: (ctx) => {
      drawROIBox(ctx, 292, 95, 65, 115, '#00d2ff', 'A: Tráquea central');
      drawROIBox(ctx, 130, 445, 75, 75, '#10b981', 'B: Seno costofrénico libre');
      drawROILine(ctx, 235, 395, 445, 395, '#f59e0b', 'C: Silueta cardíaca (ICT < 0.50)');
    },
    pubmed: 'https://pubmed.ncbi.nlm.nih.gov/?term=chest+radiograph+systematic+interpretation',
    radiopaedia: 'https://radiopaedia.org/articles/chest-radiograph',
  },
  neumotorax: {
    key: 'neumotorax',
    title: 'Neumotórax Espontáneo / A Tensión',
    license: 'CC BY-SA 4.0 / Commons',
    author: 'Wikimedia Medical Cases',
    imgUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d7/Spontaneous_pneumothorax.jpg/800px-Spontaneous_pneumothorax.jpg',
    sourcePage: 'https://commons.wikimedia.org/wiki/Category:Pneumothorax_X-rays',
    criteria: [
      'Línea pleural visceral: Fina banda radiopaca nítida que delimita el muñón pulmonar colapsado.',
      'Ausencia de trama broncovascular periférica distal a la línea pleural visceral.',
      'Inversión fotométrica (Invertir LUT): Facilita detectar neumotórax apicales milimétricos y despegamientos laminares.',
      'Criterio BTS (British Thoracic Society): Separación interpleural mayor a 2 cm a nivel hiliar clasifica como neumotórax grande.',
    ],
    roiOverlay: (ctx) => {
      drawROIBox(ctx, 135, 135, 115, 220, '#ef4444', 'Zona de hiperclaridad (sin trama vascular)');
      drawROILine(ctx, 250, 150, 250, 340, '#00d2ff', 'Línea pleural visceral');
    },
    pubmed: 'https://pubmed.ncbi.nlm.nih.gov/?term=BTS+pleural+disease+guideline+pneumothorax',
    radiopaedia: 'https://radiopaedia.org/articles/pneumothorax',
  },
  derrame: {
    key: 'derrame',
    title: 'Derrame Pleural (Signo del Menisco)',
    license: 'CC BY-SA / Open-i',
    author: 'Wikimedia Radiology Atlas',
    imgUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cf/Pleural_effusion_with_atelectasis.jpg/800px-Pleural_effusion_with_atelectasis.jpg',
    sourcePage: 'https://commons.wikimedia.org/wiki/Category:Pleural_effusion',
    criteria: [
      'Borramiento costofrénico: Pérdida del ángulo agudo costofrénico lateral (requiere ≥ 200-300 mL de líquido libre en PA).',
      'Curva de Damoiseau (Signo del Menisco): Opacidad homogénea de concavidad superior ascendente hacia la línea axilar.',
      'Diferencial con atelectasia masiva: El derrame a tensión desplaza el mediastino al lado contralateral; la atelectasia lo retrae.',
    ],
    roiOverlay: (ctx) => {
      drawROIBox(ctx, 120, 360, 165, 155, '#f59e0b', 'Opacidad basal + Menisco cóncavo');
    },
    pubmed: 'https://pubmed.ncbi.nlm.nih.gov/?term=pleural+effusion+diagnosis+radiograph',
    radiopaedia: 'https://radiopaedia.org/articles/pleural-effusion',
  },
  neumonia: {
    key: 'neumonia',
    title: 'Consolidación Alveolar / Neumonía Lobar',
    license: 'Dominio Público / CDC',
    author: 'CDC Public Health Image Library',
    imgUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/94/Pneumonia_x-ray.jpg/800px-Pneumonia_x-ray.jpg',
    sourcePage: 'https://commons.wikimedia.org/wiki/Category:Pneumonia_X-rays',
    criteria: [
      'Opacidad acinar o lobar densa que respeta los límites anatómicos de las cisuras interlobares.',
      'Broncograma aéreo: Estructuras tubulares radiolúcidas correspondientes a bronquios permeables rodeados por alvéolos colapsados o llenos de exudado.',
      'Signo de la silueta de Felson: Si borra el contorno cardíaco derecho localiza en lóbulo medio; si no lo borra, en lóbulo inferior.',
    ],
    roiOverlay: (ctx) => {
      drawROIBox(ctx, 145, 220, 140, 140, '#ef4444', 'Consolidación lobar + Broncograma aéreo');
    },
    pubmed: 'https://pubmed.ncbi.nlm.nih.gov/?term=ATS+IDSA+community+acquired+pneumonia+guidelines',
    radiopaedia: 'https://radiopaedia.org/articles/lobar-pneumonia',
  },
  edema: {
    key: 'edema',
    title: 'Cardiomegalia y Edema Agudo Pulmonar',
    license: 'CC BY-SA 3.0',
    author: 'Wikimedia Cardiology Cases',
    imgUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/15/Cardiomegaly_chest_X-ray.jpg/800px-Cardiomegaly_chest_X-ray.jpg',
    sourcePage: 'https://commons.wikimedia.org/wiki/Category:Cardiomegaly',
    criteria: [
      'Índice Cardiotorácico > 0.50: Aumento del diámetro transverso cardíaco en proyección PA.',
      'Cefalización del flujo pulmonar: Vasos de lóbulos superiores de mayor calibre que los basales por hipertensión venocapilar.',
      'Líneas B de Kerley en bases periféricas e infiltrado alveolar perihiliar en "alas de mariposa".',
    ],
    roiOverlay: (ctx) => {
      drawROILine(ctx, 180, 410, 485, 410, '#ef4444', 'ICT aumentado (> 0.50)');
      drawROIBox(ctx, 210, 230, 230, 130, '#f59e0b', 'Congestión vascular perihiliar bilateral');
    },
    pubmed: 'https://pubmed.ncbi.nlm.nih.gov/?term=cardiogenic+pulmonary+edema+radiograph',
    radiopaedia: 'https://radiopaedia.org/articles/cardiogenic-pulmonary-oedema',
  },
  nodulo: {
    key: 'nodulo',
    title: 'Nódulo Pulmonar Solitario',
    license: 'CC0 Base + ROI Simulado',
    author: 'Guías Fleischner Society',
    imgUrl: BASE_OPEN_CXR_URL,
    sourcePage: 'https://commons.wikimedia.org/wiki/File:Chest_Xray_PA_3-8-2010.png',
    criteria: [
      'Opacidad focal redondeada u ovoidea menor o igual a 30 mm (lesiones > 30 mm se clasifican como masa pulmonar).',
      'Medición con Caliper Regla: Evaluar contorno (nódulos espiculados o lobulados presentan mayor probabilidad de malignidad).',
      'Conducta según Fleischner 2017: Nódulos sólidos < 6 mm en pacientes de bajo riesgo no requieren seguimiento tomográfico de rutina.',
    ],
    roiOverlay: (ctx) => {
      ctx.save();
      const grad = ctx.createRadialGradient(210, 230, 2, 210, 230, 14);
      grad.addColorStop(0, 'rgba(235, 240, 245, 0.92)');
      grad.addColorStop(1, 'rgba(235, 240, 245, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(210, 230, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawROIBox(ctx, 182, 202, 56, 56, '#ef4444', 'Nódulo (≤ 30 mm) · Medir con Regla');
    },
    pubmed: 'https://pubmed.ncbi.nlm.nih.gov/?term=Fleischner+Society+pulmonary+nodule+guidelines',
    radiopaedia: 'https://radiopaedia.org/articles/fleischner-society-pulmonary-nodule-recommendations',
  },
};

interface DicomDataSetLike {
  string: (tag: string) => string | undefined;
  uint16: (tag: string) => number | undefined;
  elements: {
    x7fe00010?: {
      dataOffset: number;
      length: number;
    };
  };
}

interface DicomParserLike {
  parseDicom: (bytes: Uint8Array) => DicomDataSetLike;
}

// Dibujar segmento de caliper
function drawCaliperSegment(ctx: CanvasRenderingContext2D, line: LineCoords, color: string, text: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(line.x1, line.y1);
  ctx.lineTo(line.x2, line.y2);
  ctx.stroke();

  // Topes circulares en los extremos
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(line.x1, line.y1, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(line.x2, line.y2, 4, 0, Math.PI * 2);
  ctx.fill();

  // Etiqueta flotante
  const mx = (line.x1 + line.x2) / 2;
  const my = (line.y1 + line.y2) / 2;
  ctx.font = 'bold 11px Consolas, monospace';
  const textWidth = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.fillRect(mx - textWidth / 2 - 4, my - 18, textWidth + 8, 16);
  ctx.fillStyle = color;
  ctx.fillText(text, mx - textWidth / 2, my - 6);
  ctx.restore();
}

// Lupa Radiológica 2.5x (Estilo Weasis/Cornerstone)
function drawMagnifierLens(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, mouseX: number, mouseY: number) {
  const radius = 80;
  const zoomFactor = 2.4;
  ctx.save();
  ctx.beginPath();
  ctx.arc(mouseX, mouseY, radius, 0, Math.PI * 2);
  ctx.clip();

  ctx.drawImage(
    canvas,
    mouseX - radius / zoomFactor,
    mouseY - radius / zoomFactor,
    (radius * 2) / zoomFactor,
    (radius * 2) / zoomFactor,
    mouseX - radius,
    mouseY - radius,
    radius * 2,
    radius * 2
  );

  ctx.strokeStyle = '#00d2ff';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================

export function DicomViewer({
  url,
  title,
  patient,
  onClose,
  onTransferReport,
  studyInstanceUid,
  initialMode = 'integrated',
}: DicomViewerProps) {
  // Referencias de lienzo y contenedores
  const patientCanvasRef = useRef<HTMLCanvasElement>(null);
  const refCanvasRef = useRef<HTMLCanvasElement>(null);
  const patientFileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const refFileInputRef = useRef<HTMLInputElement>(null);

  // Modo de visor (Integrado Multicorte vs Stone Web Viewer PACS)
  const [viewerMode, setViewerMode] = useState<'integrated' | 'stone'>(initialMode || 'integrated');

  // Estado de Cortes (Multicorte para Tomografía, Resonancia, Ultrasonido)
  const [slices, setSlices] = useState<DicomSlice[]>([]);
  const [currentSliceIndex, setCurrentSliceIndex] = useState(0);
  const [isPlayingCine, setIsPlayingCine] = useState(false);
  const [cineFps, setCineFps] = useState(10);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Estados de vista y herramientas
  const [viewMode, setViewMode] = useState<ViewMode>('single');
  const [activeTab, setActiveTab] = useState<PacsTab>('visor');
  const [showHud, setShowHud] = useState(true);
  const [isToolsOpen, setIsToolsOpen] = useState(false);
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const [manualMmPerPx, setManualMmPerPx] = useState<number | null>(null);
  const [activeTool, setActiveTool] = useState<ActiveTool>('wl');
  const [syncViewports, setSyncViewports] = useState(true);
  const [showROI, setShowROI] = useState(true);
  const [selectedPattern, setSelectedPattern] = useState<string>('normal');

  // Estados de carga y seguridad clínica
  const [loadingPatient, setLoadingPatient] = useState(false);
  const [loadingRef, setLoadingRef] = useState(false);
  const [patientError, setPatientError] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<DicomMetadata | null>(null);
  const [decoderUsed, setDecoderUsed] = useState<'native_dicom' | 'image' | null>(null);
  const [hasPatientStudy, setHasPatientStudy] = useState(false);
  const [isDidacticSample, setIsDidacticSample] = useState(false);

  // Transformación de la vista del paciente
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);

  // Niveles de Ventana (Windowing)
  const [windowWidth, setWindowWidth] = useState(100);
  const [windowCenter, setWindowCenter] = useState(100);
  const [isInverted, setIsInverted] = useState(false);

  // Píxeles y corte DICOM activo para renderizado offscreen con caché
  const rawDataRef = useRef<DicomSlice | null>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenCacheKeyRef = useRef<string>('');

  // Imágenes cargadas en memoria
  const patientImageRef = useRef<HTMLImageElement | null>(null);
  const refImageRef = useRef<HTMLImageElement | null>(null);

  // Estado del mouse / arrastre / mediciones
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const dragInitialValuesRef = useRef({
    scale: 1,
    pan: { x: 0, y: 0 },
    ww: 100,
    wc: 100,
  });
  const mousePosRef = useRef({ x: 0, y: 0, inside: false });

  // Calipers
  const [rulerLine, setRulerLine] = useState<LineCoords | null>(null);
  const [ctrLines, setCtrLines] = useState<CtrLines>({ cardiac: null, thoracic: null, step: 0 });
  const ctrLinesRef = useRef<CtrLines>({ cardiac: null, thoracic: null, step: 0 });
  const [calculatedIct, setCalculatedIct] = useState<string | null>(null);

  // Reporte Sistemático ABCDE
  const [obsA, setObsA] = useState('');
  const [obsB, setObsB] = useState('');
  const [obsC, setObsC] = useState('');
  const [obsD, setObsD] = useState('');
  const [obsE, setObsE] = useState('');
  const [conclusion, setConclusion] = useState('');
  const [isCopied, setIsCopied] = useState(false);

  // Gemini Vision AI
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('gemini_api_key') || '');
  const [isAnalyzingAi, setIsAnalyzingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Guardar API Key localmente
  const handleApiKeyChange = (val: string) => {
    setApiKey(val);
    localStorage.setItem('gemini_api_key', val.trim());
  };

  // ============================================================================
  // RENDERIZADO DE LIENZOS
  // ============================================================================

  const getRenderedDicomOffscreen = useCallback(
    (slice: DicomSlice): HTMLCanvasElement | null => {
      if (!slice.pixelValues || !slice.rows || !slice.cols) return null;
      const cacheKey = `${slice.sliceIndex}_${slice.sopInstanceUid || ''}_${slice.rows}x${slice.cols}_${windowWidth}_${windowCenter}_${isInverted ? 1 : 0}`;
      if (offscreenCanvasRef.current && offscreenCacheKeyRef.current === cacheKey) {
        return offscreenCanvasRef.current;
      }

      const offscreen = offscreenCanvasRef.current || document.createElement('canvas');
      if (offscreen.width !== slice.cols || offscreen.height !== slice.rows) {
        offscreen.width = slice.cols;
        offscreen.height = slice.rows;
      }
      offscreenCanvasRef.current = offscreen;

      const oCtx = offscreen.getContext('2d');
      if (!oCtx) return null;

      const { pixelValues, rows, cols, rescaleSlope, rescaleIntercept, photometricInterpretation } = slice;
      let minVal = slice.minVal;
      let maxVal = slice.maxVal;
      if (minVal === undefined || maxVal === undefined) {
        minVal = Infinity;
        maxVal = -Infinity;
        for (let i = 0; i < pixelValues.length; i++) {
          const v = pixelValues[i] * rescaleSlope + rescaleIntercept;
          if (v < minVal) minVal = v;
          if (v > maxVal) maxVal = v;
        }
        slice.minVal = minVal;
        slice.maxVal = maxVal;
      }

      const dataRange = Math.max(1, maxVal - minVal);
      const hasValidDicomWindow =
        slice.defaultWw !== undefined &&
        slice.defaultWc !== undefined &&
        slice.defaultWw > 0 &&
        slice.defaultWc >= minVal - dataRange &&
        slice.defaultWc <= maxVal + dataRange;

      const baseWidth = hasValidDicomWindow ? slice.defaultWw! : dataRange;
      const baseCenter = hasValidDicomWindow ? slice.defaultWc! : (minVal + maxVal) / 2;

      const effWidth = Math.max(1, baseWidth * (100 / Math.max(15, windowWidth)));
      const effCenter = baseCenter - ((windowCenter - 100) / 100) * (baseWidth * 0.5);
      const low = effCenter - effWidth / 2;
      const invWidth = 255 / effWidth;
      const flipIntensity = (photometricInterpretation === 'MONOCHROME1') !== isInverted;

      const imgData = oCtx.createImageData(cols, rows);
      const out = imgData.data;
      const total = Math.min(pixelValues.length, rows * cols);

      for (let i = 0; i < total; i++) {
        const val = pixelValues[i] * rescaleSlope + rescaleIntercept;
        let norm = Math.round((val - low) * invWidth);
        if (norm < 0) norm = 0;
        else if (norm > 255) norm = 255;
        if (flipIntensity) norm = 255 - norm;
        const idx = i * 4;
        out[idx] = norm;
        out[idx + 1] = norm;
        out[idx + 2] = norm;
        out[idx + 3] = 255;
      }

      oCtx.putImageData(imgData, 0, 0);
      offscreenCacheKeyRef.current = cacheKey;
      return offscreen;
    },
    [windowWidth, windowCenter, isInverted]
  );

  const renderSingleCanvas = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      canvas: HTMLCanvasElement,
      img: HTMLImageElement | null,
      isPatient: boolean
    ) => {
      ctx.save();
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Si es el lienzo de paciente y hay píxeles nativos DICOM procesados:
      if (isPatient && rawDataRef.current) {
        const slice = rawDataRef.current;
        const offscreen = getRenderedDicomOffscreen(slice);
        const source: CanvasImageSource | null = offscreen || (img && img.width > 0 ? img : null);
        const srcW = offscreen ? slice.cols : img?.width || 0;
        const srcH = offscreen ? slice.rows : img?.height || 0;

        if (source && srcW > 0 && srcH > 0) {
          ctx.translate(canvas.width / 2 + pan.x, canvas.height / 2 + pan.y);
          ctx.rotate((rotation * Math.PI) / 180);
          ctx.scale(scale, scale);

          const ratio = Math.min(canvas.width / srcW, canvas.height / srcH);
          const w = srcW * ratio;
          const h = srcH * ratio;
          ctx.drawImage(source, -w / 2, -h / 2, w, h);
        }
      } else if (img) {
        // Filtro de contraste / brillo / inversión
        if (isPatient || syncViewports) {
          const inv = isInverted ? 100 : 0;
          ctx.filter = `brightness(${windowCenter}%) contrast(${windowWidth}%) invert(${inv}%)`;
        }

        const curScale = isPatient || syncViewports ? scale : 1.0;
        const curPanX = isPatient || syncViewports ? pan.x : 0;
        const curPanY = isPatient || syncViewports ? pan.y : 0;
        const curRot = isPatient ? rotation : 0;

        ctx.translate(canvas.width / 2 + curPanX, canvas.height / 2 + curPanY);
        ctx.rotate((curRot * Math.PI) / 180);
        ctx.scale(curScale, curScale);

        const ratio = Math.min(canvas.width / img.width, canvas.height / img.height);
        const w = img.width * ratio;
        const h = img.height * ratio;
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
      }
      ctx.restore();

      // Marcadores Didácticos ROI en el Lienzo de Referencia
      if (!isPatient && showROI) {
        const item = OPEN_ATLAS_DB[selectedPattern];
        if (item?.roiOverlay) {
          item.roiOverlay(ctx);
        }
      }

      // Marcadores en el Lienzo del Paciente: Calipers y Lupa
      if (isPatient) {
        // Regla (Ruler): usa calibración manual, Pixel Spacing DICOM (0028,0030), o reporta píxeles sin calibrar
        if (rulerLine) {
          const dx = rulerLine.x2 - rulerLine.x1;
          const dy = rulerLine.y2 - rulerLine.y1;
          const distPx = Math.hypot(dx, dy);
          const spacing =
            manualMmPerPx && manualMmPerPx > 0
              ? ([manualMmPerPx, manualMmPerPx] as [number, number])
              : rawDataRef.current?.pixelSpacing || metadata?.pixelSpacing;
          const srcW = rawDataRef.current?.cols || img?.width || 0;
          const srcH = rawDataRef.current?.rows || img?.height || 0;
          let rulerLabel = `${Math.round(distPx)} px (sin calibrar)`;
          if (spacing && spacing[0] > 0 && spacing[1] > 0 && srcW > 0 && srcH > 0) {
            const fitRatio = Math.min(canvas.width / srcW, canvas.height / srcH);
            const pxPerImgPx = fitRatio * scale;
            const rotatedQuarter = Math.abs(rotation % 180) === 90;
            const colSpacingMm = rotatedQuarter ? spacing[0] : spacing[1];
            const rowSpacingMm = rotatedQuarter ? spacing[1] : spacing[0];
            const mm = Math.hypot((dx / pxPerImgPx) * colSpacingMm, (dy / pxPerImgPx) * rowSpacingMm);
            rulerLabel = `${mm.toFixed(1)} mm (${Math.round(distPx)} px)`;
          }
          drawCaliperSegment(ctx, rulerLine, '#00d2ff', rulerLabel);
        }

        // Caliper ICT (Cardíaco y Torácico)
        if (ctrLines.cardiac) {
          drawCaliperSegment(ctx, ctrLines.cardiac, '#f59e0b', 'Diámetro Cardíaco (A+B)');
        }
        if (ctrLines.thoracic) {
          drawCaliperSegment(ctx, ctrLines.thoracic, '#10b981', 'Diámetro Torácico (C)');
        }

        // Lupa Radiológica 2.5x
        if (activeTool === 'magnify' && mousePosRef.current.inside && (rawDataRef.current || img)) {
          drawMagnifierLens(ctx, canvas, mousePosRef.current.x, mousePosRef.current.y);
        }
      }
    },
    [scale, pan, rotation, windowWidth, windowCenter, isInverted, syncViewports, showROI, selectedPattern, rulerLine, ctrLines, activeTool, metadata?.pixelSpacing, manualMmPerPx, getRenderedDicomOffscreen]
  );

  const renderAll = useCallback(() => {
    if (patientCanvasRef.current) {
      const pCtx = patientCanvasRef.current.getContext('2d');
      if (pCtx) {
        renderSingleCanvas(pCtx, patientCanvasRef.current, patientImageRef.current, true);
      }
    }
    if (refCanvasRef.current && viewMode === 'dual') {
      const rCtx = refCanvasRef.current.getContext('2d');
      if (rCtx) {
        renderSingleCanvas(rCtx, refCanvasRef.current, refImageRef.current, false);
      }
    }
  }, [renderSingleCanvas, viewMode]);

  useEffect(() => {
    renderAll();
  }, [renderAll]);

  // ============================================================================
  // CARGA DE CASOS DE REFERENCIA DEL ATLAS
  // ============================================================================

  const loadReferenceCase = useCallback((patternKey: string) => {
    setSelectedPattern(patternKey);
    const item = OPEN_ATLAS_DB[patternKey] || OPEN_ATLAS_DB.normal;
    setLoadingRef(true);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      refImageRef.current = img;
      setLoadingRef(false);
      renderAll();
    };
    img.onerror = () => {
      const fallback = new Image();
      fallback.crossOrigin = 'anonymous';
      fallback.onload = () => {
        refImageRef.current = fallback;
        setLoadingRef(false);
        renderAll();
      };
      fallback.src = BASE_OPEN_CXR_URL;
    };
    img.src = item.imgUrl;
  }, [renderAll]);

  // Cargar referencia inicial de forma asíncrona tras montar
  useEffect(() => {
    let active = true;
    const item = OPEN_ATLAS_DB.normal;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active) return;
      refImageRef.current = img;
      setLoadingRef(false);
      renderAll();
    };
    img.onerror = () => {
      const fallback = new Image();
      fallback.crossOrigin = 'anonymous';
      fallback.onload = () => {
        if (!active) return;
        refImageRef.current = fallback;
        setLoadingRef(false);
        renderAll();
      };
      fallback.src = BASE_OPEN_CXR_URL;
    };
    img.src = item.imgUrl;
    return () => {
      active = false;
    };
  }, [renderAll]);

  // ============================================================================
  // DECODIFICACIÓN NATIVA DE ARCHIVOS DICOM DEL PACIENTE
  // ============================================================================

  const parseDicomPixelSpacing = (dataSet: DicomDataSetLike): [number, number] | undefined => {
    const raw = dataSet.string?.('x00280030') || dataSet.string?.('x00181164');
    if (!raw || typeof raw !== 'string') return undefined;
    const parts = raw
      .split('\\')
      .map((p: string) => parseFloat(p.trim()))
      .filter((n: number) => Number.isFinite(n) && n > 0);
    if (parts.length >= 2) return [parts[0], parts[1]];
    if (parts.length === 1) return [parts[0], parts[0]];
    return undefined;
  };

  const createSliceFromPixelData = useCallback(
    (
      pixelValues: Int16Array | Uint16Array | Uint8Array,
      rows: number,
      cols: number,
      rescaleSlope: number,
      rescaleIntercept: number,
      photometricInterpretation: string,
      sliceIndex: number,
      instanceNumber?: number,
      sliceLocation?: number,
      sopInstanceUid?: string,
      pixelSpacing?: [number, number],
      defaultWw?: number,
      defaultWc?: number
    ): Promise<DicomSlice> => {
      return new Promise((resolve) => {
        const tmpCanvas = document.createElement('canvas');
        tmpCanvas.width = cols;
        tmpCanvas.height = rows;
        const tCtx = tmpCanvas.getContext('2d');
        if (!tCtx) {
          resolve({
            image: new Image(),
            pixelValues,
            rows,
            cols,
            rescaleSlope,
            rescaleIntercept,
            photometricInterpretation,
            sliceIndex,
            instanceNumber,
            sliceLocation,
            sopInstanceUid,
            pixelSpacing,
            defaultWw,
            defaultWc,
          });
          return;
        }

        const imgData = tCtx.createImageData(cols, rows);
        let min = Infinity;
        let max = -Infinity;
        for (let i = 0; i < pixelValues.length; i++) {
          const val = pixelValues[i] * rescaleSlope + rescaleIntercept;
          if (val < min) min = val;
          if (val > max) max = val;
        }
        const range = max - min || 1;
        const isMono1 = photometricInterpretation === 'MONOCHROME1';

        for (let i = 0; i < pixelValues.length; i++) {
          const val = pixelValues[i] * rescaleSlope + rescaleIntercept;
          let norm = Math.floor(((val - min) / range) * 255);
          if (isMono1) norm = 255 - norm;
          const idx = i * 4;
          imgData.data[idx] = norm;
          imgData.data[idx + 1] = norm;
          imgData.data[idx + 2] = norm;
          imgData.data[idx + 3] = 255;
        }
        tCtx.putImageData(imgData, 0, 0);

        const dcmImg = new Image();
        dcmImg.onload = () => {
          resolve({
            image: dcmImg,
            pixelValues,
            rows,
            cols,
            rescaleSlope,
            rescaleIntercept,
            photometricInterpretation,
            sliceIndex,
            instanceNumber,
            sliceLocation,
            sopInstanceUid,
            pixelSpacing,
            minVal: min,
            maxVal: max,
            defaultWw,
            defaultWc,
          });
        };
        dcmImg.src = tmpCanvas.toDataURL();
      });
    },
    []
  );

  const loadWithNativeDicomParser = useCallback(
    async (arrayBuffer: ArrayBuffer, options?: { didactic?: boolean }) => {
      const win = window as unknown as {
        dicomParser?: DicomParserLike;
        __loadDicomLibraries?: () => Promise<void>;
      };
      if (!win.dicomParser && typeof win.__loadDicomLibraries === 'function') {
        await win.__loadDicomLibraries();
      }
      const dicomParser = win.dicomParser;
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
      const pixelSpacing = parseDicomPixelSpacing(dataSet);

      const rawWcStr = dataSet.string('x00281050');
      const rawWwStr = dataSet.string('x00281051');
      const parsedWc = rawWcStr ? parseFloat(rawWcStr.split('\\')[0]) : NaN;
      const parsedWw = rawWwStr ? parseFloat(rawWwStr.split('\\')[0]) : NaN;
      const defaultWc = Number.isFinite(parsedWc) ? parsedWc : undefined;
      const defaultWw = Number.isFinite(parsedWw) && parsedWw > 0 ? parsedWw : undefined;

      const pixelDataElement = dataSet.elements.x7fe00010;
      if (!pixelDataElement) {
        throw new Error('El archivo DICOM no contiene elemento de Pixel Data (7FE0,0010)');
      }

      const pixelOffset = pixelDataElement.dataOffset;
      const numFramesStr = dataSet.string('x00280008');
      const numberOfFrames = numFramesStr ? Math.max(1, parseInt(numFramesStr, 10)) : 1;
      const framePixelCount = rows * cols;
      const bytesPerPixel = bitsAllocated === 16 ? 2 : 1;
      const frameByteLength = framePixelCount * bytesPerPixel;

      const extractedSlices: DicomSlice[] = [];
      for (let f = 0; f < numberOfFrames; f++) {
        const fOffset = pixelOffset + f * frameByteLength;
        if (fOffset + frameByteLength > arrayBuffer.byteLength) break;
        let fPixels: Int16Array | Uint16Array | Uint8Array;
        if (bitsAllocated === 16) {
          const sliceBuf = arrayBuffer.slice(fOffset, fOffset + frameByteLength);
          fPixels = pixelRepresentation === 1 ? new Int16Array(sliceBuf) : new Uint16Array(sliceBuf);
        } else {
          fPixels = new Uint8Array(arrayBuffer, fOffset, frameByteLength);
        }

        const slice = await createSliceFromPixelData(
          fPixels,
          rows,
          cols,
          rescaleSlope,
          rescaleIntercept,
          photometricInterpretation,
          f,
          f + 1,
          undefined,
          dataSet.string('x00080018'),
          pixelSpacing,
          defaultWw,
          defaultWc
        );
        extractedSlices.push(slice);
      }

      if (extractedSlices.length === 0) {
        throw new Error('No se pudieron extraer cuadros válidos de Pixel Data del archivo DICOM.');
      }

      offscreenCacheKeyRef.current = '';
      setSlices(extractedSlices);
      setCurrentSliceIndex(0);
      patientImageRef.current = extractedSlices[0].image;
      rawDataRef.current = extractedSlices[0];

      const isDidactic = Boolean(options?.didactic);
      const modality = dataSet.string('x00080060') || (numberOfFrames > 1 ? 'CT' : 'CR');
      const meta: DicomMetadata = isDidactic
        ? {
            patientName: 'MUESTRA DIDÁCTICA (SIN DATOS DE PACIENTE)',
            patientId: 'DEMO-EDUCATIVO',
            modality,
            studyDescription: 'Placa DICOM de demostración educativa',
            studyDate: 'Demostración',
            institutionName: 'CATÁLOGO EDUCATIVO',
            rows,
            columns: cols,
            bitsAllocated,
            windowWidth: defaultWw,
            windowCenter: defaultWc,
            pixelSpacing,
          }
        : {
            patientName: dataSet.string('x00100010') || patient?.nombre || 'PACIENTE REGISTRADO',
            patientId: dataSet.string('x00100020') || patient?.folioNumero || patient?.id?.slice(0, 8) || 'ID-DICOM',
            modality,
            studyDescription: dataSet.string('x00081030') || title || (modality === 'CT' ? 'Tomografía Multicorte' : 'Estudio Radiológico'),
            studyDate: dataSet.string('x00080020') || new Date().toLocaleDateString('es-MX'),
            institutionName: dataSet.string('x00080080') || 'MEDISWIFT',
            rows,
            columns: cols,
            bitsAllocated,
            windowWidth: defaultWw,
            windowCenter: defaultWc,
            pixelSpacing,
          };

      setIsDidacticSample(isDidactic);
      setHasPatientStudy(true);
      setMetadata(meta);
      setDecoderUsed('native_dicom');
      setLoadingPatient(false);
      renderAll();
    },
    [patient, title, createSliceFromPixelData, renderAll]
  );

  const loadMultipleDicomFiles = useCallback(
    async (files: File[]) => {
      const win = window as unknown as {
        dicomParser?: DicomParserLike;
        __loadDicomLibraries?: () => Promise<void>;
      };
      if (!win.dicomParser && typeof win.__loadDicomLibraries === 'function') {
        await win.__loadDicomLibraries();
      }
      const dicomParser = win.dicomParser;
      if (!dicomParser) throw new Error('dicomParser no disponible en el navegador');

      setLoadingPatient(true);
      setPatientError(null);
      const loadedSlices: DicomSlice[] = [];
      let firstMeta: DicomMetadata | null = null;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        try {
          const buffer = await file.arrayBuffer();
          const byteArray = new Uint8Array(buffer);
          const dataSet = dicomParser.parseDicom(byteArray);
          const rows = dataSet.uint16('x00280010');
          const cols = dataSet.uint16('x00280011');
          if (!rows || !cols) continue;
          const bitsAllocated = dataSet.uint16('x00280100') || 16;
          const pixelRepresentation = dataSet.uint16('x00280103') || 0;
          const rescaleIntercept = parseFloat(dataSet.string('x00281052') || '0') || 0;
          const rescaleSlope = parseFloat(dataSet.string('x00281053') || '1') || 1;
          const photometricInterpretation = dataSet.string('x00280004') || 'MONOCHROME2';
          const pixelSpacing = parseDicomPixelSpacing(dataSet);
          const rawWcStr = dataSet.string('x00281050');
          const rawWwStr = dataSet.string('x00281051');
          const parsedWc = rawWcStr ? parseFloat(rawWcStr.split('\\')[0]) : NaN;
          const parsedWw = rawWwStr ? parseFloat(rawWwStr.split('\\')[0]) : NaN;
          const defaultWc = Number.isFinite(parsedWc) ? parsedWc : undefined;
          const defaultWw = Number.isFinite(parsedWw) && parsedWw > 0 ? parsedWw : undefined;
          const instanceNumber = parseInt(dataSet.string('x00200013') || String(i + 1), 10);
          const sliceLocation = parseFloat(dataSet.string('x00201041') || '0');
          const pixelElement = dataSet.elements.x7fe00010;
          if (!pixelElement) continue;

          let pixelValues: Int16Array | Uint16Array | Uint8Array;
          if (bitsAllocated === 16) {
            const slice = buffer.slice(pixelElement.dataOffset, pixelElement.dataOffset + pixelElement.length);
            pixelValues = pixelRepresentation === 1 ? new Int16Array(slice) : new Uint16Array(slice);
          } else {
            pixelValues = new Uint8Array(buffer, pixelElement.dataOffset, pixelElement.length);
          }

          const sliceObj = await createSliceFromPixelData(
            pixelValues,
            rows,
            cols,
            rescaleSlope,
            rescaleIntercept,
            photometricInterpretation,
            i,
            instanceNumber,
            sliceLocation,
            dataSet.string('x00080018'),
            pixelSpacing,
            defaultWw,
            defaultWc
          );
          loadedSlices.push(sliceObj);

          if (!firstMeta) {
            const modality = dataSet.string('x00080060') || 'CT';
            firstMeta = {
              patientName: dataSet.string('x00100010') || patient?.nombre || 'PACIENTE REGISTRADO',
              patientId: dataSet.string('x00100020') || patient?.folioNumero || 'ID-DICOM',
              modality,
              studyDescription: dataSet.string('x00081030') || title || (modality === 'CT' ? 'Tomografía Multicorte' : 'Serie Diagnóstica'),
              studyDate: dataSet.string('x00080020') || new Date().toLocaleDateString('es-MX'),
              institutionName: dataSet.string('x00080080') || 'MEDISWIFT',
              rows,
              columns: cols,
              bitsAllocated,
              windowWidth: defaultWw,
              windowCenter: defaultWc,
              pixelSpacing,
            };
          }
        } catch {
          // Continuar con los siguientes archivos
        }
      }

      if (loadedSlices.length === 0) {
        setLoadingPatient(false);
        throw new Error('No se encontraron imágenes DICOM válidas en los archivos seleccionados.');
      }

      loadedSlices.sort((a, b) => {
        if (a.instanceNumber !== undefined && b.instanceNumber !== undefined) {
          return a.instanceNumber - b.instanceNumber;
        }
        if (a.sliceLocation !== undefined && b.sliceLocation !== undefined) {
          return a.sliceLocation - b.sliceLocation;
        }
        return 0;
      });

      offscreenCacheKeyRef.current = '';
      setSlices(loadedSlices);
      setCurrentSliceIndex(0);
      patientImageRef.current = loadedSlices[0].image;
      rawDataRef.current = loadedSlices[0];
      if (firstMeta) setMetadata(firstMeta);
      setIsDidacticSample(false);
      setHasPatientStudy(true);
      setDecoderUsed('native_dicom');
      setLoadingPatient(false);
      renderAll();
    },
    [patient, title, createSliceFromPixelData, renderAll]
  );

  const goToSlice = useCallback((idx: number) => {
    if (idx < 0 || idx >= slices.length) return;
    setCurrentSliceIndex(idx);
    const targetSlice = slices[idx];
    if (targetSlice) {
      offscreenCacheKeyRef.current = '';
      patientImageRef.current = targetSlice.image;
      rawDataRef.current = targetSlice;
      renderAll();
    }
  }, [slices, renderAll]);

  const nextSlice = useCallback(() => {
    if (slices.length <= 1) return;
    goToSlice((currentSliceIndex + 1) % slices.length);
  }, [slices.length, currentSliceIndex, goToSlice]);

  const prevSlice = useCallback(() => {
    if (slices.length <= 1) return;
    goToSlice((currentSliceIndex - 1 + slices.length) % slices.length);
  }, [slices.length, currentSliceIndex, goToSlice]);

  // Reproducción continua de cortes (Cine Loop)
  useEffect(() => {
    if (!isPlayingCine || slices.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentSliceIndex((prev) => {
        const next = (prev + 1) % slices.length;
        const target = slices[next];
        if (target) {
          offscreenCacheKeyRef.current = '';
          patientImageRef.current = target.image;
          rawDataRef.current = target;
          renderAll();
        }
        return next;
      });
    }, 1000 / cineFps);
    return () => clearInterval(interval);
  }, [isPlayingCine, slices, cineFps, renderAll]);

  // Atajos de teclado (Escape para cerrar, flechas para cortes, espacio para cine; ignorados dentro de inputs)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
      );
      if (e.key === 'Escape') {
        if (isToolsOpen) {
          e.preventDefault();
          e.stopPropagation();
          setIsToolsOpen(false);
          return;
        }
        if (isOptionsOpen) {
          e.preventDefault();
          e.stopPropagation();
          setIsOptionsOpen(false);
          return;
        }
        if (!isEditable) {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
        return;
      }
      if (isEditable) return;

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        if (slices.length > 1) {
          e.preventDefault();
          nextSlice();
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        if (slices.length > 1) {
          e.preventDefault();
          prevSlice();
        }
      } else if (e.key === ' ' && slices.length > 1) {
        e.preventDefault();
        setIsPlayingCine((p) => !p);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, slices.length, nextSlice, prevSlice, isToolsOpen, isOptionsOpen]);

  // Cargar imagen estándar de paciente (JPEG / PNG / WebP)
  const loadStandardPatientImage = useCallback(
    async (blobOrUrl: string | Blob, options?: { didactic?: boolean }) => {
      return new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          rawDataRef.current = null;
          offscreenCacheKeyRef.current = '';
          setSlices([]);
          setCurrentSliceIndex(0);
          setIsPlayingCine(false);
          patientImageRef.current = img;

          const isDidactic = Boolean(options?.didactic);
          setIsDidacticSample(isDidactic);
          setHasPatientStudy(true);
          setMetadata(
            isDidactic
              ? {
                  patientName: 'MUESTRA DIDÁCTICA (SIN DATOS DE PACIENTE)',
                  patientId: 'DEMO-EDUCATIVO',
                  modality: 'DX',
                  studyDescription: 'Radiografía didáctica de referencia (CC0)',
                  studyDate: 'Demostración',
                  institutionName: 'CATÁLOGO EDUCATIVO',
                  rows: img.height,
                  columns: img.width,
                }
              : {
                  patientName: patient?.nombre || 'PACIENTE REGISTRADO',
                  patientId: patient?.folioNumero || patient?.id?.slice(0, 8) || 'ID-IMG',
                  modality: 'DX',
                  studyDescription: title || 'Estudio de Imagenología',
                  studyDate: new Date().toLocaleDateString('es-MX'),
                  institutionName: 'MEDISWIFT',
                  rows: img.height,
                  columns: img.width,
                }
          );
          setDecoderUsed('image');
          setLoadingPatient(false);
          renderAll();
          resolve();
        };
        img.onerror = () => {
          reject(new Error('No se pudo decodificar el archivo como imagen estándar.'));
        };
        img.src = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
      });
    },
    [patient, title, renderAll]
  );

  // Cargar muestra didáctica explícitamente bajo demanda del usuario (sin asociar datos del paciente)
  const handleLoadDidacticSample = useCallback(async () => {
    setPatientError(null);
    setLoadingPatient(true);
    try {
      const resp = await fetch('/samples/radiografia_ejemplo.dcm');
      if (resp.ok) {
        const buf = await resp.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const isDcm =
          bytes.length > 132 &&
          bytes[128] === 0x44 &&
          bytes[129] === 0x49 &&
          bytes[130] === 0x43 &&
          bytes[131] === 0x4d;
        if (isDcm) {
          await loadWithNativeDicomParser(buf, { didactic: true });
          return;
        }
      }
      await loadStandardPatientImage(BASE_OPEN_CXR_URL, { didactic: true });
    } catch {
      try {
        await loadStandardPatientImage(BASE_OPEN_CXR_URL, { didactic: true });
      } catch {
        setPatientError('No se pudo cargar la muestra didáctica.');
        setLoadingPatient(false);
      }
    }
  }, [loadWithNativeDicomParser, loadStandardPatientImage]);

  // Reiniciar estado de vista cuando cambia la URL del estudio (ajuste síncrono en render según guía React 19)
  const [prevUrl, setPrevUrl] = useState<string | undefined>(url);
  if (prevUrl !== url) {
    setPrevUrl(url);
    setPatientError(null);
    setScale(1);
    setPan({ x: 0, y: 0 });
    setRotation(0);
    setIsInverted(false);
    setWindowWidth(100);
    setWindowCenter(100);
    setRulerLine(null);
    const emptyCtr: CtrLines = { cardiac: null, thoracic: null, step: 0 };
    setCtrLines(emptyCtr);
    setCalculatedIct(null);
  }

  // Carga e inicialización principal del estudio del paciente
  useEffect(() => {
    let active = true;

    const loadStudy = async () => {
      await Promise.resolve();
      if (!active) return;
      ctrLinesRef.current = { cardiac: null, thoracic: null, step: 0 };

      if (!url) {
        // Seguridad clínica: sin archivo del paciente, mostrar estado vacío explícito (nunca imagen ajena con nombre del paciente)
        rawDataRef.current = null;
        offscreenCacheKeyRef.current = '';
        patientImageRef.current = null;
        setSlices([]);
        setCurrentSliceIndex(0);
        setIsPlayingCine(false);
        setMetadata(null);
        setDecoderUsed(null);
        setHasPatientStudy(false);
        setIsDidacticSample(false);
        setLoadingPatient(false);
        renderAll();
        return;
      }

      setLoadingPatient(true);
      try {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`Error de red al descargar el estudio (${response.status})`);
        }
        const buffer = await response.arrayBuffer();
        if (!active) return;

        // Comprobar preámbulo DICM en offset 128
        const bytes = new Uint8Array(buffer);
        const isDicom =
          bytes.length > 132 &&
          bytes[128] === 0x44 && // 'D'
          bytes[129] === 0x49 && // 'I'
          bytes[130] === 0x43 && // 'C'
          bytes[131] === 0x4d;   // 'M'

        if (isDicom) {
          await loadWithNativeDicomParser(buffer);
        } else {
          const isJpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
          const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
          const isWebp = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;

          if (isJpg || isPng || isWebp || /\.jpe?g|\.png|\.webp/i.test(url)) {
            const blob = new Blob([buffer], { type: isPng ? 'image/png' : isWebp ? 'image/webp' : 'image/jpeg' });
            await loadStandardPatientImage(blob);
          } else {
            try {
              await loadWithNativeDicomParser(buffer);
            } catch {
              const blob = new Blob([buffer]);
              await loadStandardPatientImage(blob);
            }
          }
        }
      } catch (err: unknown) {
        if (!active) return;
        console.error('Error al decodificar estudio médico:', err);
        setPatientError(
          err instanceof Error
            ? err.message
            : 'No se pudo decodificar el estudio. El archivo puede estar dañado o tener un formato incompatible.'
        );
        setLoadingPatient(false);
      }
    };

    loadStudy();

    return () => {
      active = false;
    };
  }, [url, loadWithNativeDicomParser, loadStandardPatientImage, renderAll]);

  // ============================================================================
  // INTERACCIÓN CON EL RATÓN / GESTOS TÁCTILES
  // ============================================================================

  const handlePatientMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = patientCanvasRef.current;
    if (!canvas || loadingPatient || !hasPatientStudy) return;

    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);

    isDraggingRef.current = true;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    dragInitialValuesRef.current = {
      scale,
      pan: { ...pan },
      ww: windowWidth,
      wc: windowCenter,
    };

    if (activeTool === 'ruler') {
      setRulerLine({ x1: x, y1: y, x2: x, y2: y });
    } else if (activeTool === 'ctr') {
      const currentCtr = ctrLinesRef.current;
      if (currentCtr.step === 1 || currentCtr.step === 0) {
        const nextCtr: CtrLines = {
          cardiac: { x1: x, y1: y, x2: x, y2: y },
          thoracic: null,
          step: 1,
        };
        ctrLinesRef.current = nextCtr;
        setCtrLines(nextCtr);
      } else if (currentCtr.step === 2) {
        const nextCtr: CtrLines = {
          ...currentCtr,
          thoracic: { x1: x, y1: y, x2: x, y2: y },
        };
        ctrLinesRef.current = nextCtr;
        setCtrLines(nextCtr);
      }
    }
  };

  const handlePatientMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = patientCanvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    mousePosRef.current = { x, y, inside: true };

    if (!isDraggingRef.current) {
      if (activeTool === 'magnify') {
        renderAll();
      }
      return;
    }

    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    const init = dragInitialValuesRef.current;

    if (activeTool === 'pan') {
      setPan({ x: init.pan.x + dx, y: init.pan.y + dy });
    } else if (activeTool === 'zoom') {
      const factor = 1 - dy * 0.01;
      setScale(Math.max(0.2, Math.min(8, init.scale * factor)));
    } else if (activeTool === 'wl') {
      // Arrastrar horizontal modifica contraste (Window Width)
      // Arrastrar vertical modifica brillo (Window Center)
      const nextWw = Math.max(30, Math.min(350, Math.round(init.ww + dx * 0.45)));
      const nextWc = Math.max(20, Math.min(250, Math.round(init.wc - dy * 0.45)));
      setWindowWidth(nextWw);
      setWindowCenter(nextWc);
    } else if (activeTool === 'ruler') {
      setRulerLine((prev) => (prev ? { ...prev, x2: x, y2: y } : null));
    } else if (activeTool === 'ctr') {
      const cur = ctrLinesRef.current;
      if (cur.step === 1 && cur.cardiac) {
        const nextCtr: CtrLines = { ...cur, cardiac: { ...cur.cardiac, x2: x, y2: y } };
        ctrLinesRef.current = nextCtr;
        setCtrLines(nextCtr);
      } else if (cur.step === 2 && cur.thoracic) {
        const nextCtr: CtrLines = { ...cur, thoracic: { ...cur.thoracic, x2: x, y2: y } };
        ctrLinesRef.current = nextCtr;
        setCtrLines(nextCtr);
      }
    }
    renderAll();
  };

  // Cálculo del Índice Cardiotorácico (ICT) usando coordenadas frescas sin closure obsoleto
  const calcularICT = (lines: CtrLines) => {
    if (!lines.cardiac || !lines.thoracic) return;
    const dCard = Math.hypot(lines.cardiac.x2 - lines.cardiac.x1, lines.cardiac.y2 - lines.cardiac.y1);
    const dThor = Math.hypot(lines.thoracic.x2 - lines.thoracic.x1, lines.thoracic.y2 - lines.thoracic.y1);
    if (dThor > 10) {
      const ictVal = dCard / dThor;
      const ictStr = ictVal.toFixed(2);
      const estado = ictVal > 0.5 ? 'Cardiomegalia (> 0.50)' : 'Normal (≤ 0.50)';
      setCalculatedIct(ictStr);
      setObsC(`Silueta cardíaca con ICT medido en ${ictStr} (${estado}).`);
    }
  };

  const handlePatientMouseUp = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;

    if (activeTool === 'ctr') {
      const cur = ctrLinesRef.current;
      if (cur.step === 1) {
        const nextCtr: CtrLines = { ...cur, step: 2 };
        ctrLinesRef.current = nextCtr;
        setCtrLines(nextCtr);
      } else if (cur.step === 2) {
        const nextCtr: CtrLines = { ...cur, step: 1 };
        ctrLinesRef.current = nextCtr;
        setCtrLines(nextCtr);
        calcularICT(nextCtr);
      }
    }
    renderAll();
  };

  const handlePatientMouseLeave = () => {
    isDraggingRef.current = false;
    mousePosRef.current.inside = false;
    renderAll();
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (slices.length > 1 && !e.ctrlKey) {
      if (e.deltaY > 0) {
        nextSlice();
      } else {
        prevSlice();
      }
    } else {
      const factor = e.deltaY < 0 ? 1.15 : 0.88;
      setScale((prev) => Math.max(0.2, Math.min(8, prev * factor)));
    }
  };

  // ============================================================================
  // PRESETS RADIOLÓGICOS Y CONTROLES
  // ============================================================================

  const applyPreset = (wc: number, ww: number, invert: boolean) => {
    setWindowCenter(wc);
    setWindowWidth(ww);
    setIsInverted(invert);
  };

  const handleReset = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
    setRotation(0);
    setIsInverted(false);
    setWindowWidth(100);
    setWindowCenter(100);
    setRulerLine(null);
    const emptyCtr: CtrLines = { cardiac: null, thoracic: null, step: 0 };
    ctrLinesRef.current = emptyCtr;
    setCtrLines(emptyCtr);
    setCalculatedIct(null);
  };

  const handleFit = () => {
    setScale(1.0);
    setPan({ x: 0, y: 0 });
  };

  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  // Carga local de archivo o serie del paciente
  const handleLocalPatientFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (files.length === 1) {
      const file = files[0];
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (ext === 'dcm' || ext === 'dicom' || !ext) {
        try {
          const buf = await file.arrayBuffer();
          await loadWithNativeDicomParser(buf);
          handleReset();
        } catch {
          setPatientError('No se pudo decodificar el archivo DICOM local.');
        }
      } else {
        const dataUrl = await new Promise<string>((res) => {
          const r = new FileReader();
          r.onload = () => res(r.result as string);
          r.readAsDataURL(file);
        });
        await loadStandardPatientImage(dataUrl);
        handleReset();
      }
    } else {
      try {
        await loadMultipleDicomFiles(Array.from(files));
        handleReset();
      } catch (err: unknown) {
        setPatientError(err instanceof Error ? err.message : 'Error al cargar serie de archivos.');
      }
    }
  };

  const handleLocalFolder = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      await loadMultipleDicomFiles(Array.from(files));
      handleReset();
    } catch (err: unknown) {
      setPatientError(err instanceof Error ? err.message : 'Error al cargar carpeta de tomografía.');
    }
  };

  const handleDroppedFiles = async (fileList: FileList) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    if (files.length === 1) {
      const file = files[0];
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (ext === 'dcm' || ext === 'dicom' || !ext) {
        try {
          const buf = await file.arrayBuffer();
          await loadWithNativeDicomParser(buf);
          handleReset();
        } catch {
          setPatientError('Error al decodificar archivo arrastrado.');
        }
      } else {
        const dataUrl = await new Promise<string>((res) => {
          const r = new FileReader();
          r.onload = () => res(r.result as string);
          r.readAsDataURL(file);
        });
        await loadStandardPatientImage(dataUrl);
        handleReset();
      }
    } else {
      try {
        await loadMultipleDicomFiles(files);
        handleReset();
      } catch (err: unknown) {
        setPatientError(err instanceof Error ? err.message : 'Error al cargar archivos arrastrados.');
      }
    }
  };

  // Carga local de archivo de referencia
  const handleLocalRefFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const img = new Image();
      img.onload = () => {
        refImageRef.current = img;
        renderAll();
      };
      img.src = evt.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Descargar captura del visor
  const handleDownloadCapture = () => {
    const canvas = patientCanvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `estudio_${metadata?.patientId || 'captura'}.png`;
    a.click();
  };

  // ============================================================================
  // COTEJO COMPARATIVO CON GEMINI VISION
  // ============================================================================

  const handleAnalyzeWithGemini = async () => {
    if (!hasPatientStudy) {
      setAiError('Carga primero una placa o archivo DICOM del paciente para ejecutar el cotejo con IA.');
      return;
    }
    const pCanvas = patientCanvasRef.current;
    if (!pCanvas) return;

    const keyToUse = apiKey.trim() || import.meta.env.VITE_GEMINI_API_KEY || '';
    if (!keyToUse) {
      setAiError('Ingresa tu clave de Gemini API en la casilla superior para habilitar el cotejo con IA.');
      return;
    }

    setIsAnalyzingAi(true);
    setAiError(null);

    try {
      const patientB64 = pCanvas.toDataURL('image/jpeg', 0.9).split(',')[1];
      let refB64 = '';
      if (viewMode === 'dual' && refCanvasRef.current) {
        refB64 = refCanvasRef.current.toDataURL('image/jpeg', 0.9).split(',')[1];
      } else {
        const atlasItem = OPEN_ATLAS_DB[selectedPattern] || OPEN_ATLAS_DB.normal;
        const refImg =
          refImageRef.current && refImageRef.current.complete && refImageRef.current.naturalWidth > 0
            ? refImageRef.current
            : await new Promise<HTMLImageElement>((resolve, reject) => {
                const img = new Image();
                img.crossOrigin = 'anonymous';
                img.onload = () => {
                  refImageRef.current = img;
                  resolve(img);
                };
                img.onerror = () => {
                  const fallback = new Image();
                  fallback.crossOrigin = 'anonymous';
                  fallback.onload = () => {
                    refImageRef.current = fallback;
                    resolve(fallback);
                  };
                  fallback.onerror = () => reject(new Error('No se pudo cargar la imagen de referencia del atlas.'));
                  fallback.src = BASE_OPEN_CXR_URL;
                };
                img.src = atlasItem.imgUrl;
              });

        const offRef = document.createElement('canvas');
        offRef.width = 650;
        offRef.height = 650;
        const rCtx = offRef.getContext('2d');
        if (!rCtx) throw new Error('No se pudo preparar el lienzo de referencia para IA.');
        renderSingleCanvas(rCtx, offRef, refImg, false);
        refB64 = offRef.toDataURL('image/jpeg', 0.9).split(',')[1];
      }

      const prompt = `
        Eres un médico radiólogo especialista. Te proporciono DOS estudios radiológicos:
        - IMAGEN 1: Placa radiológica en estudio del paciente.
        - IMAGEN 2: Placa radiológica de referencia con el patrón estándar: ${OPEN_ATLAS_DB[selectedPattern]?.title || 'Estándar'}.

        Compara de forma metódica y rigurosa la IMAGEN 1 contra la IMAGEN 2 siguiendo la sistemática clínica ABCDE:
        - viaAerea (A): Tráquea, carina, botón aórtico y mediastino superior.
        - pulmonesPleura (B): Campos pulmonares, parénquima, trama vascular, ángulos costofrénicos y signos pleurales.
        - siluetaCardiaca (C): Morfología cardiopericárdica, índice cardiotorácico aparente y grandes vasos.
        - marcoOseo (D): Costillas, clavículas, columna torácica y partes blandas.
        - otrosDispositivos (E): Tubos, sondas, catéteres, prótesis o artefactos técnicos.
        - impresionDiagnostica: Conclusión radiológica concluyente y diagnósticos diferenciales más probables.
      `;

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${keyToUse}`;
      const payload = {
        contents: [
          {
            parts: [
              { text: prompt },
              { inline_data: { mime_type: 'image/jpeg', data: patientB64 } },
              { inline_data: { mime_type: 'image/jpeg', data: refB64 } },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              viaAerea: { type: 'STRING' },
              pulmonesPleura: { type: 'STRING' },
              siluetaCardiaca: { type: 'STRING' },
              marcoOseo: { type: 'STRING' },
              otrosDispositivos: { type: 'STRING' },
              impresionDiagnostica: { type: 'STRING' },
            },
            required: [
              'viaAerea',
              'pulmonesPleura',
              'siluetaCardiaca',
              'marcoOseo',
              'otrosDispositivos',
              'impresionDiagnostica',
            ],
          },
        },
      };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error?.message || 'Error en la consulta a Gemini Vision API.');
      }

      const resData = await res.json();
      const parsed = JSON.parse(resData.candidates[0].content.parts[0].text);

      setObsA(parsed.viaAerea || '');
      setObsB(parsed.pulmonesPleura || '');
      setObsC(parsed.siluetaCardiaca || '');
      setObsD(parsed.marcoOseo || '');
      setObsE(parsed.otrosDispositivos || '');
      setConclusion(parsed.impresionDiagnostica || '');
    } catch (err: unknown) {
      console.error('Error al cotejar con Gemini Vision:', err);
      setAiError(err instanceof Error ? err.message : 'Error al conectar con el motor de IA.');
    } finally {
      setIsAnalyzingAi(false);
    }
  };

  // Copiar reporte al portapapeles
  const handleCopyReport = () => {
    const refTitle = OPEN_ATLAS_DB[selectedPattern]?.title || 'Estándar';
    const lines = [
      'REPORTE SISTEMÁTICO RADIOLÓGICO (ABCDE)',
      '========================================',
      `• [A] Vía Aérea: ${obsA || 'Columna aérea traqueal permeable, centrada y sin desplazamientos.'}`,
      `• [B] Pulmones y Pleura: ${obsB || 'Campos pulmonares adecuadamente ventilados, sin consolidaciones ni derrames.'}`,
      `• [C] Silueta Cardiaca: ${obsC || 'Índice cardiotorácico dentro de parámetros fisiológicos normales.'}`,
      `• [D] Marco Óseo / Partes Blandas: ${obsD || 'Estructuras óseas de la caja torácica íntegras, sin trazos de fractura.'}`,
      `• [E] Dispositivos / Otros: ${obsE || 'Sin material de osteosíntesis, sondas ni cuerpos extraños radiopacos.'}`,
      `• Patrón de Referencia Cotejado: ${refTitle}`,
      `• IMPRESIÓN DIAGNÓSTICA: ${conclusion || 'Estudio sin hallazgos patológicos agudos evidentes.'}`,
    ];
    navigator.clipboard.writeText(lines.join('\n'));
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2200);
  };

  // Transferir al expediente
  const handleTransferToReport = () => {
    if (!onTransferReport) return;
    const hallazgosText = [
      obsA ? `[A] Vía Aérea: ${obsA}` : '',
      obsB ? `[B] Pulmones y Pleura: ${obsB}` : '',
      obsC ? `[C] Silueta Cardíaca: ${obsC}` : '',
      obsD ? `[D] Marco Óseo: ${obsD}` : '',
      obsE ? `[E] Dispositivos / Otros: ${obsE}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    onTransferReport({
      hallazgos: hallazgosText,
      conclusion: conclusion.trim(),
    });
    onClose();
  };

  const stonePacsBaseUrl = (import.meta.env.VITE_STONE_PACS_URL || 'http://localhost:8042/stone-webviewer/index.html').trim();
  const stonePacsUrl = `${stonePacsBaseUrl}${studyInstanceUid ? `?study=${encodeURIComponent(studyInstanceUid)}` : ''}`;
  const isMixedContentStone =
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    /^http:\/\//i.test(stonePacsUrl);

  // ============================================================================
  // RENDERIZADO VISUAL
  // ============================================================================

  const currentAtlas = OPEN_ATLAS_DB[selectedPattern] || OPEN_ATLAS_DB.normal;
  const patientLabel = isDidacticSample
    ? metadata?.patientName || 'Muestra Didáctica'
    : metadata?.patientName || patient?.nombre || title || 'Estudio PACS';
  const activePixelSpacing =
    manualMmPerPx && manualMmPerPx > 0
      ? ([manualMmPerPx, manualMmPerPx] as [number, number])
      : slices[currentSliceIndex]?.pixelSpacing || metadata?.pixelSpacing;

  const activateCtrTool = () => {
    setActiveTool('ctr');
    const initCtr: CtrLines = { cardiac: null, thoracic: null, step: 1 };
    ctrLinesRef.current = initCtr;
    setCtrLines(initCtr);
  };

  return (
    <OverlayPortal open>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Visor PACS: ${patientLabel}`}
        className="fixed inset-0 z-[130] bg-[#090D16] flex flex-col font-sans text-slate-100 select-none overflow-hidden"
      >
        {/* Inputs ocultos compartidos entre Visor / Estudio / Reporte */}
        <input
          ref={patientFileInputRef}
          type="file"
          multiple
          accept=".dcm,.dicom,image/*"
          onChange={handleLocalPatientFile}
          className="hidden"
        />
        <input
          ref={folderInputRef}
          type="file"
          // @ts-expect-error webkitdirectory attribute
          webkitdirectory=""
          onChange={handleLocalFolder}
          className="hidden"
        />
        <input
          ref={refFileInputRef}
          type="file"
          accept="image/*"
          onChange={handleLocalRefFile}
          className="hidden"
        />

        {/* ============================================================================ */}
        {/* 1. BARRA SUPERIOR OBSIDIAN (52PX) */}
        {/* ============================================================================ */}
        <PacsTopBar
          patientLabel={patientLabel}
          studyTitle={metadata?.studyDescription || title}
          modality={metadata?.modality}
          decoderUsed={decoderUsed}
          totalSlices={slices.length}
          currentSliceIndex={currentSliceIndex}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          viewerMode={viewerMode}
          onViewerModeChange={setViewerMode}
          viewMode={viewMode}
          onToggleViewMode={() => setViewMode((v) => (v === 'dual' ? 'single' : 'dual'))}
          showHud={showHud}
          onToggleHud={() => setShowHud((v) => !v)}
          isOptionsOpen={isOptionsOpen}
          onToggleOptions={() => {
            setIsToolsOpen(false);
            setIsOptionsOpen((v) => !v);
          }}
          onCloseOptions={() => setIsOptionsOpen(false)}
          onTriggerLoadFile={() => patientFileInputRef.current?.click()}
          onTriggerLoadFolder={() => folderInputRef.current?.click()}
          onLoadDidacticSample={handleLoadDidacticSample}
          onDownloadCapture={handleDownloadCapture}
          onApplyPreset={applyPreset}
          dicomPixelSpacing={slices[currentSliceIndex]?.pixelSpacing || metadata?.pixelSpacing}
          manualMmPerPx={manualMmPerPx}
          onChangeManualMmPerPx={setManualMmPerPx}
          hasPatientStudy={hasPatientStudy}
          onClose={onClose}
        />

        {/* ============================================================================ */}
        {/* 2. ÁREA DE TRABAJO OBSIDIAN / STONE WEB VIEWER */}
        {/* ============================================================================ */}
        <div className="flex-1 flex flex-col overflow-hidden relative bg-[#090D16]">
          {viewerMode === 'stone' ? (
            <div className="flex-1 flex flex-col w-full h-full bg-[#090D16] relative">
              <div className="bg-[#111827] border-b border-white/10 px-4 py-2 flex items-center justify-between text-xs text-slate-300 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="font-semibold text-white">Stone Web Viewer PACS (Orthanc)</span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-slate-400">
                    Requiere autenticación institucional del servidor Orthanc configurado.
                  </span>
                  <button
                    type="button"
                    onClick={() => setViewerMode('integrated')}
                    className="px-3 py-1.5 min-h-[36px] rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    <Layers className="w-3.5 h-3.5 inline mr-1.5" />
                    Cambiar a Visor Multicorte
                  </button>
                </div>
              </div>
              {isMixedContentStone && (
                <div className="bg-amber-950/80 border-b border-amber-700/60 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-200 flex-wrap">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      Stone PACS apunta a un servidor local HTTP (<code className="font-mono text-amber-100">{stonePacsBaseUrl}</code>) desde HTTPS. El navegador puede bloquear el marco embebido por contenido mixto.
                    </span>
                  </div>
                  <a
                    href={stonePacsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 min-h-[36px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Abrir en pestaña externa</span>
                  </a>
                </div>
              )}
              <div className="flex-1 w-full h-full relative bg-black">
                <iframe
                  src={stonePacsUrl}
                  className="w-full h-full border-0 bg-black"
                  title="Stone Web Viewer PACS"
                />
              </div>
            </div>
          ) : (
            <>
              {/* PESTAÑA VISOR: Mantener montado en DOM aunque cambie de pestaña para preservar patientCanvasRef en Gemini Vision */}
              <div className={activeTab === 'visor' ? 'flex-1 flex flex-col overflow-hidden relative bg-black' : 'hidden'}>
                <div className={`flex-1 grid ${viewMode === 'dual' ? 'grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-white/10' : 'grid-cols-1'} bg-black overflow-hidden relative`}>
                  {/* LIENZO PRINCIPAL DEL PACIENTE */}
                  <div
                    className="relative flex items-center justify-center overflow-hidden bg-black select-none min-h-0"
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(true);
                    }}
                    onDragLeave={() => setIsDraggingFile(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(false);
                      if (e.dataTransfer.files.length > 0) {
                        handleDroppedFiles(e.dataTransfer.files);
                      }
                    }}
                  >
                    {loadingPatient && (
                      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/85 text-white">
                        <Loader2 className="w-10 h-10 animate-spin text-sky-400 mb-3" />
                        <p className="font-medium text-sm tracking-wide">Cargando matriz radiológica...</p>
                      </div>
                    )}

                    {patientError && (
                      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/90 p-4 text-center">
                        <div className="bg-[#111827] border border-rose-500/40 rounded-2xl p-5 max-w-sm w-full space-y-3">
                          <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
                          <h3 className="font-semibold text-white text-sm">Error al decodificar placa</h3>
                          <p className="text-xs text-rose-200">{patientError}</p>
                          <button
                            type="button"
                            onClick={() => patientFileInputRef.current?.click()}
                            className="px-4 py-2 min-h-[44px] bg-white/10 hover:bg-white/15 text-sm font-medium rounded-xl text-white cursor-pointer"
                          >
                            Cargar archivo local
                          </button>
                        </div>
                      </div>
                    )}

                    {!loadingPatient && !patientError && !hasPatientStudy && (
                      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/90 p-5 text-center">
                        <div className="bg-[#111827] border border-white/15 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
                          <FileUp className="w-10 h-10 text-sky-400 mx-auto" />
                          <h3 className="font-semibold text-white text-base">Sin estudio de imagen cargado</h3>
                          <p className="text-sm text-slate-300 leading-relaxed">
                            No hay un archivo DICOM o placa adjunta para visualizar. Selecciona uno o varios archivos DICOM (.dcm), una carpeta de tomografía o una imagen del paciente.
                          </p>
                          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                            <button
                              type="button"
                              onClick={() => patientFileInputRef.current?.click()}
                              className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold rounded-xl transition cursor-pointer inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                            >
                              <FileUp className="w-4 h-4" />
                              <span>Cargar DICOM / Imagen</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleLoadDidacticSample}
                              className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-white/5 hover:bg-white/15 text-amber-300 border border-amber-400/35 text-sm font-medium rounded-xl transition cursor-pointer inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                              title="Abrir imagen didáctica de prueba sin datos del paciente"
                            >
                              <BookOpen className="w-4 h-4" />
                              <span>Abrir muestra didáctica</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {isDraggingFile && (
                      <div className="absolute inset-0 z-30 bg-sky-950/80 border-2 border-dashed border-sky-400 flex flex-col items-center justify-center pointer-events-none">
                        <FileUp className="w-12 h-12 text-sky-400 animate-bounce mb-2" />
                        <p className="text-white font-semibold text-sm">Suelta aquí las imágenes DICOM o la tomografía</p>
                        <p className="text-sky-300 text-xs">Se cargarán automáticamente todos los cortes</p>
                      </div>
                    )}

                    <canvas
                      ref={patientCanvasRef}
                      width={650}
                      height={650}
                      onMouseDown={handlePatientMouseDown}
                      onMouseMove={handlePatientMouseMove}
                      onMouseUp={handlePatientMouseUp}
                      onMouseLeave={handlePatientMouseLeave}
                      onWheel={handleWheel}
                      className="max-w-full max-h-full cursor-crosshair block"
                    />

                    {/* Banner visible si se está visualizando muestra didáctica */}
                    {hasPatientStudy && isDidacticSample && (
                      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-3 py-1 rounded-full bg-amber-400 text-slate-950 font-semibold text-[11px] tracking-wide uppercase shadow-lg">
                        Muestra didáctica · No corresponde al paciente
                      </div>
                    )}

                    {/* HUDs de 4 esquinas con peso ligero y toggle en Opciones */}
                    {showHud && hasPatientStudy && (
                      <>
                        <div className="hidden sm:block absolute top-3 left-3 pointer-events-none text-[11px] font-mono text-slate-300 bg-black/55 px-2.5 py-2 rounded-xl border border-white/10 space-y-0.5 leading-tight max-w-[260px]">
                          <p className="font-semibold text-white truncate">
                            {isDidacticSample
                              ? metadata?.patientName || 'MUESTRA DIDÁCTICA'
                              : metadata?.patientName || patient?.nombre || 'PACIENTE REGISTRADO'}
                          </p>
                          <p className="tabular-nums text-slate-300">
                            ID:{' '}
                            {isDidacticSample
                              ? metadata?.patientId || 'DEMO-EDUCATIVO'
                              : metadata?.patientId || patient?.folioNumero || patient?.id?.slice(0, 8) || 'SIN ID'}
                          </p>
                          <p className="truncate">
                            <span className="font-semibold text-sky-300">{metadata?.modality || 'DX'}</span> ·{' '}
                            {metadata?.studyDescription || (isDidacticSample ? 'Demostración' : 'Imagenología')}
                          </p>
                        </div>

                        <div className="hidden sm:block absolute top-3 right-3 pointer-events-none text-right text-[11px] font-mono text-slate-300 bg-black/55 px-2.5 py-2 rounded-xl border border-white/10 space-y-0.5 leading-tight">
                          <p className="font-semibold text-white">{metadata?.institutionName || 'MEDISWIFT'}</p>
                          <p className="tabular-nums text-slate-300">
                            {metadata?.columns || 650} × {metadata?.rows || 650} px
                          </p>
                          {activePixelSpacing && (
                            <p className="tabular-nums text-sky-300">
                              Cal: {activePixelSpacing[0].toFixed(2)} mm/px
                            </p>
                          )}
                        </div>
                      </>
                    )}

                    {showHud && (
                      <>
                        <div className="hidden lg:block absolute bottom-4 left-3 pointer-events-none text-[11px] font-mono text-slate-300 bg-black/55 px-2.5 py-1.5 rounded-xl border border-white/10 leading-tight tabular-nums">
                          <p>
                            Zoom <span className="text-white font-semibold">{Math.round(scale * 100)}%</span> · Rot {rotation}°
                          </p>
                          <p>
                            Herramienta: <span className="text-sky-300 uppercase">{activeTool}</span>
                          </p>
                        </div>

                        <div className="hidden lg:block absolute bottom-4 right-3 pointer-events-none text-right text-[11px] font-mono text-slate-300 bg-black/55 px-2.5 py-1.5 rounded-xl border border-white/10 leading-tight tabular-nums">
                          <p>
                            WW <span className="text-sky-300 font-semibold">{Math.round(windowWidth)}</span> · WC{' '}
                            <span className="text-sky-300 font-semibold">{Math.round(windowCenter)}</span>
                          </p>
                          <p>
                            ICT:{' '}
                            <span
                              className={
                                calculatedIct && parseFloat(calculatedIct) > 0.5
                                  ? 'text-rose-400 font-semibold'
                                  : 'text-emerald-400 font-semibold'
                              }
                            >
                              {calculatedIct || 'Sin medir'}
                            </span>
                          </p>
                        </div>
                      </>
                    )}
                  </div>

                  {/* LIENZO DERECHO OPCIONAL: ATLAS DE REFERENCIA (SOLO EN MODO DUAL) */}
                  {viewMode === 'dual' && (
                    <div className="relative flex items-center justify-center overflow-hidden bg-black select-none min-h-0">
                      {loadingRef && (
                        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 text-white">
                          <Loader2 className="w-8 h-8 animate-spin text-teal-400 mb-2" />
                          <p className="font-medium text-xs tracking-wide">Cargando patrón de referencia...</p>
                        </div>
                      )}

                      <canvas
                        ref={refCanvasRef}
                        width={650}
                        height={650}
                        className="max-w-full max-h-full cursor-crosshair block"
                      />

                      {showHud && (
                        <>
                          <div className="absolute top-3 left-3 pointer-events-none text-[11px] font-mono text-teal-300 bg-black/55 px-2.5 py-2 rounded-xl border border-white/10 space-y-0.5 leading-tight">
                            <p className="font-semibold text-white">Atlas Clínico Abierto</p>
                            <p>{currentAtlas.title}</p>
                          </div>
                          <div className="hidden sm:block absolute top-3 right-3 pointer-events-none text-right text-[11px] font-mono text-slate-300 bg-black/55 px-2.5 py-2 rounded-xl border border-white/10 space-y-0.5 leading-tight">
                            <p className="font-semibold text-white">{currentAtlas.license}</p>
                            <p className="text-slate-400">{currentAtlas.author}</p>
                          </div>
                        </>
                      )}

                      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5 bg-[#111827]/95 border border-white/15 px-3 py-1.5 rounded-xl text-xs">
                        <label className="flex items-center gap-1.5 cursor-pointer text-slate-200 hover:text-white">
                          <input
                            type="checkbox"
                            checked={showROI}
                            onChange={(e) => setShowROI(e.target.checked)}
                            className="accent-sky-400 rounded"
                          />
                          <span>ROI</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => refFileInputRef.current?.click()}
                          className="text-amber-300 hover:text-amber-200 font-medium cursor-pointer"
                        >
                          Cambiar placa ref.
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* DOCK FLOTANTE OBSIDIAN DE 2 NIVELES */}
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 pointer-events-none flex justify-center w-full px-2">
                  <PacsFloatingDock
                    activeTool={activeTool}
                    onSelectTool={(tool) => setActiveTool(tool)}
                    onActivateCtr={activateCtrTool}
                    isToolsOpen={isToolsOpen}
                    onToggleTools={() => {
                      setIsOptionsOpen(false);
                      setIsToolsOpen((v) => !v);
                    }}
                    onCloseTools={() => setIsToolsOpen(false)}
                    windowWidth={windowWidth}
                    windowCenter={windowCenter}
                    isInverted={isInverted}
                    onToggleInvert={() => setIsInverted((p) => !p)}
                    onApplyPreset={applyPreset}
                    onRotate={handleRotate}
                    onFit={handleFit}
                    viewMode={viewMode}
                    onToggleViewMode={() => setViewMode((v) => (v === 'dual' ? 'single' : 'dual'))}
                    syncViewports={syncViewports}
                    onToggleSyncViewports={() => setSyncViewports((p) => !p)}
                    hasPatientStudy={hasPatientStudy}
                    onDownloadCapture={handleDownloadCapture}
                    onReset={handleReset}
                    totalSlices={slices.length}
                    currentSliceIndex={currentSliceIndex}
                    sliceLocation={slices[currentSliceIndex]?.sliceLocation}
                    onGoToSlice={goToSlice}
                    onPrevSlice={prevSlice}
                    onNextSlice={nextSlice}
                    isPlayingCine={isPlayingCine}
                    onToggleCine={() => setIsPlayingCine((p) => !p)}
                    cineFps={cineFps}
                    onChangeCineFps={setCineFps}
                  />
                </div>
              </div>

              {/* PESTAÑA ESTUDIO */}
              {activeTab === 'estudio' && (
                <PacsStudyTab
                  metadata={metadata}
                  decoderUsed={decoderUsed}
                  slices={slices}
                  currentSliceIndex={currentSliceIndex}
                  hasPatientStudy={hasPatientStudy}
                  isDidacticSample={isDidacticSample}
                  windowWidth={windowWidth}
                  windowCenter={windowCenter}
                  onSelectSlice={goToSlice}
                  onTriggerLoadFile={() => patientFileInputRef.current?.click()}
                  onTriggerLoadFolder={() => folderInputRef.current?.click()}
                  onLoadDidacticSample={handleLoadDidacticSample}
                  onOpenVisor={() => setActiveTab('visor')}
                />
              )}

              {/* PESTAÑA REPORTE ABCDE + ATLAS + GEMINI VISION */}
              {activeTab === 'reporte' && (
                <PacsReportTab
                  selectedPattern={selectedPattern}
                  currentAtlas={currentAtlas}
                  patternOptions={Object.values(OPEN_ATLAS_DB).map((entry) => ({
                    key: entry.key,
                    title: entry.title,
                  }))}
                  onSelectPattern={(k) => loadReferenceCase(k)}
                  onOpenDualInVisor={() => {
                    setViewMode('dual');
                    setActiveTab('visor');
                  }}
                  apiKey={apiKey}
                  onChangeApiKey={handleApiKeyChange}
                  aiError={aiError}
                  isAnalyzingAi={isAnalyzingAi}
                  onAnalyzeWithGemini={handleAnalyzeWithGemini}
                  obsA={obsA}
                  obsB={obsB}
                  obsC={obsC}
                  obsD={obsD}
                  obsE={obsE}
                  conclusion={conclusion}
                  onChangeObsA={setObsA}
                  onChangeObsB={setObsB}
                  onChangeObsC={setObsC}
                  onChangeObsD={setObsD}
                  onChangeObsE={setObsE}
                  onChangeConclusion={setConclusion}
                  onClearReport={() => {
                    setObsA('');
                    setObsB('');
                    setObsC('');
                    setObsD('');
                    setObsE('');
                    setConclusion('');
                  }}
                  isCopied={isCopied}
                  onCopyReport={handleCopyReport}
                  canTransfer={Boolean(onTransferReport)}
                  onTransferReport={handleTransferToReport}
                />
              )}
            </>
          )}
        </div>
      </div>
    </OverlayPortal>
  );
}
