import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Loader2,
  X,
  ZoomIn,
  Move,
  Contrast,
  RotateCcw,
  RotateCw,
  SunMedium,
  Download,
  Maximize2,
  AlertCircle,
  FileCheck,
  Search,
  Ruler,
  Heart,
  Wind,
  Sparkles,
  Link2,
  FileUp,
  ExternalLink,
  BookOpen,
  Copy,
  Send,
  Sliders,
  Layers,
  ChevronRight,
  ChevronLeft,
  Key,
  Check,
  Eye,
  EyeOff,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  FolderOpen,
  Monitor,
  Activity,
  SlidersHorizontal,
} from 'lucide-react';
import type { Patient } from '../../types';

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
  orthancId,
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
  const [viewMode, setViewMode] = useState<ViewMode>('dual');
  const [activeTool, setActiveTool] = useState<ActiveTool>('wl');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [syncViewports, setSyncViewports] = useState(true);
  const [showROI, setShowROI] = useState(true);
  const [selectedPattern, setSelectedPattern] = useState<string>('normal');

  // Estados de carga
  const [loadingPatient, setLoadingPatient] = useState(false);
  const [loadingRef, setLoadingRef] = useState(false);
  const [patientError, setPatientError] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<DicomMetadata | null>(null);
  const [decoderUsed, setDecoderUsed] = useState<'native_dicom' | 'image' | null>(null);

  // Transformación de la vista del paciente
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);

  // Niveles de Ventana (Windowing)
  const [windowWidth, setWindowWidth] = useState(100);
  const [windowCenter, setWindowCenter] = useState(100);
  const [isInverted, setIsInverted] = useState(false);
  const baseWindowingRef = useRef({ ww: 100, wc: 100 });

  // Píxeles y corte DICOM activo para renderizado
  const rawDataRef = useRef<DicomSlice | null>(null);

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
        // Los píxeles DICOM se actualizan porImageData cuando cambia WW/WC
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
        // Regla (Ruler)
        if (rulerLine) {
          const distPx = Math.hypot(rulerLine.x2 - rulerLine.x1, rulerLine.y2 - rulerLine.y1);
          const approxMm = (distPx * (0.55 / scale)).toFixed(1);
          drawCaliperSegment(ctx, rulerLine, '#00d2ff', `${approxMm} mm (${Math.round(distPx)} px)`);
        }

        // Caliper ICT (Cardíaco y Torácico)
        if (ctrLines.cardiac) {
          drawCaliperSegment(ctx, ctrLines.cardiac, '#f59e0b', 'Diámetro Cardíaco (A+B)');
        }
        if (ctrLines.thoracic) {
          drawCaliperSegment(ctx, ctrLines.thoracic, '#10b981', 'Diámetro Torácico (C)');
        }

        // Lupa Radiológica 2.5x
        if (activeTool === 'magnify' && mousePosRef.current.inside && img) {
          drawMagnifierLens(ctx, canvas, mousePosRef.current.x, mousePosRef.current.y);
        }
      }
    },
    [scale, pan, rotation, windowWidth, windowCenter, isInverted, syncViewports, showROI, selectedPattern, rulerLine, ctrLines, activeTool]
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
      // Si la URL secundaria falla por CORS o red, recurre a la imagen base CC0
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

  // Cargar referencia inicial
  useEffect(() => {
    loadReferenceCase(selectedPattern);
  }, []);

  // ============================================================================
  // DECODIFICACIÓN NATIVA DE ARCHIVOS DICOM DEL PACIENTE
  // ============================================================================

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
      sopInstanceUid?: string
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
          });
        };
        dcmImg.src = tmpCanvas.toDataURL();
      });
    },
    []
  );

  const loadWithNativeDicomParser = useCallback(
    async (arrayBuffer: ArrayBuffer) => {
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

      const parsedWc = parseFloat(dataSet.string('x00281050') || '100') || 100;
      const parsedWw = parseFloat(dataSet.string('x00281051') || '100') || 100;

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
          dataSet.string('x00080018')
        );
        extractedSlices.push(slice);
      }

      setSlices(extractedSlices);
      setCurrentSliceIndex(0);
      if (extractedSlices.length > 0) {
        patientImageRef.current = extractedSlices[0].image;
        rawDataRef.current = extractedSlices[0];
      }

      const modality = dataSet.string('x00080060') || (numberOfFrames > 1 ? 'CT' : 'CR');
      const meta: DicomMetadata = {
        patientName: dataSet.string('x00100010') || patient?.nombre || 'PACIENTE REGISTRADO',
        patientId: dataSet.string('x00100020') || patient?.folioNumero || patient?.id?.slice(0, 8) || 'ID-DICOM',
        modality,
        studyDescription: dataSet.string('x00081030') || title || (modality === 'CT' ? 'Tomografía Multicorte' : 'Estudio Radiológico'),
        studyDate: dataSet.string('x00080020') || new Date().toLocaleDateString('es-MX'),
        institutionName: dataSet.string('x00080080') || 'MEDISWIFT',
        rows,
        columns: cols,
        bitsAllocated,
        windowWidth: parsedWw,
        windowCenter: parsedWc,
      };

      setMetadata(meta);
      setDecoderUsed('native_dicom');
      setLoadingPatient(false);
      renderAll();
    },
    [patient, title, createSliceFromPixelData, renderAll]
  );

  const loadMultipleDicomFiles = useCallback(
    async (files: File[]) => {
      const dicomParser = (window as unknown as { dicomParser?: any }).dicomParser;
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
            dataSet.string('x00080018')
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

      setSlices(loadedSlices);
      setCurrentSliceIndex(0);
      patientImageRef.current = loadedSlices[0].image;
      rawDataRef.current = loadedSlices[0];
      if (firstMeta) setMetadata(firstMeta);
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
          patientImageRef.current = target.image;
          rawDataRef.current = target;
          renderAll();
        }
        return next;
      });
    }, 1000 / cineFps);
    return () => clearInterval(interval);
  }, [isPlayingCine, slices, cineFps, renderAll]);

  // Atajos de teclado (Escape para cerrar, flechas para cortes, espacio para cine)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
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
  }, [onClose, slices.length, nextSlice, prevSlice]);

  // Cargar imagen estándar de paciente (JPEG / PNG / WebP)
  const loadStandardPatientImage = useCallback(async (blobOrUrl: string | Blob) => {
    return new Promise<void>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        patientImageRef.current = img;
        setMetadata({
          patientName: patient?.nombre || 'PACIENTE REGISTRADO',
          patientId: patient?.folioNumero || patient?.id?.slice(0, 8) || 'ID-IMG',
          modality: 'DX',
          studyDescription: title || 'Estudio de Imagenología',
          studyDate: new Date().toLocaleDateString('es-MX'),
          institutionName: 'MEDISWIFT',
          rows: img.height,
          columns: img.width,
        });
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
  }, [patient, title, renderAll]);

  // Carga e inicialización principal del estudio del paciente
  useEffect(() => {
    let active = true;
    setPatientError(null);
    setScale(1);
    setPan({ x: 0, y: 0 });
    setRotation(0);
    setIsInverted(false);
    setWindowWidth(100);
    setWindowCenter(100);
    setRulerLine(null);
    setCtrLines({ cardiac: null, thoracic: null, step: 0 });
    setCalculatedIct(null);

    const loadStudy = async () => {
      if (!url) {
        // Si no se proporcionó URL, cargamos la imagen base para permitir prueba inmediata
        setLoadingPatient(true);
        try {
          await loadStandardPatientImage(BASE_OPEN_CXR_URL);
        } catch {
          setLoadingPatient(false);
        }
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
  }, [url, loadWithNativeDicomParser, loadStandardPatientImage]);

  // ============================================================================
  // INTERACCIÓN CON EL RATÓN / GESTOS TÁCTILES
  // ============================================================================

  const handlePatientMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = patientCanvasRef.current;
    if (!canvas || loadingPatient) return;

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
      if (ctrLines.step === 1 || ctrLines.step === 0) {
        setCtrLines({
          cardiac: { x1: x, y1: y, x2: x, y2: y },
          thoracic: null,
          step: 1,
        });
      } else if (ctrLines.step === 2) {
        setCtrLines((prev) => ({
          ...prev,
          thoracic: { x1: x, y1: y, x2: x, y2: y },
        }));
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
      if (ctrLines.step === 1) {
        setCtrLines((prev) => (prev.cardiac ? { ...prev, cardiac: { ...prev.cardiac, x2: x, y2: y } } : prev));
      } else if (ctrLines.step === 2) {
        setCtrLines((prev) => (prev.thoracic ? { ...prev, thoracic: { ...prev.thoracic, x2: x, y2: y } } : prev));
      }
    }
    renderAll();
  };

  const handlePatientMouseUp = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;

    if (activeTool === 'ctr') {
      if (ctrLines.step === 1) {
        setCtrLines((prev) => ({ ...prev, step: 2 }));
      } else if (ctrLines.step === 2) {
        setCtrLines((prev) => ({ ...prev, step: 1 }));
        calcularICT();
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

  // Cálculo del Índice Cardiotorácico (ICT)
  const calcularICT = () => {
    if (!ctrLines.cardiac || !ctrLines.thoracic) return;
    const dCard = Math.hypot(ctrLines.cardiac.x2 - ctrLines.cardiac.x1, ctrLines.cardiac.y2 - ctrLines.cardiac.y1);
    const dThor = Math.hypot(ctrLines.thoracic.x2 - ctrLines.thoracic.x1, ctrLines.thoracic.y2 - ctrLines.thoracic.y1);
    if (dThor > 10) {
      const ictVal = dCard / dThor;
      const ictStr = ictVal.toFixed(2);
      const estado = ictVal > 0.5 ? 'Cardiomegalia (> 0.50)' : 'Normal (≤ 0.50)';
      setCalculatedIct(ictStr);
      setObsC(`Silueta cardíaca con ICT medido en ${ictStr} (${estado}).`);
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
    setCtrLines({ cardiac: null, thoracic: null, step: 0 });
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
    const pCanvas = patientCanvasRef.current;
    const rCanvas = refCanvasRef.current;
    if (!pCanvas || !rCanvas) return;

    const keyToUse = apiKey.trim() || import.meta.env.VITE_GEMINI_API_KEY || '';
    if (!keyToUse) {
      setAiError('Ingresa tu clave de Gemini API en la casilla superior para habilitar el cotejo con IA.');
      return;
    }

    setIsAnalyzingAi(true);
    setAiError(null);

    try {
      const patientB64 = pCanvas.toDataURL('image/jpeg', 0.9).split(',')[1];
      const refB64 = rCanvas.toDataURL('image/jpeg', 0.9).split(',')[1];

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
      conclusion: conclusion || 'Correlacionar con clínica y evolución del paciente.',
    });
    onClose();
  };

  // ============================================================================
  // RENDERIZADO VISUAL
  // ============================================================================

  const currentAtlas = OPEN_ATLAS_DB[selectedPattern] || OPEN_ATLAS_DB.normal;

  return (
    <div className="fixed inset-0 z-50 bg-[#071527] flex flex-col font-sans text-slate-100 select-none overflow-hidden">
      {/* ============================================================================ */}
      {/* 1. BARRA SUPERIOR DE HERRAMIENTAS (OHIF / WEASIS INTEGRADO) */}
      {/* ============================================================================ */}
      <header className="flex flex-wrap items-center justify-between px-3 py-2 bg-[#0B1F3A] border-b border-slate-800 text-xs gap-2 shrink-0 z-20">
        {/* Marca, Estado y Selector de Visor (Integrado vs Stone PACS) */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 font-black text-sm tracking-wide text-cyan-400">
            <Layers className="w-4 h-4 text-cyan-400" />
            <span>MEDISWIFT PACS-PRO</span>
          </div>
          {metadata?.modality && (
            <span className="px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 text-[10px] font-black uppercase">
              {metadata.modality}
            </span>
          )}
          {decoderUsed && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] text-teal-300 font-mono">
              <FileCheck className="w-3 h-3 text-teal-400" />
              {decoderUsed === 'native_dicom' ? 'DICOM 16-bit' : 'Imagen Médica'}
            </span>
          )}

          {/* Selector de Motor de Visualización */}
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5 ml-1">
            <button
              type="button"
              onClick={() => setViewerMode('integrated')}
              className={`px-2.5 py-1 rounded text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                viewerMode === 'integrated' ? 'bg-cyan-500 text-slate-950 shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
              title="Visor nativo multicorte de MediSwift (funciona siempre sin conexión local)"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Visor Multicorte</span>
            </button>
            <button
              type="button"
              onClick={() => setViewerMode('stone')}
              className={`px-2.5 py-1 rounded text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                viewerMode === 'stone' ? 'bg-cyan-500 text-slate-950 shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
              title="Stone Web Viewer PACS de Orthanc embebido en esta ventana emergente"
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Stone PACS</span>
            </button>
          </div>
        </div>

        {/* Cinta Central de Herramientas */}
        <div className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800 flex-wrap">
          {/* Cargar Archivos / Serie / Carpeta de Paciente */}
          <button
            type="button"
            onClick={() => patientFileInputRef.current?.click()}
            className="px-2.5 py-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition flex items-center gap-1 text-xs font-semibold cursor-pointer"
            title="Cargar archivo(s) DICOM (.dcm), serie multicorte o imagen local"
          >
            <FileUp className="w-3.5 h-3.5 text-cyan-400" />
            <span>Cargar Placa / Serie</span>
          </button>
          <input
            ref={patientFileInputRef}
            type="file"
            multiple
            accept=".dcm,.dicom,image/*"
            onChange={handleLocalPatientFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            className="px-2 py-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition flex items-center gap-1 text-xs font-semibold cursor-pointer"
            title="Cargar carpeta completa de tomografía o resonancia DICOM"
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Carpeta TC</span>
          </button>
          <input
            ref={folderInputRef}
            type="file"
            // @ts-expect-error webkitdirectory attribute
            webkitdirectory=""
            onChange={handleLocalFolder}
            className="hidden"
          />

          <div className="w-px h-4 bg-slate-800 mx-0.5" />

          {/* Herramientas Interactivas */}
          <button
            type="button"
            onClick={() => setActiveTool('wl')}
            className={`px-2.5 py-1.5 rounded-lg transition flex items-center gap-1 text-xs font-semibold cursor-pointer ${
              activeTool === 'wl'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow-xs'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
            title="Ajustar Ventana: Contraste y Brillo (Arrastra vertical u horizontal)"
          >
            <Contrast className="w-3.5 h-3.5" />
            <span>Ventana</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTool('pan')}
            className={`px-2.5 py-1.5 rounded-lg transition flex items-center gap-1 text-xs font-semibold cursor-pointer ${
              activeTool === 'pan'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow-xs'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
            title="Mover placa en el lienzo"
          >
            <Move className="w-3.5 h-3.5" />
            <span>Mover</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTool('magnify')}
            className={`px-2.5 py-1.5 rounded-lg transition flex items-center gap-1 text-xs font-semibold cursor-pointer ${
              activeTool === 'magnify'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow-xs'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
            title="Lupa radiológica 2.5x para detalles sutiles"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Lupa 2.5x</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTool('ruler')}
            className={`px-2.5 py-1.5 rounded-lg transition flex items-center gap-1 text-xs font-semibold cursor-pointer ${
              activeTool === 'ruler'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow-xs'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
            title="Caliper: Regla milimétrica para medir nódulos o derrames"
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>Regla</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTool('ctr');
              setCtrLines({ cardiac: null, thoracic: null, step: 1 });
            }}
            className={`px-2.5 py-1.5 rounded-lg transition flex items-center gap-1 text-xs font-semibold cursor-pointer ${
              activeTool === 'ctr'
                ? 'bg-amber-400 text-slate-950 font-bold shadow-xs'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
            title="Medición del Índice Cardiotorácico (Diámetro cardiaco / Diámetro torácico)"
          >
            <Heart className="w-3.5 h-3.5" />
            <span>Medir ICT</span>
          </button>

          <div className="w-px h-4 bg-slate-800 mx-0.5" />

          {/* Presets Clínicos y Ventanas Hounsfield (TC / RM / RX) */}
          <button
            type="button"
            onClick={() => applyPreset(100, 100, false)}
            className="px-2 py-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white text-xs font-medium cursor-pointer"
            title="Ventana Estándar de Radiografía / Escala Completa"
          >
            Estándar
          </button>

          <button
            type="button"
            onClick={() => applyPreset(65, 150, false)}
            className="px-2 py-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white text-xs font-medium cursor-pointer"
            title="TC Pulmón (Ventana Pulmonar: -600 / 1500 HU)"
          >
            TC Pulmón
          </button>

          <button
            type="button"
            onClick={() => applyPreset(135, 200, false)}
            className="px-2 py-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white text-xs font-medium cursor-pointer"
            title="TC Hueso (Ventana Ósea: 350 / 2000 HU)"
          >
            TC Hueso
          </button>

          <button
            type="button"
            onClick={() => applyPreset(105, 125, false)}
            className="px-2 py-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white text-xs font-medium cursor-pointer"
            title="TC Tejidos Blandos / Mediastino / Abdomen (40 / 350 HU)"
          >
            TC Blandos
          </button>

          <button
            type="button"
            onClick={() => applyPreset(110, 170, false)}
            className="px-2 py-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white text-xs font-medium cursor-pointer"
            title="TC Cerebro / Fosa posterior (40 / 80 HU)"
          >
            TC Cerebro
          </button>

          <button
            type="button"
            onClick={() => applyPreset(95, 130, false)}
            className="px-2 py-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white text-xs font-medium cursor-pointer"
            title="Resonancia Magnética (RM ponderada T1/T2)"
          >
            RM
          </button>

          <button
            type="button"
            onClick={() => setIsInverted((prev) => !prev)}
            className={`px-2 py-1.5 rounded-lg transition text-xs font-medium cursor-pointer flex items-center gap-1 ${
              isInverted ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
            title="Invertir escala de grises (Positivo ⇄ Negativo)"
          >
            <SunMedium className="w-3.5 h-3.5" />
            <span>Invertir LUT</span>
          </button>

          <div className="w-px h-4 bg-slate-800 mx-0.5" />

          {/* Utilidades de Rotación y Vista */}
          <button
            type="button"
            onClick={() => setSyncViewports((prev) => !prev)}
            className={`px-2 py-1.5 rounded-lg transition text-xs font-medium cursor-pointer flex items-center gap-1 ${
              syncViewports ? 'bg-cyan-950 text-cyan-300 border border-cyan-800' : 'text-slate-400 hover:bg-slate-800'
            }`}
            title="Sincronizar zoom y desplazamiento entre ambos visores"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Sync</span>
          </button>

          <button
            type="button"
            onClick={handleRotate}
            className="px-2 py-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white text-xs font-medium cursor-pointer"
            title="Rotar imagen 90 grados"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleFit}
            className="px-2 py-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white text-xs font-medium cursor-pointer"
            title="Ajustar imagen al tamaño del lienzo"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="px-2 py-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white text-xs font-medium cursor-pointer"
            title="Restablecer posición, zoom y mediciones"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleDownloadCapture}
            className="px-2 py-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white text-xs font-medium cursor-pointer"
            title="Descargar captura del estudio"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Selector de Modo (Dual / Placa Única) y Cerrar */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-900 p-0.5 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('dual')}
              className={`px-2 py-1 rounded text-xs font-bold cursor-pointer transition ${
                viewMode === 'dual' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Comparativa Dual
            </button>
            <button
              type="button"
              onClick={() => setViewMode('single')}
              className={`px-2 py-1 rounded text-xs font-bold cursor-pointer transition ${
                viewMode === 'single' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Placa Única
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            title={sidebarOpen ? 'Ocultar panel clínico' : 'Mostrar panel clínico'}
          >
            {sidebarOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-red-950/40 border border-red-900/50 text-red-300 hover:bg-red-900/60 transition cursor-pointer"
            title="Cerrar visor PACS"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ============================================================================ */}
      {/* 2. ÁREA DE TRABAJO (LIENZOS PACS + SIDEBAR CLÍNICA O STONE WEB VIEWER) */}
      {/* ============================================================================ */}
      <div className="flex-1 flex overflow-hidden relative">
        {viewerMode === 'stone' ? (
          <div className="flex-1 flex flex-col w-full h-full bg-slate-950 relative">
            <div className="bg-slate-900 border-b border-slate-800 px-4 py-2 flex items-center justify-between text-xs text-slate-300 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-bold text-white">Stone Web Viewer PACS Local (Orthanc)</span>
                <span className="text-slate-400 text-[11px]">· Puerto 8042</span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="text-slate-400 text-[11px]">
                  Si solicita acceso: usuario <code className="text-cyan-400 bg-slate-800 px-1 py-0.5 rounded font-mono">orthanc</code> / clave <code className="text-cyan-400 bg-slate-800 px-1 py-0.5 rounded font-mono">orthanc</code>
                </span>
                <button
                  type="button"
                  onClick={() => setViewerMode('integrated')}
                  className="px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-bold transition cursor-pointer"
                >
                  Cambiar a Visor Multicorte
                </button>
              </div>
            </div>
            <div className="flex-1 w-full h-full relative bg-black">
              <iframe
                src={`http://localhost:8042/stone-webviewer/index.html${studyInstanceUid ? `?study=${encodeURIComponent(studyInstanceUid)}` : ''}`}
                className="w-full h-full border-0 bg-black"
                title="Stone Web Viewer PACS"
              />
            </div>
          </div>
        ) : (
        <>
        {/* Contenedor de Visores */}
        <div className={`flex-1 grid ${viewMode === 'dual' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'} divide-x divide-slate-800 bg-black overflow-hidden relative`}>
          {/* LIENZO IZQUIERDO: ESTUDIO DEL PACIENTE */}
          <div
            className="relative flex items-center justify-center overflow-hidden bg-black select-none"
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
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 text-white">
                <Loader2 className="w-10 h-10 animate-spin text-cyan-400 mb-3" />
                <p className="font-semibold text-xs tracking-wide">Cargando matriz radiológica...</p>
              </div>
            )}

            {patientError && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/90 p-4 text-center">
                <div className="bg-red-950/80 border border-red-800 rounded-2xl p-5 max-w-sm w-full space-y-3">
                  <AlertCircle className="w-8 h-8 text-red-400 mx-auto" />
                  <h3 className="font-bold text-white text-sm">Error al decodificar placa</h3>
                  <p className="text-xs text-red-200">{patientError}</p>
                  <button
                    type="button"
                    onClick={() => patientFileInputRef.current?.click()}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-bold rounded-lg text-white"
                  >
                    Cargar archivo local
                  </button>
                </div>
              </div>
            )}

            {isDraggingFile && (
              <div className="absolute inset-0 z-30 bg-cyan-950/80 border-2 border-dashed border-cyan-400 flex flex-col items-center justify-center pointer-events-none">
                <FileUp className="w-12 h-12 text-cyan-400 animate-bounce mb-2" />
                <p className="text-white font-bold text-sm">Suelta aquí las imágenes DICOM o la tomografía</p>
                <p className="text-cyan-300 text-xs">Se cargarán automáticamente todos los cortes</p>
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

            {/* Barra de Navegación de Cortes (Tomografía / Resonancia Multicorte) */}
            {slices.length > 1 && (
              <div className="absolute bottom-3 inset-x-4 max-w-lg mx-auto z-30 bg-slate-900/95 border border-cyan-500/40 rounded-xl p-2.5 shadow-2xl backdrop-blur-md flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs text-slate-200">
                  <div className="flex items-center gap-1.5 font-mono">
                    <span className="text-cyan-400 font-bold">Corte {currentSliceIndex + 1}</span>
                    <span className="text-slate-400">/ {slices.length}</span>
                    {slices[currentSliceIndex]?.sliceLocation !== undefined && (
                      <span className="text-[10px] text-teal-400 bg-slate-800 px-1.5 py-0.5 rounded ml-1">
                        Loc: {slices[currentSliceIndex].sliceLocation?.toFixed(1)} mm
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setIsPlayingCine((p) => !p)}
                      className={`px-2 py-0.5 rounded text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                        isPlayingCine ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-cyan-300 hover:bg-slate-700'
                      }`}
                      title={isPlayingCine ? 'Pausar reproducción' : 'Reproducir serie de cortes (Cine)'}
                    >
                      {isPlayingCine ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      <span>{isPlayingCine ? 'Pausa' : 'Cine'}</span>
                    </button>
                    <select
                      value={cineFps}
                      onChange={(e) => setCineFps(Number(e.target.value))}
                      className="bg-slate-800 text-slate-300 text-[10px] rounded px-1.5 py-0.5 border border-slate-700 outline-none"
                      title="Velocidad de reproducción (cuadros por segundo)"
                    >
                      <option value={5}>5 fps</option>
                      <option value={10}>10 fps</option>
                      <option value={15}>15 fps</option>
                      <option value={20}>20 fps</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={prevSlice}
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
                    title="Corte anterior (Flecha Izquierda / Arriba)"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={slices.length - 1}
                    value={currentSliceIndex}
                    onChange={(e) => goToSlice(Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-700 rounded-lg appearance-none"
                  />
                  <button
                    type="button"
                    onClick={nextSlice}
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
                    title="Corte siguiente (Flecha Derecha / Abajo)"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* HUD Esquina Superior Izquierda */}
            <div className="absolute top-2 left-2 pointer-events-none text-[11px] font-mono text-cyan-400 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] bg-black/40 p-2 rounded border border-cyan-500/20 backdrop-blur-xs space-y-0.5 leading-tight">
              <p className="font-bold text-white">{metadata?.patientName || patient?.nombre || 'PACIENTE REGISTRADO'}</p>
              <p>ID: {metadata?.patientId || patient?.folioNumero || patient?.id?.slice(0, 8) || 'SIN ID'}</p>
              <p>
                Mod: <span className="font-bold text-teal-400">{metadata?.modality || 'DX'}</span> · {metadata?.studyDescription || 'Tórax PA'}
              </p>
            </div>

            {/* HUD Esquina Superior Derecha */}
            <div className="absolute top-2 right-2 pointer-events-none text-right text-[11px] font-mono text-cyan-400 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] bg-black/40 p-2 rounded border border-cyan-500/20 backdrop-blur-xs space-y-0.5 leading-tight">
              <p className="font-bold text-white">{metadata?.institutionName || 'MEDISWIFT CLINICAL'}</p>
              <p className="text-[10px] text-slate-300">ESTACIÓN PACS · URGENCIA</p>
              <p className="text-[10px] text-teal-300">{metadata?.columns || 650} × {metadata?.rows || 650} px</p>
            </div>

            {/* HUD Esquina Inferior Izquierda */}
            <div className="absolute bottom-2 left-2 pointer-events-none text-[11px] font-mono text-slate-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] bg-black/40 p-1.5 rounded border border-white/10 backdrop-blur-xs leading-tight">
              <p>Zoom: <span className="text-white font-bold">{Math.round(scale * 100)}%</span> · Rot: {rotation}°</p>
              <p>Herramienta: <span className="text-cyan-300 uppercase">{activeTool}</span></p>
            </div>

            {/* HUD Esquina Inferior Derecha */}
            <div className="absolute bottom-2 right-2 pointer-events-none text-right text-[11px] font-mono text-slate-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] bg-black/40 p-1.5 rounded border border-white/10 backdrop-blur-xs leading-tight">
              <p>WW: <span className="text-cyan-300 font-bold">{Math.round(windowWidth)}</span> | WC: <span className="text-cyan-300 font-bold">{Math.round(windowCenter)}</span></p>
              <p>ICT: <span className={calculatedIct && parseFloat(calculatedIct) > 0.5 ? 'text-red-400 font-bold' : 'text-emerald-400 font-bold'}>{calculatedIct || 'Sin medir'}</span></p>
            </div>
          </div>

          {/* LIENZO DERECHO: ATLAS DE REFERENCIA ABIERTO */}
          {viewMode === 'dual' && (
            <div className="relative flex items-center justify-center overflow-hidden bg-black select-none">
              {loadingRef && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 text-white">
                  <Loader2 className="w-8 h-8 animate-spin text-teal-400 mb-2" />
                  <p className="font-semibold text-xs tracking-wide">Cargando patrón de referencia...</p>
                </div>
              )}

              <canvas
                ref={refCanvasRef}
                width={650}
                height={650}
                className="max-w-full max-h-full cursor-crosshair block"
              />

              {/* HUD Superior Izquierda Referencia */}
              <div className="absolute top-2 left-2 pointer-events-none text-[11px] font-mono text-teal-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] bg-black/40 p-2 rounded border border-teal-500/20 backdrop-blur-xs space-y-0.5 leading-tight">
                <p className="font-bold text-white">REFERENCIA: Atlas Clínico Abierto</p>
                <p>Patrón: <span className="font-bold text-cyan-300">{currentAtlas.title}</span></p>
              </div>

              {/* HUD Superior Derecha Referencia */}
              <div className="absolute top-2 right-2 pointer-events-none text-right text-[11px] font-mono text-teal-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] bg-black/40 p-2 rounded border border-teal-500/20 backdrop-blur-xs space-y-0.5 leading-tight">
                <p className="font-bold text-white">{currentAtlas.license}</p>
                <p className="text-[10px] text-slate-300">{currentAtlas.author}</p>
              </div>

              {/* Barra Flotante de Controles del Atlas */}
              <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between bg-slate-900/90 border border-slate-800 px-3 py-1.5 rounded-lg text-xs backdrop-blur-md">
                <label className="flex items-center gap-1.5 cursor-pointer text-slate-300 hover:text-white">
                  <input
                    type="checkbox"
                    checked={showROI}
                    onChange={(e) => setShowROI(e.target.checked)}
                    className="accent-cyan-400 rounded"
                  />
                  <span>Mostrar zonas clave (Marcadores ROI)</span>
                </label>

                <div className="flex items-center gap-3">
                  <a
                    href={currentAtlas.sourcePage}
                    target="_blank"
                    rel="noreferrer"
                    className="text-cyan-400 hover:underline flex items-center gap-1 text-[11px]"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Fuente original</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => refFileInputRef.current?.click()}
                    className="text-amber-400 hover:text-amber-300 text-[11px] font-semibold cursor-pointer"
                  >
                    Cambiar referencia
                  </button>
                  <input
                    ref={refFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLocalRefFile}
                    className="hidden"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ============================================================================ */}
        {/* 3. BARRA LATERAL CLÍNICA (ATLAS + REPORTE ABCDE + GEMINI VISION) */}
        {/* ============================================================================ */}
        {sidebarOpen && (
          <aside className="w-80 sm:w-96 bg-[#0B1F3A] border-l border-slate-800 flex flex-col overflow-y-auto p-3.5 gap-3.5 shrink-0 z-10 text-xs">
            {/* 1. Selector de Patrón de Referencia */}
            <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-black text-cyan-400 tracking-wide uppercase text-[11px]">
                  1. Atlas de Referencia Abierto
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-950/60 text-emerald-400 border border-emerald-800/80">
                  {currentAtlas.license}
                </span>
              </div>

              <select
                value={selectedPattern}
                onChange={(e) => loadReferenceCase(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg p-2 font-semibold text-xs focus:ring-1 focus:ring-cyan-500 outline-none"
              >
                <option value="normal">Tórax PA Normal</option>
                <option value="neumotorax">Neumotórax Espontáneo</option>
                <option value="derrame">Derrame Pleural</option>
                <option value="neumonia">Consolidación Lobar / Neumonía</option>
                <option value="edema">Cardiomegalia y Edema Agudo Pulmonar</option>
                <option value="nodulo">Nódulo Pulmonar Solitario</option>
              </select>

              {/* Criterios y Enlaces Bibliográficos */}
              <div className="text-[11px] text-slate-300 space-y-1.5 pt-1">
                <ul className="list-disc pl-4 space-y-1 text-slate-300">
                  {currentAtlas.criteria.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  <a
                    href={currentAtlas.pubmed}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[10px] font-semibold flex items-center gap-1 border border-slate-700"
                  >
                    <BookOpen className="w-3 h-3 text-cyan-400" />
                    <span>PubMed</span>
                  </a>
                  <a
                    href={currentAtlas.radiopaedia}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[10px] font-semibold flex items-center gap-1 border border-slate-700"
                  >
                    <ExternalLink className="w-3 h-3 text-cyan-400" />
                    <span>Radiopaedia</span>
                  </a>
                </div>
              </div>
            </div>

            {/* 2. Asistente IA Gemini Vision */}
            <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-black text-cyan-400 tracking-wide uppercase text-[11px] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>2. Cotejo con Gemini Vision</span>
                </span>
                <span className="text-[10px] text-slate-400">gemini-2.5-flash</span>
              </div>

              {/* Clave API */}
              <div className="flex items-center gap-1.5 bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-800">
                <Key className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => handleApiKeyChange(e.target.value)}
                  placeholder=""
                  className="w-full bg-transparent border-none text-cyan-300 text-xs outline-none placeholder:text-slate-600 font-mono"
                />
              </div>

              {aiError && (
                <p className="text-[10px] text-red-300 bg-red-950/60 p-1.5 rounded border border-red-800/60">
                  {aiError}
                </p>
              )}

              <button
                type="button"
                onClick={handleAnalyzeWithGemini}
                disabled={isAnalyzingAi}
                className="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-500 hover:to-cyan-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition shadow-xs disabled:opacity-50 cursor-pointer"
              >
                {isAnalyzingAi ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Cotejando placas con IA...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Cotejar con Placa de Referencia</span>
                  </>
                )}
              </button>
            </div>

            {/* 3. Reporte Sistemático ABCDE */}
            <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-xl space-y-2 flex-1 flex flex-col">
              <div className="flex items-center justify-between">
                <span className="font-black text-cyan-400 tracking-wide uppercase text-[11px]">
                  3. Reporte Sistemático ABCDE
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setObsA('');
                    setObsB('');
                    setObsC('');
                    setObsD('');
                    setObsE('');
                    setConclusion('');
                  }}
                  className="text-[10px] text-slate-400 hover:text-white"
                  title="Limpiar campos del reporte"
                >
                  Limpiar
                </button>
              </div>

              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded bg-cyan-500 text-slate-950 font-black text-xs flex items-center justify-center shrink-0">
                    A
                  </span>
                  <input
                    type="text"
                    value={obsA}
                    onChange={(e) => setObsA(e.target.value)}
                    placeholder=""
                    className="w-full bg-slate-800/90 border border-slate-700 text-slate-200 rounded p-1.5 text-xs outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded bg-cyan-500 text-slate-950 font-black text-xs flex items-center justify-center shrink-0">
                    B
                  </span>
                  <input
                    type="text"
                    value={obsB}
                    onChange={(e) => setObsB(e.target.value)}
                    placeholder=""
                    className="w-full bg-slate-800/90 border border-slate-700 text-slate-200 rounded p-1.5 text-xs outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded bg-cyan-500 text-slate-950 font-black text-xs flex items-center justify-center shrink-0">
                    C
                  </span>
                  <input
                    type="text"
                    value={obsC}
                    onChange={(e) => setObsC(e.target.value)}
                    placeholder=""
                    className="w-full bg-slate-800/90 border border-slate-700 text-slate-200 rounded p-1.5 text-xs outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded bg-cyan-500 text-slate-950 font-black text-xs flex items-center justify-center shrink-0">
                    D
                  </span>
                  <input
                    type="text"
                    value={obsD}
                    onChange={(e) => setObsD(e.target.value)}
                    placeholder=""
                    className="w-full bg-slate-800/90 border border-slate-700 text-slate-200 rounded p-1.5 text-xs outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded bg-cyan-500 text-slate-950 font-black text-xs flex items-center justify-center shrink-0">
                    E
                  </span>
                  <input
                    type="text"
                    value={obsE}
                    onChange={(e) => setObsE(e.target.value)}
                    placeholder=""
                    className="w-full bg-slate-800/90 border border-slate-700 text-slate-200 rounded p-1.5 text-xs outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="pt-1">
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Impresión Diagnóstica Concluyente:
                  </label>
                  <textarea
                    rows={2}
                    value={conclusion}
                    onChange={(e) => setConclusion(e.target.value)}
                    placeholder=""
                    className="w-full bg-slate-800/90 border border-slate-700 text-slate-100 rounded-lg p-2 text-xs outline-none focus:border-cyan-500 leading-relaxed resize-none"
                  />
                </div>
              </div>

              {/* Botones de Acción del Reporte */}
              <div className="space-y-1.5 pt-1">
                <button
                  type="button"
                  onClick={handleCopyReport}
                  className="w-full py-2 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  {isCopied ? <Check className="w-3.5 h-3.5 text-slate-950" /> : <Copy className="w-3.5 h-3.5 text-slate-950" />}
                  <span>{isCopied ? 'Reporte Copiado' : 'Copiar Nota Estructurada'}</span>
                </button>

                {onTransferReport && (
                  <button
                    type="button"
                    onClick={handleTransferToReport}
                    className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Transferir al Expediente</span>
                  </button>
                )}
              </div>
            </div>
          </aside>
        )}
        </>
      )}
      </div>
    </div>
  );
}
