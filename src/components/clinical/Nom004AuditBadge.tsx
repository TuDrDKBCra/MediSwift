import { useState, useMemo, useRef, useEffect } from 'react';
import type { Patient } from '../../types';
import type { NotaMedicaNom004 } from '../../types/nom004';
import { Nom004AuditEngine } from '../../services/clinicalEngine/nom004Audit';
import { ShieldCheck, AlertTriangle, CheckCircle, ChevronDown, ChevronUp } from 'lucide-react';

interface Props {
  patient: Patient;
  nota: Partial<NotaMedicaNom004>;
  modalidad?: 'adulto' | 'pediatrico' | 'rn';
  className?: string;
}

export function Nom004AuditBadge({
  patient,
  nota,
  modalidad = 'adulto',
  className = '',
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  const audit = useMemo(() => {
    return Nom004AuditEngine.auditExpediente(patient, nota, modalidad);
  }, [patient, nota, modalidad]);

  const badgeColor = useMemo(() => {
    if (audit.score >= 90) return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30';
    if (audit.score >= 70) return 'bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30';
    if (audit.score >= 50) return 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30';
    return 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30';
  }, [audit.score]);

  return (
    <div ref={containerRef} className={`relative inline-block text-xs ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-bold transition-all shadow-xs hover:opacity-90 ${badgeColor}`}
        title="Auditoría de Calidad Clínica"
      >
        <ShieldCheck className="w-3.5 h-3.5" />
        <span>Calidad: {audit.score}%</span>
        {audit.faltantesCriticos.length > 0 && (
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
        )}
        {isOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-80 max-h-96 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 p-3 space-y-2.5 text-slate-800 dark:text-slate-200">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <span className="font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Calidad Clínica ({audit.nivel})
            </span>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
              {audit.score} / 100 pts
            </span>
          </div>

          {audit.faltantesCriticos.length > 0 && (
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-lg p-2 space-y-1">
              <div className="flex items-center gap-1 text-rose-700 dark:text-rose-300 font-bold text-[11px]">
                <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                <span>Campos Obligatorios Faltantes:</span>
              </div>
              <ul className="text-[11px] text-rose-600 dark:text-rose-300 list-disc list-inside space-y-0.5">
                {audit.faltantesCriticos.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
            {audit.items.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-1.5 py-1 text-[11px] border-b border-slate-50 dark:border-slate-800/50 last:border-0"
              >
                {item.cumplido ? (
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0 mt-0.5" />
                ) : (
                  <span className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-slate-600 flex-shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  <p className={item.cumplido ? 'text-slate-400 line-through' : 'text-slate-800 dark:text-slate-200 font-medium'}>
                    {item.label}
                  </p>
                  {item.observacion && (
                    <p className="text-[10px] text-amber-600 dark:text-amber-400">{item.observacion}</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <p className="text-[10px] text-slate-400 text-center italic pt-1">
            Los borradores se guardan automáticamente sin bloquear el flujo.
          </p>
        </div>
      )}
    </div>
  );
}
