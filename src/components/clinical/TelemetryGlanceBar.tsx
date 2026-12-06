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
  layout?: 'bar' | 'rail';
}

export function TelemetryGlanceBar({
  patient,
  onOpenCalculators,
  className = '',
  layout = 'bar',
}: Props) {
  const signos = useMemo(() => patient.signosVitales || {}, [patient.signosVitales]);
  const isRail = layout === 'rail';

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

    const sat = Number(signos.satO2);
    let satLevel: 'normal' | 'leve' | 'severo' | null = null;
    if (!isNaN(sat) && sat > 0) {
      if (sat >= 95) satLevel = 'normal';
      else if (sat >= 90) satLevel = 'leve';
      else satLevel = 'severo';
    }

    const temp = Number(signos.temp);
    let tempLevel: 'hipotermia' | 'normal' | 'febricula' | 'fiebre' | null = null;
    if (!isNaN(temp) && temp > 0) {
      if (temp < 35.5) tempLevel = 'hipotermia';
      else if (temp <= 37.4) tempLevel = 'normal';
      else if (temp <= 37.9) tempLevel = 'febricula';
      else tempLevel = 'fiebre';
    }

    const gluc = Number(signos.glucosa);
    let glucLevel: 'hipo' | 'normal' | 'hiper_leve' | 'hiper_severa' | null = null;
    if (!isNaN(gluc) && gluc > 0) {
      if (gluc < 70) glucLevel = 'hipo';
      else if (gluc <= 140) glucLevel = 'normal';
      else if (gluc <= 200) glucLevel = 'hiper_leve';
      else glucLevel = 'hiper_severa';
    }

    let gcs: number | null = null;
    const triageStr = (signos.notasTriage || '').toLowerCase();
    const gcsMatch = triageStr.match(/glasgow[:\s]+(\d{1,2})\/15/);
    if (gcsMatch && gcsMatch[1]) {
      gcs = parseInt(gcsMatch[1], 10);
    }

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

  const cardBase = 'px-2.5 py-2 rounded-xl border flex flex-col justify-center';
  const neutralCard = 'bg-[var(--ms-bg-canvas)] border-[var(--ms-border)]';

  return (
    <div
      className={`rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] ${
        isRail ? 'p-3 space-y-2.5' : 'px-3 py-2'
      } ${className}`}
      role="region"
      aria-label="Signos vitales"
    >
      <div className={isRail ? 'space-y-2.5' : 'flex flex-wrap items-center gap-2'}>
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[var(--ms-primary)] dark:text-sky-300 shrink-0" strokeWidth={2} aria-hidden />
            <span className="text-xs font-semibold text-[var(--ms-text)]">Signos y alertas</span>
          </div>
          {telemetry.isShockAlert && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-700 text-white">
              <AlertTriangle className="w-3 h-3" aria-hidden />
              Shock &gt; 0.9
            </span>
          )}
        </div>

        <div className={isRail ? 'grid grid-cols-2 gap-2' : 'flex flex-wrap items-center gap-2 sm:gap-2.5'}>
          {/* T/A · PAM */}
          <div
            className={`${cardBase} ${isRail ? '' : 'min-w-[88px]'} ${
              telemetry.pas && telemetry.pas >= 180
                ? 'bg-rose-500/12 border-rose-500/35 text-rose-700 dark:text-rose-200'
                : telemetry.pam && telemetry.pam < 65
                  ? 'bg-amber-500/12 border-amber-500/35 text-amber-800 dark:text-amber-200'
                  : neutralCard
            }`}
          >
            <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--ms-muted)]">
              T/A · PAM
            </span>
            <div className="flex items-baseline gap-1 mt-0.5 flex-wrap">
              <span className="text-xs font-semibold text-[var(--ms-text)] font-mono tabular-nums">
                {signos.ta || '--/--'}
              </span>
              {telemetry.pam && (
                <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/20 dark:text-sky-200 font-mono tabular-nums">
                  {telemetry.pam} PAM
                </span>
              )}
            </div>
          </div>

          {/* FC · Shock */}
          <div
            className={`${cardBase} ${isRail ? '' : 'min-w-[95px]'} ${
              telemetry.isShockAlert
                ? 'bg-rose-700 text-white border-rose-600'
                : neutralCard
            }`}
          >
            <span
              className={`text-[10px] font-medium uppercase tracking-wider ${
                telemetry.isShockAlert ? 'text-white/90' : 'text-[var(--ms-muted)]'
              }`}
            >
              FC · Shock
            </span>
            <div className="flex items-baseline gap-1 mt-0.5 flex-wrap">
              <span
                className={`text-xs font-semibold font-mono tabular-nums ${
                  telemetry.isShockAlert ? 'text-white' : 'text-[var(--ms-text)]'
                }`}
              >
                {signos.fc ? `${signos.fc} lpm` : '--'}
              </span>
              {telemetry.shockIndex && (
                <span
                  className={`text-[10px] font-semibold px-1.5 py-0.2 rounded font-mono tabular-nums ${
                    telemetry.isShockAlert
                      ? 'bg-white text-rose-700'
                      : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  }`}
                  title="Índice de Choque = FC / PAS"
                >
                  SI: {telemetry.shockIndex}
                </span>
              )}
            </div>
          </div>

          {/* SpO2 */}
          <div
            className={`${cardBase} ${isRail ? '' : 'min-w-[85px]'} ${
              telemetry.satLevel === 'severo'
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-200'
                : telemetry.satLevel === 'leve'
                  ? 'bg-amber-500/12 border-amber-500/35 text-amber-800 dark:text-amber-200'
                  : neutralCard
            }`}
          >
            <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--ms-muted)]">
              SpO₂
            </span>
            <div className="flex items-center gap-1 mt-0.5">
              <span className="text-xs font-semibold font-mono tabular-nums text-[var(--ms-text)]">
                {signos.satO2 ? `${signos.satO2}%` : '--'}
              </span>
              {telemetry.satLevel === 'severo' && (
                <span className="text-[10px] font-semibold text-rose-700 dark:text-rose-300 uppercase">
                  O₂ Urg.
                </span>
              )}
            </div>
          </div>

          {/* Temperatura */}
          <div
            className={`${cardBase} ${isRail ? '' : 'min-w-[85px]'} ${
              telemetry.tempLevel === 'fiebre'
                ? 'bg-rose-500/12 border-rose-500/35 text-rose-700 dark:text-rose-200'
                : telemetry.tempLevel === 'febricula'
                  ? 'bg-amber-500/12 border-amber-500/35 text-amber-800 dark:text-amber-200'
                  : telemetry.tempLevel === 'hipotermia'
                    ? 'bg-sky-500/12 border-sky-500/35 text-sky-700 dark:text-sky-200'
                    : neutralCard
            }`}
          >
            <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--ms-muted)]">
              Temp
            </span>
            <span className="text-xs font-semibold font-mono tabular-nums text-[var(--ms-text)] mt-0.5">
              {signos.temp ? `${signos.temp} °C` : '--'}
            </span>
          </div>

          {/* Glucemia */}
          <div
            className={`${cardBase} ${isRail ? '' : 'min-w-[90px]'} ${
              telemetry.glucLevel === 'hipo' || telemetry.glucLevel === 'hiper_severa'
                ? 'bg-rose-500/12 border-rose-500/35 text-rose-700 dark:text-rose-200'
                : telemetry.glucLevel === 'hiper_leve'
                  ? 'bg-amber-500/12 border-amber-500/35 text-amber-800 dark:text-amber-200'
                  : neutralCard
            }`}
          >
            <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--ms-muted)]">
              Glucemia
            </span>
            <span className="text-xs font-semibold font-mono tabular-nums text-[var(--ms-text)] mt-0.5">
              {signos.glucosa ? `${signos.glucosa} mg/dL` : '--'}
            </span>
          </div>

          {/* Glasgow */}
          <div className={`${cardBase} ${isRail ? '' : 'min-w-[85px]'} ${neutralCard}`}>
            <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--ms-muted)]">
              Glasgow
            </span>
            <span className="text-xs font-semibold font-mono tabular-nums text-[var(--ms-primary)] dark:text-sky-300 mt-0.5">
              {telemetry.gcs ? `${telemetry.gcs}/15` : '--'}
            </span>
          </div>
        </div>

        {/* Escudo de alergias */}
        <div
          className={`px-3 py-2 rounded-xl border flex items-center gap-2 min-h-[44px] ${
            telemetry.hasKnownAllergies
              ? 'bg-rose-500/12 border-rose-500/35 text-rose-700 dark:text-rose-200'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
          }`}
          title={`Alergias del paciente: ${telemetry.allergyText}`}
        >
          <ShieldCheck
            className={`w-4 h-4 shrink-0 ${
              telemetry.hasKnownAllergies ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-600 dark:text-emerald-300'
            }`}
            aria-hidden
          />
          <div className="text-[11px] leading-tight min-w-0">
            <span className="block font-semibold uppercase tracking-wide">
              {telemetry.hasKnownAllergies ? 'Alergias' : 'Sin alergias'}
            </span>
            <span className="text-[11px] block opacity-90 break-words font-normal">
              {telemetry.hasKnownAllergies ? telemetry.allergyText : 'Negadas'}
            </span>
          </div>
        </div>

        {onOpenCalculators && (
          <button
            type="button"
            onClick={onOpenCalculators}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] lg:min-h-[34px] rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] text-xs font-medium cursor-pointer ${
              isRail ? 'w-full' : ''
            }`}
            title="Abrir calculadoras médicas"
          >
            <Zap className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" aria-hidden />
            <span>Calculadoras médicas</span>
          </button>
        )}
      </div>
    </div>
  );
}
