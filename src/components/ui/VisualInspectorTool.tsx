import { useState, useEffect } from 'react';
import { 
  Crosshair, 
  X, 
  Copy, 
  Check, 
  MapPin, 
  Sparkles, 
  ChevronRight,
  Trash2,
} from 'lucide-react';

interface MarkedPin {
  id: string;
  num: number;
  selector: string;
  label: string;
  instruction: string;
  x: number;
  y: number;
}

interface AssistantSuggestion {
  id: string;
  category: 'accesibilidad' | 'disposicion' | 'ergonomia';
  title: string;
  selector?: string;
  description: string;
  suggestedAction: string;
}

const DEFAULT_SUGGESTIONS: AssistantSuggestion[] = [
  {
    id: 'sug-1',
    category: 'accesibilidad',
    title: 'Ratio de contraste en chips de estatus',
    selector: '[role="status"], .status-chip',
    description: 'Asegurar que los textos secundarios sobre fondos oscuros cumplan con el ratio 4.5:1 (WCAG AA).',
    suggestedAction: 'Aumentar luminosidad de texto o fondo para maximizar legibilidad.'
  },
  {
    id: 'sug-2',
    category: 'disposicion',
    title: 'Expansión de Calendario en Agenda Completa',
    selector: '.agenda-container, [data-testid="calendar-view"]',
    description: 'El calendario cuenta con botón de pantalla completa para aprovechar monitores panorámicos de enfermería.',
    suggestedAction: 'Utilizar el modo "Pantalla Completa" para evitar colapso de filas.'
  },
  {
    id: 'sug-3',
    category: 'ergonomia',
    title: 'Delegación de Médico Tratante',
    selector: '[aria-label="Médico asignado"]',
    description: 'La asignación de médico permanece protegida y solo puede ser modificada por personal con permiso delegado.',
    suggestedAction: 'Verificar en el módulo de Usuarios que el personal asignado cuente con el check activo.'
  }
];

