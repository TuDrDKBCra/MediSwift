import { useMemo } from 'react';
import type { Patient, Theme } from '../../types';
import { ShieldCheck } from '../../constants/icons';
import { ClinicalEngine } from '../../services/clinicalEngine';

interface Props {
  patients: Patient[];
  theme: Theme;
  onSelectPatient?: (id: string) => void;
}

export function AnalyticsQualityAudit({
  patients,
  theme,
  onSelectPatient: _onSelectPatient,
}: Props) {
  // Auditoría de calidad clínica de todos los pacientes en el conjunto de datos
  const auditSummary = useMemo(() => {
    let totalScore = 0;
    let aptosFirma = 0;
    let excelentes = 0; // >= 90
    let completos = 0; // 75 - 89
    let parciales = 0; // 50 - 74
    let incompletos = 0; // < 50

    const missingCie10: Patient[] = [];
    const missingVitals: Patient[] = [];
    const missingPadecimiento: Patient[] = [];

    patients.forEach((p) => {
      const nota = p.historiaClinicaNom004 || {
        codigoCie10: '',
        motivoConsulta: typeof p.diagnostico === 'string' ? p.diagnostico : '',
        padecimientoActual: typeof p.notaMedica === 'string' ? p.notaMedica : '',
        antecedentesHeredofamiliares: '',
        antecedentesPersonalesNoPatologicos: '',
        antecedentesPersonalesPatologicos: '',
        interrogatorioAparatosSistemas: '',
        exploracionFisica: '',
        estudiosAuxiliares: '',
        diagnostico: typeof p.diagnostico === 'string' ? p.diagnostico : '',
        pronostico: '',
        tratamientoPlan: typeof p.receta === 'string' ? p.receta : '',
      };

      const audit = ClinicalEngine.audit.auditExpediente(p, nota, 'adulto');
      totalScore += audit.score;

      if (audit.aptoParaFirma) aptosFirma++;
      if (audit.score >= 90) excelentes++;
      else if (audit.score >= 75) completos++;
      else if (audit.score >= 50) parciales++;
      else incompletos++;

      if (!nota.codigoCie10) missingCie10.push(p);
      if (!p.signosVitales?.ta && !p.signosVitales?.fc) missingVitals.push(p);
      if (!nota.padecimientoActual && !p.notaMedica) missingPadecimiento.push(p);
    });

    const promedioScore = Math.round(totalScore / (patients.length || 1));
    const aptosPct = ((aptosFirma / (patients.length || 1)) * 100).toFixed(1);

    return {
      promedioScore,
      aptosFirma,
      aptosPct,
      excelentes,
      completos,
      parciales,
      incompletos,
      missingCie10,
      missingVitals,
      missingPadecimiento,
    };
  }, [patients]);

  return (
    <div className="space-y-6">
      {/* 1. Score Global de Expediente Clínico y Resumen */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} border-l-4 border-l-blue-600`}>
          <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted} block`}>
            Cumplimiento de Expediente Clínico
          </span>
          <div className="text-2xl font-black mt-1 text-blue-600 dark:text-blue-400">
            {auditSummary.promedioScore}%
          </div>
          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1 block">
            Estándar de Calidad Clínica
          </span>
        </div>

        <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} border-l-4 border-l-emerald-500`}>
          <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted} block`}>
            Aptos para Firma Legal
          </span>
          <div className="text-2xl font-black mt-1 text-emerald-600 dark:text-emerald-400">
            {auditSummary.aptosFirma} pac.
          </div>
          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1 block">
            {auditSummary.aptosPct}% del censo auditado
          </span>
        </div>

        <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} border-l-4 border-l-amber-500`}>
          <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted} block`}>
            Expedientes Parciales
          </span>
          <div className="text-2xl font-black mt-1 text-amber-500">
            {auditSummary.parciales + auditSummary.incompletos}
          </div>
          <span className={`text-[11px] font-semibold ${theme.muted} mt-1 block`}>
            Requieren completar campos obligatorios
          </span>
        </div>

        <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} border-l-4 border-l-rose-500`}>
          <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted} block`}>
            Pendientes de Código CIE-10
          </span>
          <div className="text-2xl font-black mt-1 text-rose-600 dark:text-rose-400">
            {auditSummary.missingCie10.length}
          </div>
          <span className={`text-[11px] font-semibold ${theme.muted} mt-1 block`}>
            Requerido para aseguradoras
          </span>
        </div>
      </div>

      {/* 2. Distribución de Niveles de Calidad */}
      <div className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} shadow-sm space-y-4`}>
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              Distribución de Niveles de Calidad de Expediente Clínico
            </h3>
            <p className={`text-xs ${theme.muted}`}>
              Clasificación de expedientes según exhaustividad semiológica y normativa
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {[
            { label: 'Excelente (90 - 100%)', count: auditSummary.excelentes, color: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Completo (75 - 89%)', count: auditSummary.completos, color: 'bg-blue-500', text: 'text-blue-600 dark:text-blue-400' },
            { label: 'Parcial (50 - 74%)', count: auditSummary.parciales, color: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' },
            { label: 'Incompleto (< 50%)', count: auditSummary.incompletos, color: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400' },
          ].map((lvl) => {
            const pct = ((lvl.count / (patients.length || 1)) * 100).toFixed(1);
            return (
              <div
                key={lvl.label}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${lvl.color}`} />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{lvl.label}</span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className={`text-2xl font-black ${lvl.text}`}>{lvl.count}</span>
                  <span className="text-xs font-bold text-slate-400">{pct}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
