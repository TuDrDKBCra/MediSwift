import { useState } from 'react';
import { VADEMECUM_CATALOG, type DrugMonograph } from '../../constants/vademecum';
import type { Theme } from '../../types';
import { Search, X, BookOpen, AlertTriangle, ShieldAlert } from '../../constants/icons';

interface Props {
  theme: Theme;
  onClose: () => void;
  onSelectDrug?: (drugName: string) => void;
}

export function VademecumViewerModal({ theme, onClose, onSelectDrug }: Props) {
  const [search, setSearch] = useState('');
  const [selectedDrug, setSelectedDrug] = useState<DrugMonograph>(VADEMECUM_CATALOG[0]);

  const filtered = VADEMECUM_CATALOG.filter((d) =>
    d.nombreGenerico.toLowerCase().includes(search.toLowerCase()) ||
    (d.nombreComercial && d.nombreComercial.toLowerCase().includes(search.toLowerCase())) ||
    d.categoria.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className={`w-full max-w-4xl rounded-2xl border shadow-2xl overflow-hidden ${theme.panel} flex flex-col h-[85vh]`}>
        {/* Header */}
        <div className="p-4 sm:p-5 border-b flex items-center justify-between gap-3 bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-500/20 text-teal-300 border border-teal-500/40">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Vademécum Hospitalario & Farmacopea</h3>
              <p className="text-xs text-slate-300">Fichas técnicas, posología, ajuste renal e interacciones</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Split */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
          {/* Left Column: Search & List */}
          <div className="w-full md:w-80 border-r flex flex-col bg-slate-50 dark:bg-slate-900/40 p-3 border-slate-200 dark:border-slate-800">
            <div className="relative mb-3">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar fármaco o categoría…"
                className={`w-full pl-9 pr-3 py-2 text-xs border rounded-xl ${theme.input}`}
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5">
              {filtered.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDrug(d)}
                  className={`w-full text-left p-2.5 rounded-xl text-xs transition ${
                    selectedDrug.id === d.id
                      ? 'bg-mdc-blue text-white font-bold shadow-sm'
                      : 'hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <p className="font-extrabold truncate">{d.nombreGenerico}</p>
                  <p className={`text-[10px] truncate ${selectedDrug.id === d.id ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                    {d.categoria}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Right Column: Monograph Detail */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {selectedDrug && (
              <div className="space-y-4">
                <div className="border-b pb-3 border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30">
                      {selectedDrug.categoria}
                    </span>
                    <span className="text-xs text-slate-400">Vías: {selectedDrug.via.join(', ')}</span>
                  </div>
                  <h2 className="text-xl font-black text-slate-900 dark:text-white mt-1">
                    {selectedDrug.nombreGenerico}
                  </h2>
                  {selectedDrug.nombreComercial && (
                    <p className="text-xs text-slate-500">Nombres comerciales: {selectedDrug.nombreComercial}</p>
                  )}
                </div>

                {/* Mecanismo */}
                <div>
                  <h4 className="text-xs font-bold uppercase text-slate-400">Mecanismo de Acción</h4>
                  <p className="text-xs mt-1 text-slate-700 dark:text-slate-300">{selectedDrug.mecanismo}</p>
                </div>

                {/* Dosis */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                    <span className="text-[10px] font-extrabold uppercase text-slate-400 block">Dosis Adulto</span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{selectedDrug.dosisAdulto}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                    <span className="text-[10px] font-extrabold uppercase text-slate-400 block">Dosis Máxima</span>
                    <span className="text-xs font-bold text-red-600 dark:text-red-400">{selectedDrug.dosisMaxima}</span>
                  </div>
                </div>

                {/* Ajuste Renal */}
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Ajuste en Insuficiencia Renal</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] pt-1">
                    <div>
                      <span className="text-[9px] uppercase block text-slate-500">TFG &gt; 50</span>
                      <span className="font-semibold">{selectedDrug.ajusteRenal.tfgMayor50}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase block text-slate-500">TFG 10-50</span>
                      <span className="font-semibold">{selectedDrug.ajusteRenal.tfg10a50}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase block text-slate-500">TFG &lt; 10</span>
                      <span className="font-semibold text-red-600">{selectedDrug.ajusteRenal.tfgMenor10}</span>
                    </div>
                  </div>
                </div>

                {/* Interacciones y Contraindicaciones */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 space-y-1">
                    <div className="flex items-center gap-1 text-red-600 font-bold">
                      <ShieldAlert className="w-4 h-4" />
                      <span>Contraindicaciones</span>
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-slate-300 text-[11px]">
                      {selectedDrug.contraindicaciones.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3 rounded-xl bg-orange-500/10 border border-orange-500/25 space-y-1">
                    <div className="flex items-center gap-1 text-orange-600 font-bold">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Interacciones Graves</span>
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-slate-300 text-[11px]">
                      {selectedDrug.interaccionesGrave.map((ig, i) => (
                        <li key={i}>{ig}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/60">
          <button type="button" onClick={onClose} className="his-btn-secondary text-xs px-4 py-2">
            Cerrar
          </button>
          {onSelectDrug && selectedDrug && (
            <button
              type="button"
              onClick={() => {
                onSelectDrug(selectedDrug.nombreGenerico);
                onClose();
              }}
              className="px-4 py-2 rounded-xl bg-mdc-blue text-white font-bold text-xs shadow transition"
            >
              Seleccionar este medicamento
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