export function VisualInspectorTool() {
  const [isActive, setIsActive] = useState(false);
  const [activeTab, setActiveTab] = useState<'señalador' | 'sugerencias'>('señalador');
  const [hoveredRect, setHoveredRect] = useState<DOMRect | null>(null);
  const [hoveredLabel, setHoveredLabel] = useState<string>('');
  const [selectedElement, setSelectedElement] = useState<{
    rect: DOMRect;
    tag: string;
    text: string;
    selector: string;
    label: string;
  } | null>(null);
  const [userNote, setUserNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [pins, setPins] = useState<MarkedPin[]>([]);

  // Helper para generar selector legible
  const getElementMeta = (el: HTMLElement) => {
    const tag = el.tagName.toLowerCase();
    const id = el.id ? `#${el.id}` : '';
    const role = el.getAttribute('role') ? `[role="${el.getAttribute('role')}"]` : '';
    const ariaLabel = el.getAttribute('aria-label') ? `[aria="${el.getAttribute('aria-label')}"]` : '';
    const text = (el.innerText || el.textContent || '').trim().slice(0, 45);
    
    let label = `${tag.toUpperCase()}`;
    if (el.getAttribute('aria-label')) {
      label = `${tag.toUpperCase()}: "${el.getAttribute('aria-label')}"`;
    } else if (text) {
      label = `${tag.toUpperCase()}: "${text.length > 25 ? text.slice(0, 25) + '…' : text}"`;
    } else if (el.id) {
      label = `${tag.toUpperCase()} #${el.id}`;
    }

    const selector = `${tag}${id}${role}${ariaLabel}`;
    return { tag, text, selector, label, rect: el.getBoundingClientRect() };
  };

  // Manejador de movimiento de cursor en modo señalador
  useEffect(() => {
    if (!isActive) {
      setHoveredRect(null);
      setHoveredLabel('');
      return;
    }

    const handleMouseMove = (e: MouseEvent) => {
      if (selectedElement) return; // Si ya hay uno seleccionado en modal, pausar hover
      const target = e.target as HTMLElement | null;
      if (!target || target.closest('[data-inspector-ui="true"]')) {
        setHoveredRect(null);
        setHoveredLabel('');
        return;
      }

      const meta = getElementMeta(target);
      setHoveredRect(meta.rect);
      setHoveredLabel(meta.label);
    };

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.closest('[data-inspector-ui="true"]')) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      const meta = getElementMeta(target);
      setSelectedElement({
        rect: meta.rect,
        tag: meta.tag,
        text: meta.text,
        selector: meta.selector,
        label: meta.label,
      });
      setUserNote('');
      setCopied(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedElement) {
          setSelectedElement(null);
        } else {
          setIsActive(false);
        }
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('click', handleClick, { capture: true });
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('click', handleClick, { capture: true });
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isActive, selectedElement]);

  // Atajo de teclado global: Alt + S para activar/desactivar
  useEffect(() => {
    const handleGlobalShortcuts = (e: KeyboardEvent) => {
      if (e.altKey && (e.key.toLowerCase() === 's' || e.key.toLowerCase() === 'i')) {
        e.preventDefault();
        setIsActive((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalShortcuts);
    return () => window.removeEventListener('keydown', handleGlobalShortcuts);
  }, []);

  const handleCopyRequest = () => {
    if (!selectedElement) return;
    const formatted = `[CAMBIO DE UI SOLICITADO]:
- Elemento señalado: ${selectedElement.label}
- Selector/Ubicación: ${selectedElement.selector}
- Texto o contenido: "${selectedElement.text}"
- Lo que quiero cambiar: ${userNote.trim() || 'Ajustar aspecto y accesibilidad de este elemento.'}`;

    navigator.clipboard.writeText(formatted).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    });
  };

  const handleAddPin = () => {
    if (!selectedElement) return;
    const newPin: MarkedPin = {
      id: `pin-${Date.now()}`,
      num: pins.length + 1,
      selector: selectedElement.selector,
      label: selectedElement.label,
      instruction: userNote.trim() || 'Modificación solicitada con cursor',
      x: selectedElement.rect.left + window.scrollX + (selectedElement.rect.width / 2),
      y: selectedElement.rect.top + window.scrollY,
    };
    setPins((prev) => [...prev, newPin]);
    handleCopyRequest();
    setSelectedElement(null);
  };

  const handleFocusSuggestion = (selector?: string) => {
    if (!selector) return;
    try {
      const el = document.querySelector(selector) as HTMLElement | null;
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const meta = getElementMeta(el);
        setHoveredRect(meta.rect);
        setHoveredLabel(meta.label);
        setTimeout(() => {
          setHoveredRect(null);
        }, 4000);
      }
    } catch {
      // Selector simplificado
    }
  };

  return (
    <>
      {/* 1. Recuadro resaltador de hover sobre el elemento */}
      {isActive && hoveredRect && !selectedElement && (
        <div
          data-inspector-ui="true"
          style={{
            position: 'fixed',
            top: hoveredRect.top,
            left: hoveredRect.left,
            width: hoveredRect.width,
            height: hoveredRect.height,
            border: '2px solid #00D4B2',
            backgroundColor: 'rgba(0, 212, 178, 0.12)',
            borderRadius: '6px',
            pointerEvents: 'none',
            zIndex: 99990,
            boxShadow: '0 0 16px rgba(0, 212, 178, 0.4)',
            transition: 'all 0.08s ease-out',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: '-26px',
              left: '0px',
              backgroundColor: '#0A2540',
              color: '#00D4B2',
              fontSize: '11px',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: '4px',
              whiteSpace: 'nowrap',
              boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
              border: '1px solid #00D4B2',
            }}
          >
            🎯 Haz clic para señalar: {hoveredLabel}
          </div>
        </div>
      )}

      {/* 2. Pines marcados en la pantalla */}
      {pins.map((pin) => (
        <div
          key={pin.id}
          data-inspector-ui="true"
          style={{
            position: 'absolute',
            top: pin.y - 12,
            left: pin.x - 12,
            zIndex: 99980,
          }}
          className="group"
        >
          <div className="w-6 h-6 rounded-full bg-rose-600 text-white font-black text-xs flex items-center justify-center shadow-lg border-2 border-white animate-bounce cursor-pointer">
            {pin.num}
          </div>
          <div className="hidden group-hover:block absolute bottom-7 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[11px] p-2 rounded-lg shadow-xl border border-slate-700 whitespace-nowrap z-50">
            <strong className="block text-teal-300">{pin.label}</strong>
            <span>{pin.instruction}</span>
          </div>
        </div>
      ))}

      {/* 3. Modal / Popover cuando el usuario hace clic en un elemento */}
      {selectedElement && (
        <div
          data-inspector-ui="true"
          className="fixed inset-0 z-[99995] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div className="w-full max-w-md bg-slate-900 border border-teal-500/50 rounded-2xl p-5 shadow-2xl text-white space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-teal-500/20 text-teal-400 border border-teal-500/30">
                  <Crosshair className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-teal-300">Elemento señalado con cursor</h3>
                  <p className="text-xs text-slate-400 font-mono">{selectedElement.selector}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedElement(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700 text-xs space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-bold tracking-wider block">Vista previa del elemento:</span>
              <p className="font-bold text-slate-100">{selectedElement.label}</p>
              {selectedElement.text && (
                <p className="text-slate-300 text-[11px] italic line-clamp-2">"{selectedElement.text}"</p>
              )}
            </div>

            {/* Opciones rápidas de cambio */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wide">
                ¿Qué deseas cambiar de este elemento?
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {[
                  'Hacerlo más grande',
                  'Cambiar color',
                  'Aumentar contraste',
                  'Mover de lugar',
                  'Quitar o simplificar',
                  'Cambiar texto'
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setUserNote((prev) => (prev ? `${prev}, ${chip.toLowerCase()}` : chip))}
                    className="text-[10px] font-semibold px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-teal-300 transition"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
              <textarea
                value={userNote}
                onChange={(e) => setUserNote(e.target.value)}
                placeholder="Escribe aquí tu observación (ej. Quiero que este botón esté a la derecha y tenga letra más grande)..."
                rows={3}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
              />
            </div>

            {/* Botones de acción */}
            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={handleAddPin}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 flex items-center gap-1.5 transition"
              >
                <MapPin className="w-3.5 h-3.5 text-rose-400" />
                <span>Dejar Pin 📍</span>
              </button>

              <button
                type="button"
                onClick={handleCopyRequest}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition shadow-lg ${
                  copied
                    ? 'bg-emerald-600 text-white'
                    : 'bg-teal-500 hover:bg-teal-400 text-slate-950'
                }`}
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? '¡Copiado para el chat!' : 'Copiar para el Asistente'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Barra flotante del Asistente y Señalador en esquina inferior */}
      <div
        data-inspector-ui="true"
        className="fixed bottom-4 right-4 z-[99990] flex flex-col items-end gap-2 pointer-events-auto"
      >
        {/* Banner informativo cuando el modo señalador está activo */}
        {isActive && !selectedElement && (
          <div className="bg-gradient-to-r from-slate-950 to-[#0A2540] border-2 border-teal-400 text-white p-3 rounded-2xl shadow-2xl max-w-sm animate-in slide-in-from-bottom duration-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-400 animate-ping" />
                <span className="text-xs font-black text-teal-300 uppercase tracking-wider">
                  Modo Señalador Activo
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsActive(false)}
                className="text-slate-400 hover:text-white p-0.5"
                title="Desactivar señalador (Esc)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-slate-300">
              Pasa el cursor sobre cualquier botón, título o tarjeta y <strong>haz clic</strong> para indicarme qué deseas cambiar.
            </p>
            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-800">
              <span>Atajo: <strong>Alt + S</strong></span>
              {pins.length > 0 && (
                <span className="text-rose-400 font-bold">{pins.length} pin(s) marcados</span>
              )}
            </div>
          </div>
        )}

        {/* Panel desplegable de Sugerencias en Vivo del Asistente */}
        {activeTab === 'sugerencias' && (
          <div className="w-80 bg-slate-900 border border-slate-700 rounded-2xl p-4 shadow-2xl text-white space-y-3 animate-in slide-in-from-bottom duration-150">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <h4 className="text-xs font-bold text-white">Sugerencias en Vivo</h4>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('señalador')}
                className="text-slate-400 hover:text-white p-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {DEFAULT_SUGGESTIONS.map((sug) => (
                <div
                  key={sug.id}
                  onClick={() => handleFocusSuggestion(sug.selector)}
                  className="p-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 cursor-pointer transition space-y-1 group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-teal-400">
                      {sug.category}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-teal-300 transition-transform group-hover:translate-x-0.5" />
                  </div>
                  <h5 className="text-xs font-bold text-slate-100">{sug.title}</h5>
                  <p className="text-[11px] text-slate-400 leading-snug">{sug.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Botón principal flotante */}
        <div className="flex items-center gap-2">
          {pins.length > 0 && (
            <button
              type="button"
              onClick={() => setPins([])}
              title="Limpiar marcadores de pantalla"
              className="p-2.5 rounded-full bg-slate-800 hover:bg-rose-950 text-slate-300 hover:text-rose-300 border border-slate-700 shadow-xl transition"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab((prev) => (prev === 'sugerencias' ? 'señalador' : 'sugerencias'))}
            className="px-3 py-2 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-400 text-xs font-bold shadow-xl flex items-center gap-1.5 transition"
            title="Ver sugerencias visuales del Asistente"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sugerencias</span>
          </button>

          <button
            type="button"
            onClick={() => setIsActive((prev) => !prev)}
            className={`px-4 py-2.5 rounded-full text-xs font-black shadow-2xl flex items-center gap-2 transition cursor-pointer border ${
              isActive
                ? 'bg-teal-400 text-slate-950 border-teal-300 ring-4 ring-teal-400/30'
                : 'bg-slate-900 hover:bg-slate-800 text-teal-300 border-teal-500/40 hover:border-teal-400'
            }`}
            title="Activar / Desactivar Señalador Visual con Cursor (Alt + S)"
          >
            <Crosshair className={`w-4 h-4 ${isActive ? 'animate-spin' : ''}`} />
            <span>{isActive ? 'Señalando con Cursor...' : '🎯 Señalar con Cursor'}</span>
          </button>
        </div>
      </div>
    </>
  );
}
