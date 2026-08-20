import { useMemo } from 'react';
import type { Patient, Theme } from '../../types';
import { Activity, Clock } from '../../constants/icons';

interface Props {
  patients: Patient[];
  theme: Theme;
  onSelectPatient: (id: string) => void;
  onQuickFilter: (key: string, value: string) => void;
}

export function AnalyticsTriageFlow({
  patients,
  theme,
  onSelectPatient,
  onQuickFilter,
}: Props) {
  // Grupos demográficos
  const demographics = useMemo(() => {
    let pediatricos = 0; // < 18
    let adultosJovenes = 0; // 18 - 39
    let adultosMedios = 0; // 40 - 59
    let adultosMayores = 0; // 60+
    let hombres = 0;
    let mujeres = 0;

    patients.forEach((p) => {
      if (p.sexo === 'M') hombres++;
      else if (p.sexo === 'F') mujeres++;

      if (p.edad != null) {
        if (p.edad < 18) pediatricos++;
        else if (p.edad < 40) adultosJovenes++;
        else if (p.edad < 60) adultosMedios++;
        else adultosMayores++;
      } else {
        adultosMedios++;
      }
    });

    const maxAgeGroup = Math.max(pediatricos, adultosJovenes, adultosMedios, adultosMayores, 1);

    return {
      pediatricos,
      adultosJovenes,
      adultosMedios,
      adultosMayores,
      hombres,
      mujeres,
      maxAgeGroup,
    };
  }, [patients]);

  // Distribución por estado de flujo
  const statusFlow = useMemo(() => {
    const counts: Record<Patient['estado'], number> = {
      'Espera Triage': 0,
      'En Consulta': 0,
      'Espera Aseguradora': 0,
      'Hospitalizado': 0,
      'Ambulatorio': 0,
      'Alta': 0,
    };

    patients.forEach((p) => {
      if (counts[p.estado] !== undefined) {
        counts[p.estado]++;
      }
    });

    return counts;
  }, [patients]);

  return (
    <div className="space-y-6">
      {/* 1. Flujo de Estados de Atención (Embudo Hospitalario) */}
      <div className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} shadow-sm space-y-4`}>
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-mdc-blue" />
              Embudo y Estado de Flujo de Atención en Urgencias
            </h3>
            <p className={`text-xs ${theme.muted}`}>
              Transición de pacientes desde su recepción hasta el egreso hospitalario
            </p>
          </div>
          <span className="text-xs font-bold text-slate-500">
            Total: {patients.length} pacientes
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
          {[
            { key: 'Espera Triage', label: '1. Espera Triage', color: 'bg-amber-500', border: 'border-amber-500/30' },
            { key: 'En Consulta', label: '2. En Consulta', color: 'bg-blue-500', border: 'border-blue-500/30' },
            { key: 'Espera Aseguradora', label: '3. Aseguradora', color: 'bg-purple-500', border: 'border-purple-500/30' },
            { key: 'Hospitalizado', label: '4. Hospitalizado', color: 'bg-rose-500', border: 'border-rose-500/30' },
            { key: 'Ambulatorio', label: '5. Ambulatorio', color: 'bg-teal-500', border: 'border-teal-500/30' },
            { key: 'Alta', label: '6. Alta / Egresado', color: 'bg-emerald-500', border: 'border-emerald-500/30' },
          ].map((step) => {
            const count = statusFlow[step.key as Patient['estado']] || 0;
            const pct = ((count / (patients.length || 1)) * 100).toFixed(0);

            return (
              <div
                key={step.key}
                onClick={() => onQuickFilter('status', step.key)}
                className={`p-3.5 rounded-xl border ${step.border} bg-slate-50 dark:bg-slate-800/60 cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition`}
              >
                <span className="text-[10px] uppercase font-extrabold text-slate-500 block truncate">
                  {step.label}
                </span>
                <div className="text-xl font-black mt-1 text-slate-900 dark:text-white">
                  {count}
                </div>
                <div className="flex items-center gap-1.5 mt-2">
                  <div className="flex-1 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div className={`h-full ${step.color} rounded-full`} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-[10px] font-bold text-slate-500">{pct}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Pirámide Demográfica y Clasificación Triage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Grupos Etarios y Género */}
        <div className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} shadow-sm space-y-4`}>
          <div className="flex justify-between items-center">
            <h3 className="text-base font-black text-slate-900 dark:text-white">
              Pirámide Demográfica por Grupo Etario
            </h3>
            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="text-blue-500">♂ {demographics.hombres} Masc.</span>
              <span className="text-pink-500">♀ {demographics.mujeres} Fem.</span>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            {[
              { label: 'Pediátricos (< 18 años)', count: demographics.pediatricos, color: 'bg-indigo-500' },
              { label: 'Adultos Jóvenes (18 - 39 años)', count: demographics.adultosJovenes, color: 'bg-teal-500' },
              { label: 'Adultos Medios (40 - 59 años)', count: demographics.adultosMedios, color: 'bg-blue-500' },
              { label: 'Adultos Mayores (60+ años)', count: demographics.adultosMayores, color: 'bg-amber-500' },
            ].map((g) => {
              const pct = ((g.count / demographics.maxAgeGroup) * 100).toFixed(0);
              const share = ((g.count / (patients.length || 1)) * 100).toFixed(1);

              return (
                <div key={g.label} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span>{g.label}</span>
                    <span className={theme.muted}>
                      {g.count} pac. ({share}%)
                    </span>
                  </div>
                  <div className="w-full h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${g.color} rounded-full transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Triage Manchester con Severidad */}
        <div className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} shadow-sm space-y-4`}>
          <div className="flex justify-between items-center">
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-red-500" />
              Severidad Triage Manchester & Protocolo de Espera
            </h3>
          </div>

          <div className="space-y-3 pt-2">
            {[
              {
                prioridad: 'Rojo',
                titulo: 'Nivel 1 · Reanimación / Emergencia Vital',
                tiempoMeta: 'Atención inmediata (0 min)',
                color: 'bg-red-600',
                border: 'border-red-500/30',
                bg: 'bg-red-500/10',
                count: patients.filter((p) => p.prioridad === 'Rojo').length,
              },
              {
                prioridad: 'Amarillo',
                titulo: 'Nivel 2 · Urgencia Calificada',
                tiempoMeta: 'Atención prioritaria (< 15 min)',
                color: 'bg-amber-500',
                border: 'border-amber-500/30',
                bg: 'bg-amber-500/10',
                count: patients.filter((p) => p.prioridad === 'Amarillo').length,
              },
              {
                prioridad: 'Verde',
                titulo: 'Nivel 3 · No Urgente / Atención General',
                tiempoMeta: 'Consulta estándar (< 45 min)',
                color: 'bg-emerald-500',
                border: 'border-emerald-500/30',
                bg: 'bg-emerald-500/10',
                count: patients.filter((p) => p.prioridad === 'Verde').length,
              },
            ].map((t) => {
              const pct = ((t.count / (patients.length || 1)) * 100).toFixed(1);
              return (
                <div
                  key={t.prioridad}
                  onClick={() => onQuickFilter('triage', t.prioridad)}
                  className={`p-3.5 rounded-xl border ${t.border} ${t.bg} flex items-center justify-between cursor-pointer hover:shadow-md transition`}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${t.color}`} />
                      <span className="text-xs font-black text-slate-900 dark:text-white">{t.titulo}</span>
                    </div>
                    <span className="text-[10px] text-slate-500 font-semibold block">{t.tiempoMeta}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-black text-slate-900 dark:text-white">{t.count}</span>
                    <span className="text-[10px] text-slate-500 font-bold block">{pct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Pacientes Críticos en Cola Activa */}
      {patients.some((p) => p.prioridad === 'Rojo' && p.estado !== 'Alta') && (
        <div className="p-4 rounded-2xl bg-red-600/10 border-2 border-red-500 text-red-950 dark:text-red-100 space-y-2">
          <div className="flex items-center gap-2 font-black text-sm text-red-600 dark:text-red-400">
            <Activity className="w-4 h-4 animate-spin" />
            <span>Pacientes en Triage Rojo que Requieren Atención Crítica Inmediata:</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1">
            {patients
              .filter((p) => p.prioridad === 'Rojo' && p.estado !== 'Alta')
              .map((p) => (
                <div
                  key={p.id}
                  onClick={() => onSelectPatient(p.id)}
                  className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-red-300 dark:border-red-800 flex items-center justify-between cursor-pointer hover:shadow"
                >
                  <div>
                    <span className="font-black text-xs block text-slate-900 dark:text-white">{p.nombre}</span>
                    <span className="text-[10px] text-slate-500">{p.edad} años · {p.estado}</span>
                  </div>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded bg-red-600 text-white">
                    Ver Expediente
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
