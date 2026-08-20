import { useMemo } from 'react';
import type { Patient, Theme } from '../../types';
import { Stethoscope } from '../../constants/icons';

interface Props {
  patients: Patient[];
  theme: Theme;
  onSelectPatient?: (id: string) => void;
  onQuickFilter?: (key: string, value: string) => void;
}

export function AnalyticsEpidemiology({
  patients,
  theme,
  onSelectPatient: _onSelectPatient,
  onQuickFilter: _onQuickFilter,
}: Props) {
  // Análisis epidemiológico por categoría clínica y código CIE-10
  const epiAnalysis = useMemo(() => {
    const categories: Record<
      string,
      { count: number; color: string; ciePrefix: string; patients: Patient[] }
    > = {
      'Traumatismos y Ortopedia (S00-T88)': { count: 0, color: 'bg-amber-500', ciePrefix: 'S', patients: [] },
      'Infecciones Respiratorias (J00-J99)': { count: 0, color: 'bg-sky-500', ciePrefix: 'J', patients: [] },
      'Enfermedades Cardiovasculares (I00-I99)': { count: 0, color: 'bg-rose-500', ciePrefix: 'I', patients: [] },
      'Enfermedades Metabólicas / DM (E00-E90)': { count: 0, color: 'bg-purple-500', ciePrefix: 'E', patients: [] },
      'Aparato Digestivo (K00-K93)': { count: 0, color: 'bg-emerald-500', ciePrefix: 'K', patients: [] },
      'Gineco-Obstetricia (O00-O99 / N00-N99)': { count: 0, color: 'bg-pink-500', ciePrefix: 'O', patients: [] },
      'Otras Causas / Sin Clasificar': { count: 0, color: 'bg-slate-500', ciePrefix: 'Z', patients: [] },
    };

    const topDiagnosesMap: Record<string, { count: number; cie: string; aseguradoras: Record<string, number> }> = {};

    patients.forEach((p) => {
      const rawDx = typeof p.diagnostico === 'string' ? p.diagnostico : typeof p.notaMedica === 'string' ? p.notaMedica : p.historiaClinicaNom004?.diagnostico || '';
      const dx = rawDx.trim();
      const cie = (p.historiaClinicaNom004?.codigoCie10 || '').toUpperCase();
      const dxName = dx || 'Causa general en estudio';
      const cleanDx = dxName.slice(0, 45);

      if (!topDiagnosesMap[cleanDx]) {
        topDiagnosesMap[cleanDx] = { count: 0, cie: cie || '—', aseguradoras: {} };
      }
      topDiagnosesMap[cleanDx].count++;
      const aseg = p.aseguradora || 'Particular';
      topDiagnosesMap[cleanDx].aseguradoras[aseg] = (topDiagnosesMap[cleanDx].aseguradoras[aseg] || 0) + 1;

      // Clasificación por categoría CIE
      const lower = (dx + ' ' + (p.mecanismo || '')).toLowerCase();
      if (cie.startsWith('S') || cie.startsWith('T') || lower.includes('fractura') || lower.includes('contusion') || lower.includes('trauma') || lower.includes('esguince') || lower.includes('choque') || lower.includes('accidente')) {
        categories['Traumatismos y Ortopedia (S00-T88)'].count++;
        categories['Traumatismos y Ortopedia (S00-T88)'].patients.push(p);
      } else if (cie.startsWith('J') || lower.includes('faring') || lower.includes('neumon') || lower.includes('bronq') || lower.includes('grip') || lower.includes('tos')) {
        categories['Infecciones Respiratorias (J00-J99)'].count++;
        categories['Infecciones Respiratorias (J00-J99)'].patients.push(p);
      } else if (cie.startsWith('I') || lower.includes('hipertens') || lower.includes('hta') || lower.includes('cardio') || lower.includes('infarto') || lower.includes('angina')) {
        categories['Enfermedades Cardiovasculares (I00-I99)'].count++;
        categories['Enfermedades Cardiovasculares (I00-I99)'].patients.push(p);
      } else if (cie.startsWith('E') || lower.includes('diabet') || lower.includes('glucosa') || lower.includes('tiroides')) {
        categories['Enfermedades Metabólicas / DM (E00-E90)'].count++;
        categories['Enfermedades Metabólicas / DM (E00-E90)'].patients.push(p);
      } else if (cie.startsWith('K') || lower.includes('gastro') || lower.includes('dolor abdominal') || lower.includes('apendic') || lower.includes('colitis') || lower.includes('gastritis')) {
        categories['Aparato Digestivo (K00-K93)'].count++;
        categories['Aparato Digestivo (K00-K93)'].patients.push(p);
      } else if (cie.startsWith('O') || cie.startsWith('N') || lower.includes('parto') || lower.includes('embarazo') || lower.includes('cesarea') || lower.includes('urinaria')) {
        categories['Gineco-Obstetricia (O00-O99 / N00-N99)'].count++;
        categories['Gineco-Obstetricia (O00-O99 / N00-N99)'].patients.push(p);
      } else {
        categories['Otras Causas / Sin Clasificar'].count++;
        categories['Otras Causas / Sin Clasificar'].patients.push(p);
      }
    });

    const topDiagnoses = Object.entries(topDiagnosesMap)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const maxCategoryCount = Math.max(...Object.values(categories).map((c) => c.count), 1);

    return { categories, topDiagnoses, maxCategoryCount };
  }, [patients]);

  return (
    <div className="space-y-6">
      {/* 1. Categorización de Morbilidad y Capítulos CIE-10 */}
      <div className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} shadow-sm space-y-4`}>
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-mdc-blue" />
              Morbilidad Hospitalaria por Capítulos CIE-10
            </h3>
            <p className={`text-xs ${theme.muted}`}>
              Distribución de patologías atendidas clasificadas por grupos nosológicos
            </p>
          </div>
          <span className="text-xs font-bold text-slate-500">
            {patients.length} episodios clínicos
          </span>
        </div>

        <div className="space-y-3 pt-2">
          {Object.entries(epiAnalysis.categories).map(([catName, catData]) => {
            const pct = ((catData.count / epiAnalysis.maxCategoryCount) * 100).toFixed(0);
            const share = ((catData.count / (patients.length || 1)) * 100).toFixed(1);

            return (
              <div key={catName} className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${catData.color}`} />
                    {catName}
                  </span>
                  <span className={theme.muted}>
                    {catData.count} casos ({share}%)
                  </span>
                </div>
                <div className="w-full h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${catData.color} rounded-full transition-all duration-500`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Top 8 Diagnósticos Frecuentes y Aseguradoras Relacionadas */}
      <div className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} shadow-sm space-y-4`}>
        <div className="flex justify-between items-center">
          <h3 className="text-base font-black text-slate-900 dark:text-white">
            Top Diagnósticos Frecuentes & Cruce con Aseguradoras
          </h3>
          <span className="text-xs text-slate-500 font-semibold">CIE-10 estructurado</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          {epiAnalysis.topDiagnoses.map((dx, idx) => {
            const primaryAseg = Object.entries(dx.aseguradoras).sort((a, b) => b[1] - a[1])[0];

            return (
              <div
                key={dx.name + idx}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 flex items-start justify-between gap-3 hover:shadow-sm transition"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-mdc-blue/10 text-mdc-blue font-black text-[10px] flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <h4 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                      {dx.name}
                    </h4>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                    {dx.cie && dx.cie !== '—' && (
                      <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 font-mono font-bold">
                        CIE: {dx.cie}
                      </span>
                    )}
                    {primaryAseg && (
                      <span className="px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-600 dark:text-purple-400 font-bold">
                        {primaryAseg[0]} ({primaryAseg[1]} pac.)
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-lg font-black text-slate-900 dark:text-white">
                    {dx.count}
                  </span>
                  <span className="text-[10px] text-slate-500 block font-bold">casos</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
