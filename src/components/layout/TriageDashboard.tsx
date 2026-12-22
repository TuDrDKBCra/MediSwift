import React, { useMemo, useState } from 'react';
import type { Patient, Theme } from '../../types';
import { 
  AlertTriangle, 
  Clock, 
  Stethoscope,
  Search,
  User
} from 'lucide-react';
import { formatReceptionDateTime, formatWaitDuration, waitMinutesSince } from '../../utils/datetime';
import { DateValue } from '../ui/DateValue';
import { displayFolio } from '../../utils/patientFolio';
import { isWaitingStatus } from '../../constants/patientStatus';

interface Props {
  theme: Theme;
  patients: Patient[];
  onSelectPatient: (id: string) => void;
  onCodeRed: () => void;
}

const TRIAGE_LEVELS = {
  Rojo: { color: 'bg-red-600', text: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200 dark:border-red-800', label: 'Resucitación', time: 0 },
  Naranja: { color: 'bg-orange-500', text: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200 dark:border-orange-800', label: 'Emergencia', time: 10 },
  Amarillo: { color: 'bg-yellow-400', text: 'text-yellow-700', bg: 'bg-yellow-50', border: 'border-yellow-200 dark:border-yellow-800', label: 'Urgencia', time: 30 },
  Verde: { color: 'bg-emerald-500', text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200 dark:border-emerald-800', label: 'Urgencia Menor', time: 120 },
  Azul: { color: 'bg-blue-500', text: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200 dark:border-blue-800', label: 'No Urgencia', time: 240 },
};

export function TriageDashboard({ theme: _theme, patients, onSelectPatient, onCodeRed }: Props) {
  const [query, setQuery] = useState('');
  // Cola de espera: quien ya está en consulta, ambulatorio u hospitalizado no espera turno.
  const activePatients = useMemo(() => {
    return patients.filter((p) => !p.anulado && p.estado !== 'Alta' && isWaitingStatus(p.estado));
  }, [patients]);

  const sortedPatients = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const visible = needle
      ? activePatients.filter((patient) => {
          const folio = displayFolio(patient).toLowerCase();
          const name = (patient.nombre || '').toLowerCase();
          return name.includes(needle) || folio.includes(needle);
        })
      : activePatients;
    return [...visible].sort((a, b) => {
      const order = { Rojo: 1, Naranja: 2, Amarillo: 3, Verde: 4, Azul: 5 };
      const rankA = order[a.prioridad as keyof typeof order] || 99;
      const rankB = order[b.prioridad as keyof typeof order] || 99;
      if (rankA !== rankB) return rankA - rankB;
      
      const waitA = waitMinutesSince(a.fechaIngreso, a.horaRecepcion) ?? -1;
      const waitB = waitMinutesSince(b.fechaIngreso, b.horaRecepcion) ?? -1;
      return waitB - waitA; // Longest wait first
    });
  }, [activePatients, query]);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-100 dark:bg-slate-900 p-4 lg:p-6">
      <div className="max-w-7xl mx-auto w-full space-y-6">
        
        {/* Header Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-white tracking-tight flex items-center gap-2">
              <Stethoscope className="w-7 h-7 text-indigo-600 dark:text-indigo-400" />
              Sala de Espera y Triage
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Clasificación de prioridad clínica y asignación de cubículos</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onCodeRed}
              className="inline-flex items-center gap-2 min-h-11 px-4 py-2 rounded-lg border border-red-700/70 bg-red-950/40 text-red-100 hover:bg-red-900/60 font-bold text-sm transition"
              title="Activar código rojo"
            >
              <AlertTriangle className="w-4 h-4" />
              Código rojo
            </button>
          </div>
        </div>

        {/* Dashboard Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          {Object.entries(TRIAGE_LEVELS).map(([level, config]) => {
            const count = activePatients.filter(p => p.prioridad === level).length;
            return (
              <div key={level} className={`rounded-2xl p-4 border shadow-sm flex flex-col items-center text-center ${config.bg} ${config.border}`}>
                <div className={`w-12 h-12 rounded-full ${config.color} text-white flex items-center justify-center mb-3 shadow-inner`}>
                  <span className="font-black text-xl">{count}</span>
                </div>
                <h3 className={`font-black text-sm uppercase tracking-wider ${config.text}`}>{level}</h3>
                <span className={`text-xs font-semibold opacity-75 mt-1 ${config.text}`}>{config.label}</span>
                <span className={`text-[10px] font-mono mt-2 bg-white/50 px-2 py-1 rounded-full ${config.text}`}>Max: {config.time} min</span>
              </div>
            );
          })}
        </div>

        {/* Patient List */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
            <h2 className="font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <User className="w-5 h-5 text-slate-400" />
              Pacientes en Espera ({sortedPatients.length})
            </h2>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder=""
                aria-label="Buscar paciente por nombre o folio"
                className="w-56 sm:w-72 pl-9 pr-4 py-2 min-h-11 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
          </div>
          
          <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
            {sortedPatients.length === 0 ? (
              <div className="p-8 text-center text-slate-500 dark:text-slate-400">No hay pacientes en sala de espera.</div>
            ) : (
              sortedPatients.map(patient => {
                const triage = TRIAGE_LEVELS[patient.prioridad as keyof typeof TRIAGE_LEVELS] || { color: 'bg-slate-300', text: 'text-slate-600', bg: 'bg-slate-50', time: 0 };
                const waitMins = waitMinutesSince(patient.fechaIngreso, patient.horaRecepcion);
                const isOverdue = waitMins != null && triage.time > 0 && waitMins > triage.time;
                
                return (
                  <div key={patient.id} 
                    onClick={() => onSelectPatient(patient.id)}
                    className="p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-700/50 transition cursor-pointer group"
                  >
                    <div className="flex items-center gap-4">
                      <div className={`w-4 h-14 rounded-full ${triage.color} shadow-sm`} />
                      <div>
                        <h3 className="font-bold text-slate-800 dark:text-white text-lg group-hover:text-indigo-600 transition">{patient.nombre}</h3>
                        <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                          <span className={`font-bold ${triage.text}`}>{patient.prioridad || 'Sin Triage'}</span>
                          <span>•</span>
                          <span>Folio: {displayFolio(patient)}</span>
                          {patient.medicoAtencion && (
                            <>
                              <span>•</span>
                              <span className="flex items-center gap-1"><Stethoscope className="w-3 h-3"/> {patient.medicoAtencion}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <div className={`flex items-center gap-1.5 font-mono text-sm ${isOverdue ? 'text-red-600 font-bold animate-pulse motion-reduce:animate-none' : 'text-slate-600 dark:text-slate-300'}`}>
                          <Clock className="w-4 h-4" />
                          {formatWaitDuration(waitMins)}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">Esperando desde <DateValue value={formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion).full} /></div>
                      </div>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onSelectPatient(patient.id);
                        }}
                        className="min-h-11 px-4 py-2 rounded-lg font-bold text-sm bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition"
                      >
                        Atender
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
