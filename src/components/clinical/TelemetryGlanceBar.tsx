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

    // Alergias (exclusivamente de campos de alergias, nunca mezclando APP)
    const directAlergias = typeof patient.alergias === 'string' ? patient.alergias.trim() : '';
    const nomAlergias =
      typeof patient.historiaClinicaNom004?.alergias === 'string'
        ? patient.historiaClinicaNom004.alergias.trim()
        : '';
    const acheData = (patient.acheSwift?.data || {}) as Record<string, unknown>;
    const acheAlergiasLista = typeof acheData.alergias_lista === 'string' ? acheData.alergias_lista.trim() : '';
    const acheAppAlergias = typeof acheData.app_alergias === 'string' ? acheData.app_alergias.trim() : '';

    const uniqueAllergyParts = Array.from(
      new Set([directAlergias, nomAlergias, acheAlergiasLista, acheAppAlergias].filter(Boolean)),
    );
    const fullAllergyStr = uniqueAllergyParts.join('; ').trim();
    const lowerAllergy = fullAllergyStr.toLowerCase();
    const isExplicitlyNegated =
      !fullAllergyStr ||
      /^(negad[ao]s?|ningun[ao]?|sin alergias?|no referid[ao]s?|desconoce|n\/a|-|—)[\s.,;]*$/i.test(lowerAllergy);
    const hasKnownAllergies = Boolean(fullAllergyStr) && !isExplicitlyNegated;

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
      allergyText: fullAllergyStr || 'Sin registro',
    };
  }, [signos, patient.alergias, patient.historiaClinicaNom004, patient.acheSwift]);

  return (
    <div
      className={`rounded-xl border ${theme.panelAlt} ${theme.border} ${className}`}
      role="region"
      aria-label="Signos vitales"
    >
      <div className="px-3 py-2 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 shrink-0">
          <Activity className="w-4 h-4 text-[#1F4E79] dark:text-blue-300" strokeWidth={2} />
          <span className={`text-[11px] font-bold uppercase tracking-wide ${theme.muted}`}>Signos</span>
          {telemetry.isShockAlert && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-red-700 text-white">
              <AlertTriangle className="w-3 h-3" />
              Shock index &gt; 0.9
            </span>
          )}
        </div>

        {/* Bloques de métricas fisiológicas elevadas Material 3 */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Presión Arterial & PAM */}
          <div
            className={`px-2 py-1.5 rounded-lg border flex flex-col justify-center min-w-[88px] ${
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
                ? 'bg-red-600 text-white font-bold shadow-md ring-2 ring-red-400'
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
                ? 'bg-red-500/15 border-red-500 text-red-600 dark:text-red-400'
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
              {telemetry.gcs ? `${telemetry.gcs}/15` : '--'}
            </span>
          </div>

          {/* Allergy Shield - Texto completo visible sin truncar ni animate-pulse */}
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
                telemetry.hasKnownAllergies ? 'text-red-600' : 'text-emerald-600'
              }`}
            />
            <div className="text-[11px] leading-tight max-w-[280px]">
              <span className="block font-black uppercase">
                {telemetry.hasKnownAllergies ? 'ALERGIAS' : 'Sin Alergias'}
              </span>
              <span className="text-[10px] block opacity-90 break-words font-semibold">
                {telemetry.hasKnownAllergies ? telemetry.allergyText : 'Negadas'}
              </span>
            </div>
          </div>

          {onOpenCalculators && (
            <button
              type="button"
              onClick={onOpenCalculators}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg border text-xs font-bold ${theme.border} ${theme.panel} ${theme.text}`}
              title="Abrir calculadoras médicas"
            >
              <Zap className="w-4 h-4 text-amber-600 dark:text-amber-300" />
              <span className="hidden md:inline">Calc.</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
