// @ts-nocheck
import React, { useEffect, useRef, useState } from 'react';
import { Loader2, X, ZoomIn, ZoomOut, Move, Contrast, RotateCcw } from 'lucide-react';

const { cornerstone, cornerstoneTools, cornerstoneMath, cornerstoneWADOImageLoader, dicomParser, Hammer } = window as any;

if (cornerstoneTools && cornerstone) {
  cornerstoneTools.external.cornerstone = cornerstone;
  cornerstoneTools.external.Hammer = Hammer;
  cornerstoneTools.external.cornerstoneMath = cornerstoneMath;
  if (cornerstoneWADOImageLoader) {
    cornerstoneWADOImageLoader.external.cornerstone = cornerstone;
    cornerstoneWADOImageLoader.external.dicomParser = dicomParser;
  }
}

let initialized = false;
function initCornerstone() {
  if (initialized) return;
  
  cornerstoneTools.init({
    globalToolSyncEnabled: true,
  });

  const config = {
    maxWebWorkers: navigator.hardwareConcurrency || 1,
    startWebWorkersOnDemand: true,
    taskConfiguration: {
      decodeTask: {
        initializeCodecsOnStartup: false,
        usePDFJS: false,
      },
    },
  };
  cornerstoneWADOImageLoader.webWorkerManager.initialize(config);
  initialized = true;
}

interface DicomViewerProps {
  url: string;
  onClose: () => void;
}

export function DicomViewer({ url, onClose }: DicomViewerProps) {
  const viewerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState('Wwwc');

  useEffect(() => {
    initCornerstone();

    const element = viewerRef.current;
    if (!element) return;

    cornerstone.enable(element);

    const loadAndDisplayImage = async () => {
      try {
        setLoading(true);
        // Add wadouri: prefix for cornerstone web loader
        const imageId = `wadouri:${url}`;
        const image = await cornerstone.loadImage(imageId);
        
        cornerstone.displayImage(element, image);

        // Setup tools
        const WwwcTool = cornerstoneTools.WwwcTool;
        const PanTool = cornerstoneTools.PanTool;
        const ZoomTool = cornerstoneTools.ZoomTool;

        cornerstoneTools.addTool(WwwcTool);
        cornerstoneTools.addTool(PanTool);
        cornerstoneTools.addTool(ZoomTool);

        cornerstoneTools.setToolActive('Wwwc', { mouseButtonMask: 1 }); // Left click Default
        cornerstoneTools.setToolActive('Zoom', { mouseButtonMask: 2 }); // Right click
        cornerstoneTools.setToolActive('Pan', { mouseButtonMask: 4 }); // Middle click

        setLoading(false);
      } catch (err: any) {
        console.error('DICOM Error:', err);
        setError('Error al cargar la imagen DICOM. Formato no soportado o archivo corrupto.');
        setLoading(false);
      }
    };

    loadAndDisplayImage();

    const resizeHandler = () => {
      if (element) cornerstone.resize(element);
    };
    window.addEventListener('resize', resizeHandler);

    return () => {
      window.removeEventListener('resize', resizeHandler);
      cornerstone.disable(element);
    };
  }, [url]);

  const handleToolChange = (toolName: string) => {
    // Desactivate previous
    cornerstoneTools.setToolActive(activeTool, { mouseButtonMask: 0 });
    // Activate new
    cornerstoneTools.setToolActive(toolName, { mouseButtonMask: 1 });
    setActiveTool(toolName);
  };

  const handleReset = () => {
    const element = viewerRef.current;
    if (element) cornerstone.reset(element);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex flex-col backdrop-blur-sm">
      <div className="flex items-center justify-between p-4 bg-slate-900/50 border-b border-white/10 text-white">
        <div className="flex items-center gap-4">
          <h2 className="font-bold text-lg">Visor de Imagenología (DICOM)</h2>
          <div className="h-6 w-px bg-white/20 mx-2" />
          <div className="flex gap-2">
            <button
              onClick={() => handleToolChange('Wwwc')}
              className={`p-2 rounded-lg transition flex items-center gap-2 text-sm ${activeTool === 'Wwwc' ? 'bg-mdc-teal text-slate-900 font-bold' : 'bg-slate-800 hover:bg-slate-700'}`}
              title="Brillo / Contraste"
            >
              <Contrast className="w-4 h-4" />
              Contraste
            </button>
            <button
              onClick={() => handleToolChange('Pan')}
              className={`p-2 rounded-lg transition flex items-center gap-2 text-sm ${activeTool === 'Pan' ? 'bg-mdc-teal text-slate-900 font-bold' : 'bg-slate-800 hover:bg-slate-700'}`}
              title="Mover"
            >
              <Move className="w-4 h-4" />
              Mover
            </button>
            <button
              onClick={() => handleToolChange('Zoom')}
              className={`p-2 rounded-lg transition flex items-center gap-2 text-sm ${activeTool === 'Zoom' ? 'bg-mdc-teal text-slate-900 font-bold' : 'bg-slate-800 hover:bg-slate-700'}`}
              title="Zoom"
            >
              <ZoomIn className="w-4 h-4" />
              Zoom
            </button>
            <button
              onClick={handleReset}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 transition flex items-center gap-2 text-sm"
              title="Restaurar vista"
            >
              <RotateCcw className="w-4 h-4" />
              Resetear
            </button>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-full hover:bg-white/20 text-slate-300 hover:text-white transition"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      <div className="flex-1 relative">
        {loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-white z-10 bg-black/50">
            <Loader2 className="w-12 h-12 animate-spin text-mdc-teal mb-4" />
            <p className="font-bold">Decodificando imagen DICOM...</p>
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-white z-10 bg-black/50">
            <div className="p-6 bg-red-950/80 border border-red-500 rounded-xl max-w-md text-center space-y-4">
              <p className="font-bold text-red-200">{error}</p>
              <button onClick={onClose} className="px-4 py-2 bg-slate-800 rounded-lg hover:bg-slate-700">
                Cerrar
              </button>
            </div>
          </div>
        )}
        <div 
          ref={viewerRef} 
          className="w-full h-full cursor-crosshair"
          onContextMenu={(e) => e.preventDefault()} // prevent right click menu
        />
      </div>
    </div>
  );
}
