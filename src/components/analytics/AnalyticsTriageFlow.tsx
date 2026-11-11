import { useMemo } from 'react';
import type { Patient, Theme } from '../../types';
import { Activity, Clock } from '../../constants/icons';

interface Props {
  patients: Patient[];
  theme: Theme;
  onQuickFilter: (key: string, value: string) => void;
  onSelectPatient?: (id: string) => void;
}

export function AnalyticsTriageFlow({
  patients,
  theme,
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
    const counts: Record<string, number> = {
      Registrado: 0,
      'Pendiente de autorización': 0,
      'En toma de signos vitales': 0,
      'En consulta': 0,
      'En espera de medicamentos': 0,
      'En sala de espera': 0,
      Hospitalizado: 0,
      Ambulatorio: 0,
      Alta: 0,
    };

    patients.forEach((p) => {
      let st = p.estado;
      if (st === 'Espera Triage') st = 'Registrado';
      if (st === 'Espera Aseguradora') st = 'Pendiente de autorización';

      if (counts[st] !== undefined) {
        counts[st]++;
      } else {
        counts[st] = 1;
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
              Transición de pacientes desde su registro hasta el egreso hospitalario
            </p>
          </div>
          <span className="text-xs font-bold text-slate-500">
            Total: {patients.length} pacientes
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 pt-2">
          {[
            { key: 'Registrado', label: '1. Registrado', color: 'bg-blue-500', border: 'border-blue-500/30' },
            { key: 'Pendiente de autorización', label: '2. Pendiente Auth.', color: 'bg-amber-500', border: 'border-amber-500/30' },
            { key: 'En toma de signos vitales', label: '3. En Signos', color: 'bg-purple-500', border: 'border-purple-500/30' },
            { key: 'En consulta', label: '4. En Consulta', color: 'bg-teal-500', border: 'border-teal-500/30' },
            { key: 'En espera de medicamentos', label: '5. Espera Meds', color: 'bg-cyan-500', border: 'border-cyan-500/30' },
            { key: 'En sala de espera', label: 'Sala Espera', color: 'bg-slate-500', border: 'border-slate-500/30' },
            { key: 'Alta', label: '6. Alta', color: 'bg-emerald-500', border: 'border-emerald-500/30' },
          ].map((step) => {
            const count = statusFlow[step.key] || 0;
            const pct = ((count / (patients.length || 1)) * 100).toFixed(0);

            return (
              <div
                key={step.key}
                onClick={() => onQuickFilter('status', step.key)}
                className={`p-3 rounded-xl border ${step.border} bg-slate-50 dark:bg-slate-800/60 cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition`}
              >
                <span className="text-[10px] uppercase font-extrabold text-slate-500 block truncate" title={step.label}>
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
              <span className="text-blue-500">{demographics.hombres} Masc.</span>
              <span className="text-pink-500">{demographics.mujeres} Fem.</span>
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
              { level: 'Rojo', label: 'Nivel 1 - Reanimación (Inmediato)', target: '0 min', dot: 'bg-red-500' },
              { level: 'Amarillo', label: 'Nivel 2/3 - Urgencia / Emergencia', target: '< 30 min', dot: 'bg-amber-400' },
              { level: 'Verde', label: 'Nivel 4/5 - Urgencia Menor / No Urgente', target: '< 120 min', dot: 'bg-emerald-500' },
            ].map((t) => {
              const count = patients.filter((p) => p.prioridad === t.level).length;
              const pct = ((count / (patients.length || 1)) * 100).toFixed(1);

              return (
                <div
                  key={t.level}
                  onClick={() => onQuickFilter('triage', t.level)}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 flex justify-between items-center cursor-pointer hover:bg-blue-50/50 dark:hover:bg-slate-700/50 transition"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${t.dot} shrink-0`} />
                      <span>{t.label}</span>
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Meta de atención: {t.target}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-base font-black text-slate-900 dark:text-white">
                      {count}
                    </span>
                    <span className="text-[10px] text-slate-500 block">({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
