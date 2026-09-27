import fs from 'fs';

let hcSuite = fs.readFileSync('src/components/clinical/HistoriaClinicaSuite.tsx', 'utf-8');

if (!hcSuite.includes('const [zoomLevel, setZoomLevel] = useState(1);')) {
  hcSuite = hcSuite.replace(
    'const [isClosing, setIsClosing] = useState(false);',
    'const [isClosing, setIsClosing] = useState(false);\n  const [zoomLevel, setZoomLevel] = useState(1);'
  );
  
  hcSuite = hcSuite.replace(
    "import { X, Save, Printer, Trash2, ArrowLeft, History, FileText, CheckCircle2 } from 'lucide-react';",
    "import { X, Save, Printer, Trash2, ArrowLeft, History, FileText, CheckCircle2, ZoomIn, ZoomOut, Maximize } from 'lucide-react';"
  );
  
  hcSuite = hcSuite.replace(
    /<div id="printable-area" className="flex-1 bg-white dark:bg-slate-800 shadow-xl(.*?)">/,
    '<div id="printable-area" className="flex-1 bg-white dark:bg-slate-800 shadow-xl$1" style={{ transform: `scale(${zoomLevel})`, transformOrigin: "top center", transition: "transform 0.2s" }}>'
  );
  
  const zoomBar = `
        <div className="sticky top-4 z-[90] mx-auto w-max mb-4 bg-slate-900/80 backdrop-blur-md rounded-full shadow-lg border border-slate-700/50 flex items-center p-1.5 gap-1 print:hidden">
          <button onClick={() => setZoomLevel(z => Math.max(0.5, z - 0.1))} className="p-2 hover:bg-white/10 rounded-full text-slate-300 hover:text-white transition" title="Reducir">
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold text-slate-300 w-12 text-center">{Math.round(zoomLevel * 100)}%</span>
          <button onClick={() => setZoomLevel(z => Math.min(2, z + 0.1))} className="p-2 hover:bg-white/10 rounded-full text-slate-300 hover:text-white transition" title="Aumentar">
            <ZoomIn className="w-4 h-4" />
          </button>
          <div className="w-px h-4 bg-slate-700 mx-1"></div>
          <button onClick={() => setZoomLevel(1)} className="p-2 hover:bg-white/10 rounded-full text-slate-300 hover:text-white transition" title="Restablecer">
            <Maximize className="w-4 h-4" />
          </button>
        </div>
        `;
        
  hcSuite = hcSuite.replace(
    /<div id="printable-area"/,
    zoomBar + '\n        <div id="printable-area"'
  );

  fs.writeFileSync('src/components/clinical/HistoriaClinicaSuite.tsx', hcSuite, 'utf-8');
}
console.log('Phase 4.1 Complete');
