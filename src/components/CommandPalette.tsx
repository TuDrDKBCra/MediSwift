import { useState, useEffect, useMemo, useRef } from 'react';
import type { Patient, Theme } from '../types';
import { displayFolio } from '../utils/patientFolio';
import { ageLabel } from '../utils/patientAge';
import { prioridadStyles } from '../theme/hospitalTheme';
import { Search, User, ArrowRight, X } from '../constants/icons';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  patients: Patient[];
  theme: Theme;
  onSelectPatient: (patientId: string) => void;
}

export function CommandPalette({
  isOpen,
  onClose,
  patients,
  theme,
  onSelectPatient,
}: Props) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return patients.slice(0, 8);
    return patients
      .filter((p) => {
        const nameMatch = (p.nombre || '').toLowerCase().includes(q);
        const folioMatch = displayFolio(p).toLowerCase().includes(q);
        const idMatch = (p.id || '').toLowerCase().includes(q);
        const curpMatch = ((p as { curp?: string }).curp || '').toLowerCase().includes(q);
        const camaMatch = (String(p.camaLabel || p.cama || p.habitacion || '')).toLowerCase().includes(q);
        const diagMatch = (typeof p.diagnostico === 'string' ? p.diagnostico : '').toLowerCase().includes(q) ||
          ((p.historiaClinicaNom004 as { diagnostico?: string } | undefined)?.diagnostico || '').toLowerCase().includes(q);
        const aseMatch = (p.aseguradora || '').toLowerCase().includes(q);
        return nameMatch || folioMatch || idMatch || curpMatch || camaMatch || diagMatch || aseMatch;
      })
      .slice(0, 10);
  }, [patients, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [filtered]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length,
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filtered[selectedIndex]) {
          onSelectPatient(filtered[selectedIndex].id);
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filtered, selectedIndex, onSelectPatient, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col ${theme.panel} ${theme.border} animate-in zoom-in-95 duration-150`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra de Búsqueda */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-5 h-5 text-blue-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre, folio, CURP, cama o diagnóstico… (Ctrl + K)"
            className="flex-1 bg-transparent border-none outline-hidden text-sm font-semibold placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Lista de Resultados */}
        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 space-y-1">
              <User className="w-8 h-8 mx-auto opacity-30 mb-1" />
              <p className="font-bold">No se encontraron pacientes que coincidan.</p>
              <p className="opacity-70">Verifique el folio o nombre ingresado.</p>
            </div>
          ) : (
            filtered.map((p, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSelectPatient(p.id);
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full text-left p-3 rounded-xl transition flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                      <span className={`font-mono text-xs font-black ${isSelected ? 'text-white' : 'text-blue-600 dark:text-teal-400'}`}>
                        {displayFolio(p)}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${prioridadStyles[p.prioridad]}`}>
                        {p.prioridad}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                        {p.estado}
                      </span>
                    </div>
                    <p className="text-sm font-bold truncate">{p.nombre}</p>
                    <div className={`flex items-center gap-3 text-xs mt-0.5 ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                      <span>{ageLabel(p)}</span>
                      <span>·</span>
                      <span className="truncate">{p.aseguradora}</span>
                      {p.camaLabel && (
                        <>
                          <span>·</span>
                          <span>🛏️ {p.camaLabel}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className={`p-1.5 rounded-lg ${isSelected ? 'text-white' : 'text-slate-400'}`}>
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Pie de Atajos */}
        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span>Navegar con <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-mono text-[10px]">↑</kbd> <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-mono text-[10px]">↓</kbd></span>
          <span>Abrir con <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-mono text-[10px]">Enter</kbd></span>
        </div>
      </div>
    </div>
  );
}
