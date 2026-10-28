import React, { useState, useEffect } from 'react';
import { Globe, ExternalLink, X, Check, Search, BookOpen } from 'lucide-react';
import { registrarFrecuenciaCie } from '../../utils/cie10Search';

export interface Cie11WhoModalProps {
  isOpen: boolean;
  initialQuery?: string;
  onClose: () => void;
  onSelectDiagnosis: (entry: { code: string; desc: string }) => void;
}

export const Cie11WhoModal: React.FC<Cie11WhoModalProps> = ({
  isOpen,
  initialQuery = '',
  onClose,
  onSelectDiagnosis,
}) => {
  const [searchTerm, setSearchTerm] = useState(initialQuery);
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSearchTerm(initialQuery);
      setCode('');
      setDescription('');
    }
  }, [isOpen, initialQuery]);

  if (!isOpen) return null;

  const handleOpenWhoBrowser = () => {
    const q = encodeURIComponent(searchTerm.trim());
    const url = q
      ? `https://icd.who.int/browse/2024-01/mms/es#/search/${q}`
      : 'https://icd.who.int/browse/2024-01/mms/es';
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleInsert = () => {
    const trimmedCode = code.trim().toUpperCase();
    const trimmedDesc = description.trim();
    if (!trimmedCode && !trimmedDesc) return;

    registrarFrecuenciaCie(trimmedCode);
    onSelectDiagnosis({
      code: trimmedCode || 'CIE-11',
      desc: trimmedDesc || trimmedCode,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cie11-modal-title"
    >
      <div className="relative w-full max-w-xl bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800">
        {/* Cabecera */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-sky-50 to-indigo-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-sky-600 text-white shadow-sm">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 id="cie11-modal-title" className="text-base font-bold text-slate-900">
                Clasificación Internacional CIE-11 (OMS)
              </h2>
              <p className="text-xs text-slate-500">
                Navegador oficial en español de la Organización Mundial de la Salud
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            title="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenido */}
        <div className="p-5 space-y-5">
          {/* Bloque 1: Búsqueda y enlace OMS */}
          <div className="p-4 rounded-lg bg-sky-50/70 border border-sky-100 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-sky-900 uppercase tracking-wide flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-sky-600" />
                Paso 1: Consultar en la OMS
              </span>
              <span className="text-[11px] text-sky-700 bg-sky-100 px-2 py-0.5 rounded font-mono">
                icd.who.int
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Consulte el navegador web interactivo de la OMS con más de 35,000 entidades, subtipos clínicos y códigos poscoordinados en español:
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleOpenWhoBrowser();
                    }
                  }}
                  placeholder="Ej. rodilla, dorsalgia, migraña..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800"
                />
              </div>
              <button
                type="button"
                onClick={handleOpenWhoBrowser}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4" />
                Abrir Navegador OMS
              </button>
            </div>
          </div>

          {/* Bloque 2: Registro directo */}
          <div className="space-y-3">
            <span className="text-xs font-semibold text-slate-700 uppercase tracking-wide block">
              Paso 2: Registrar diagnóstico seleccionado
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-1">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Código CIE-11
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Ej. FA80.0"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono uppercase text-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Descripción clínica
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ej. Osteoartritis primaria de rodilla"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Pie de acciones */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 bg-slate-50 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!code.trim() && !description.trim()}
            onClick={handleInsert}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg shadow-sm transition-colors"
          >
            <Check className="w-4 h-4" />
            Insertar en Historia Clínica
          </button>
        </div>
      </div>
    </div>
  );
};
