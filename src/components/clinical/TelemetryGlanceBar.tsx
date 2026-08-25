import { useMemo } from 'react';
import type { Patient, Theme } from '../../types';
import {
  Activity,
  AlertTriangle,
  ShieldCheck,
  Zap,
} from '../../constants/icons';

interface Props {
  patient: Patient;
  theme: Theme;
  onOpenCalculators?: () => void;
  className?: string;
}

export function TelemetryGlanceBar({
  patient,
  theme,
  onOpenCalculators,
  className = '',
}: Props) {
  const signos = patient.signosVitales || {};

  // Cálculos hemodinámicos y fisiológicos
  const telemetry = useMemo(() => {
    let pas: number | null = null;
    let pad: number | null = null;
    let pam: number | null = null;
    let shockIndex: number | null = null;

    if (signos.ta && signos.ta.includes('/')) {
      const parts = signos.ta.split('/').map((s) => Number(s.trim()));
      if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1]) && parts[0] > 0 && parts[1] > 0) {
        pas = parts[0];
        pad = parts[1];
        pam = Math.round((2 * pad + pas) / 3);

        const fcNum = Number(signos.fc);
        if (!isNaN(fcNum) && fcNum > 0) {
          shockIndex = Number((fcNum / pas).toFixed(2));
        }
      }
    }

    // SatO2
    const sat = Number(signos.satO2);
    let satLevel: 'normal' | 'leve' | 'severo' | null = null;
    if (!isNaN(sat) && sat > 0) {
      if (sat >= 95) satLevel = 'normal';
      else if (sat >= 90) satLevel = 'leve';
      else satLevel = 'severo';
    }

    // Temp
    const temp = Number(signos.temp);
    let tempLevel: 'hipotermia' | 'normal' | 'febricula' | 'fiebre' | null = null;
    if (!isNaN(temp) && temp > 0) {
      if (temp < 35.5) tempLevel = 'hipotermia';
      else if (temp <= 37.4) tempLevel = 'normal';
      else if (temp <= 37.9) tempLevel = 'febricula';
      else tempLevel = 'fiebre';
    }

    // Glucosa
    const gluc = Number(signos.glucosa);
    let glucLevel: 'hipo' | 'normal' | 'hiper_leve' | 'hiper_severa' | null = null;
    if (!isNaN(gluc) && gluc > 0) {
      if (gluc < 70) glucLevel = 'hipo';
      else if (gluc <= 140) glucLevel = 'normal';
      else if (gluc <= 200) glucLevel = 'hiper_leve';
      else glucLevel = 'hiper_severa';
    }

    // Glasgow parse from triage notes or default
    let gcs: number | null = null;
    const triageStr = (signos.notasTriage || '').toLowerCase();
    const gcsMatch = triageStr.match(/glasgow[:\s]+(\d{1,2})\/15/);
    if (gcsMatch && gcsMatch[1]) {
      gcs = parseInt(gcsMatch[1], 10);
    }

    // Alergias
    const nomAlergias = patient.historiaClinicaNom004?.alergias || '';
    const patAlergias = patient.historiaClinicaNom004?.antecedentesPersonalesPatologicos || '';
    const fullAllergyStr = `${nomAlergias} ${patAlergias}`.trim();
    const hasKnownAllergies =
      Boolean(fullAllergyStr) &&
      !fullAllergyStr.toLowerCase().includes('negad') &&
      !fullAllergyStr.toLowerCase().includes('ningun') &&
      !fullAllergyStr.toLowerCase().includes('ninguna') &&
      !fullAllergyStr.toLowerCase().includes('desconoce');

    return {
      pas,
      pad,
      pam,
      shockIndex,
      isShockAlert: Boolean(shockIndex && shockIndex > 0.9),
      sat,
      satLevel,
      temp,
      tempLevel,
      gluc,
      glucLevel,
      gcs,
      hasKnownAllergies,
      allergyText: fullAllergyStr || 'Negadas / Sin registro',
    };
  }, [signos, patient.historiaClinicaNom004]);

  return (
    <div
      className={`rounded-2xl border transition-all shadow-sm ${theme.panelAlt} ${theme.border} ${className}`}
      role="region"
      aria-label="Barra de Telemetría Fisiológica y Alertas Clínicas"
    >
      <div className="p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        {/* Encabezado e indicador del paciente */}
        <div className="flex items-center gap-2.5 min-w-[200px]">
          <div className="p-2 rounded-xl bg-mdc-blue/10 dark:bg-mdc-blue/20 text-mdc-blue dark:text-mdc-teal">
            <Activity className="w-5 h-5 animate-pulse" strokeWidth={2} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Telemetría en Vivo
              </span>
              {telemetry.isShockAlert && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-red-600 text-white shadow-md animate-pulse ring-2 ring-red-400">
                  <AlertTriangle className="w-3 h-3" />
                  SHOCK INDEX &gt; 0.9
                </span>
              )}
            </div>
            <p className={`text-[11px] font-medium ${theme.muted}`}>
              {patient.nombre} · {patient.edad} años · {patient.prioridad ? `Triage ${patient.prioridad}` : 'Triage estándar'}
            </p>
          </div>
        </div>

        {/* Bloques de métricas fisiológicas elevadas Material 3 */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Presión Arterial & PAM */}
          <div
            className={`px-3 py-2 rounded-xl border flex flex-col justify-center min-w-[100px] ${
              telemetry.pas && telemetry.pas >= 180
                ? 'bg-red-500/10 border-red-500/40 text-red-700 dark:text-red-300'
                : telemetry.pam && telemetry.pam < 65
                ? 'bg-amber-500/10 border-amber-500/40 text-amber-700 dark:text-amber-300'
                : `${theme.panel} ${theme.border}`
            }`}
          >
            <span className={`text-[10px] font-bold uppercase tracking-wider ${theme.muted}`}>
              T/A · PAM
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100 font-mono">
                {signos.ta || '--/--'}
              </span>
              {telemetry.pam && (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-mdc-blue/15 text-mdc-blue dark:text-mdc-teal font-mono">
                  {telemetry.pam} PAM
                </span>
              )}
            </div>
          </div>

          {/* Frecuencia Cardíaca e Índice de Choque */}
          <div
            className={`px-3 py-2 rounded-xl border flex flex-col justify-center min-w-[95px] ${
              telemetry.isShockAlert
                ? 'bg-red-600 text-white font-bold shadow-md animate-pulse ring-2 ring-red-400'
                : `${theme.panel} ${theme.border}`
            }`}
          >
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                telemetry.isShockAlert ? 'text-white/90' : theme.muted
              }`}
            >
              FC · Shock
            </span>
            <div className="flex items-baseline gap-1.5">
              <span
                className={`text-xs sm:text-sm font-extrabold font-mono ${
                  telemetry.isShockAlert ? 'text-white' : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {signos.fc ? `${signos.fc} lpm` : '--'}
              </span>
              {telemetry.shockIndex && (
                <span
                  className={`text-[10px] font-black px-1.5 py-0.2 rounded font-mono ${
                    telemetry.isShockAlert
                      ? 'bg-white text-red-700'
                      : 'bg-emerald-500/10 text-emerald-600'
                  }`}
                  title="Índice de Choque = FC / PAS"
                >
                  SI: {telemetry.shockIndex}
                </span>
              )}
            </div>
          </div>

          {/* Oximetría SpO2 */}
          <div
            className={`px-3 py-2 rounded-xl border flex flex-col justify-center min-w-[85px] ${
              telemetry.satLevel === 'severo'
                ? 'bg-red-500/15 border-red-500 text-red-600 dark:text-red-400 animate-pulse'
                : telemetry.satLevel === 'leve'
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                : `${theme.panel} ${theme.border}`
            }`}
          >
            <span className={`text-[10px] font-bold uppercase tracking-wider ${theme.muted}`}>
              SpO₂
            </span>
            <div className="flex items-center gap-1">
              <span className="text-xs sm:text-sm font-extrabold font-mono text-slate-900 dark:text-slate-100">
                {signos.satO2 ? `${signos.satO2}%` : '--'}
              </span>
              {telemetry.satLevel === 'severo' && (
                <span className="text-[9px] font-black text-red-600 uppercase">O₂ Urgente</span>
              )}
            </div>
          </div>

          {/* Temperatura */}
          <div
            className={`px-3 py-2 rounded-xl border flex flex-col justify-center min-w-[85px] ${
              telemetry.tempLevel === 'fiebre'
                ? 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300 font-bold'
                : telemetry.tempLevel === 'febricula'
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                : telemetry.tempLevel === 'hipotermia'
                ? 'bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-300'
                : `${theme.panel} ${theme.border}`
            }`}
          >
            <span className={`text-[10px] font-bold uppercase tracking-wider ${theme.muted}`}>
              Temp
            </span>
            <span className="text-xs sm:text-sm font-extrabold font-mono text-slate-900 dark:text-slate-100">
              {signos.temp ? `${signos.temp} °C` : '--'}
            </span>
          </div>

          {/* Glucemia Capilar */}
          <div
            className={`px-3 py-2 rounded-xl border flex flex-col justify-center min-w-[90px] ${
              telemetry.glucLevel === 'hipo' || telemetry.glucLevel === 'hiper_severa'
                ? 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300 font-bold'
                : telemetry.glucLevel === 'hiper_leve'
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                : `${theme.panel} ${theme.border}`
            }`}
          >
            <span className={`text-[10px] font-bold uppercase tracking-wider ${theme.muted}`}>
              Glucemia
            </span>
            <span className="text-xs sm:text-sm font-extrabold font-mono text-slate-900 dark:text-slate-100">
              {signos.glucosa ? `${signos.glucosa} mg/dL` : '--'}
            </span>
          </div>

          {/* Escala de Glasgow (GCS) */}
          <div className={`px-3 py-2 rounded-xl border flex flex-col justify-center min-w-[85px] ${theme.panel} ${theme.border}`}>
            <span className={`text-[10px] font-bold uppercase tracking-wider ${theme.muted}`}>
              Glasgow
            </span>
            <span className="text-xs sm:text-sm font-extrabold font-mono text-mdc-blue dark:text-mdc-teal">
              {telemetry.gcs ? `${telemetry.gcs}/15` : '15/15'}
            </span>
          </div>

          {/* Allergy Shield */}
          <div
            className={`px-3 py-2 rounded-xl border flex items-center gap-2 min-h-[44px] ${
              telemetry.hasKnownAllergies
                ? 'bg-red-600/15 border-2 border-red-500 text-red-700 dark:text-red-300 font-bold shadow-xs'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
            }`}
            title={`Alergias del paciente: ${telemetry.allergyText}`}
          >
            <ShieldCheck
              className={`w-4 h-4 shrink-0 ${
                telemetry.hasKnownAllergies ? 'text-red-600 animate-pulse' : 'text-emerald-600'
              }`}
            />
            <div className="text-[11px] leading-tight">
              <span className="block font-black uppercase">
                {telemetry.hasKnownAllergies ? '⚠️ ALERGIAS' : '🛡️ Sin Alergias'}
              </span>
              <span className="text-[10px] truncate max-w-[120px] block opacity-80">
                {telemetry.hasKnownAllergies ? telemetry.allergyText : 'Negadas'}
              </span>
            </div>
          </div>

          {/* Calculadoras Médicas Quick Trigger */}
          {onOpenCalculators && (
            <button
              type="button"
              onClick={onOpenCalculators}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold shadow-xs transition"
              title="Abrir calculadoras médicas (CKD-EPI, Cockcroft-Gault, Déficit Agua, Alvarado, CURB-65)"
            >
              <Zap className="w-4 h-4 text-amber-400" />
              <span className="hidden md:inline">Calculadoras</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
