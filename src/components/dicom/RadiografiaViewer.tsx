// Visor de una placa DICOM.
// Cornerstone 2 ya está cargado en index.html (cornerstone, dicom-parser y el
// loader WADO). Este componente no instala otra copia: usa esas mismas librerías.
// Cornerstone crea su propio <canvas> dentro del div; por eso el ref apunta a un div.

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

type CornerstoneApi = {
  enable: (el: HTMLElement) => void;
  disable: (el: HTMLElement) => void;
  loadImage: (imageId: string) => Promise<{ windowWidth?: number; windowCenter?: number }>;
  displayImage: (el: HTMLElement, image: unknown) => void;
  getViewport: (el: HTMLElement) => {
    scale: number;
    voi: { windowWidth: number; windowCenter: number };
  };
  setViewport: (el: HTMLElement, viewport: unknown) => void;
  resize: (el: HTMLElement) => void;
  reset: (el: HTMLElement) => void;
};

type LoaderApi = {
  external: { cornerstone: unknown; dicomParser: unknown };
  webWorkerManager: { initialize: (config: unknown) => void };
};

function leerLibrerias() {
  const ventana = window as unknown as {
    cornerstone?: CornerstoneApi;
    cornerstoneWADOImageLoader?: LoaderApi;
    dicomParser?: unknown;
  };
  return ventana;
}

let loaderListo = false;

function prepararLoader() {
  if (loaderListo) return;
  const { cornerstone, cornerstoneWADOImageLoader, dicomParser } = leerLibrerias();
  if (!cornerstone || !cornerstoneWADOImageLoader || !dicomParser) {
    throw new Error('Cornerstone no está cargado. Revisa las etiquetas script de index.html.');
  }
  cornerstoneWADOImageLoader.external.cornerstone = cornerstone;
  cornerstoneWADOImageLoader.external.dicomParser = dicomParser;
  try {
    cornerstoneWADOImageLoader.webWorkerManager.initialize({
      maxWebWorkers: 1,
      startWebWorkersOnDemand: true,
    });
  } catch {
    // El otro visor de la misma página ya arrancó los workers.
  }
  loaderListo = true;
}

type Props = {
  /** URL https del archivo .dcm. Tiene que permitir lectura desde el navegador. */
  dicomUrl: string;
  onClose: () => void;
};

export function RadiografiaViewer({ dicomUrl, onClose }: Props) {
  const contenedorRef = useRef<HTMLDivElement | null>(null);
  // Ventana y escala originales de la placa, para que los sliders partan de ahí.
  const baseRef = useRef({ ww: 400, wc: 40, scale: 1 });
  const [contraste, setContraste] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [mensaje, setMensaje] = useState('Cargando placa…');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const elemento = contenedorRef.current;
    if (!elemento || !dicomUrl) return;

    let cancelado = false;
    const { cornerstone } = leerLibrerias();

    (async () => {
      try {
        setError(null);
        setMensaje('Cargando placa…');
        prepararLoader();
        if (!cornerstone) throw new Error('cornerstone no está en window');
        cornerstone.enable(elemento);

        // "wadouri:" indica que la URL es un DICOM suelto, no un estudio WADO-RS.
        const imagen = await cornerstone.loadImage(`wadouri:${dicomUrl}`);
        if (cancelado) return;
        cornerstone.displayImage(elemento, imagen);

        const vista = cornerstone.getViewport(elemento);
        baseRef.current = {
          ww: vista.voi.windowWidth || imagen.windowWidth || 400,
          wc: vista.voi.windowCenter || imagen.windowCenter || 40,
          scale: vista.scale || 1,
        };
        setContraste(1);
        setZoom(1);
        setMensaje('');
      } catch (causa) {
        console.error(causa);
        if (!cancelado) {
          setError('No se pudo abrir el DICOM. Revisa la URL, el CORS del bucket y que el archivo sea una placa procesada.');
          setMensaje('');
        }
      }
    })();

    const alRedimensionar = () => {
      const api = leerLibrerias().cornerstone;
      if (api && contenedorRef.current) api.resize(contenedorRef.current);
    };
    window.addEventListener('resize', alRedimensionar);

    return () => {
      cancelado = true;
      window.removeEventListener('resize', alRedimensionar);
      const api = leerLibrerias().cornerstone;
      if (api) api.disable(elemento);
    };
  }, [dicomUrl]);

  useEffect(() => {
    const elemento = contenedorRef.current;
    const cornerstone = leerLibrerias().cornerstone;
    if (!elemento || !cornerstone || mensaje || error) return;

    const vista = cornerstone.getViewport(elemento);
    // Menos ancho de ventana = más contraste. El centro se queda en el de la placa.
    vista.voi.windowWidth = Math.max(1, baseRef.current.ww / contraste);
    vista.voi.windowCenter = baseRef.current.wc;
    vista.scale = baseRef.current.scale * zoom;
    cornerstone.setViewport(elemento, vista);
  }, [contraste, zoom, mensaje, error]);

  function alGirarRueda(evento: React.WheelEvent) {
    evento.preventDefault();
    setZoom((actual) => {
      const siguiente = actual * (evento.deltaY > 0 ? 0.9 : 1.1);
      return Math.min(8, Math.max(0.2, Number(siguiente.toFixed(2))));
    });
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex flex-col">
      <div className="flex items-center gap-4 p-3 bg-slate-900 text-white border-b border-white/10">
        <span className="font-bold">Placa DICOM</span>
        <label className="text-sm flex items-center gap-2">
          Contraste
          <input
            type="range"
            min={0.2}
            max={3}
            step={0.05}
            value={contraste}
            onChange={(e) => setContraste(Number(e.target.value))}
          />
        </label>
        <label className="text-sm flex items-center gap-2">
          Zoom {zoom.toFixed(2)}×
          <input
            type="range"
            min={0.2}
            max={8}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
        </label>
        <button
          type="button"
          className="text-sm px-3 py-1 rounded bg-slate-800"
          onClick={() => {
            setContraste(1);
            setZoom(1);
          }}
        >
          Restablecer
        </button>
        <button type="button" className="ml-auto p-2" onClick={onClose} aria-label="Cerrar visor">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="relative flex-1 min-h-0">
        {mensaje && <p className="absolute z-10 p-4 text-white">{mensaje}</p>}
        {error && <p className="absolute z-10 p-4 text-red-300 max-w-lg">{error}</p>}
        <div
          ref={contenedorRef}
          onWheel={alGirarRueda}
          onContextMenu={(e) => e.preventDefault()}
          className="w-full h-full"
        />
      </div>
    </div>
  );
}
