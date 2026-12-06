import { useState } from 'react';
import type { Patient, Theme } from '../../types';
import {
  CLINICAL_SOAP_MACROS,
  EMERGENCY_ORDER_BUNDLES,
  HIGH_FREQUENCY_RX_REGIMENS,
  type SoapMacro,
  type EmergencyBundle,
  type RxTemplate,
} from '../../constants/clinicalMacros';
import {
  AlertTriangle,
  Pill,
  Zap,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  BookOpen,
} from '../../constants/icons';

interface Props {
  patient: Patient;
  theme: Theme;
  onApplySoapMacro: (macro: SoapMacro) => void;
  onApplyEmergencyBundle: (bundle: EmergencyBundle) => void;
  onApplyRxTemplate: (template: RxTemplate) => void;
  onOpenCalculators?: () => void;
  onOpenVademecum?: () => void;
  readOnly?: boolean;
  className?: string;
  layout?: 'bar' | 'rail';
}

export function ClinicalCommandCenter({
  patient,
  onApplySoapMacro,
  onApplyEmergencyBundle,
  onApplyRxTemplate,
  onOpenCalculators,
  onOpenVademecum,
  readOnly = false,
  className = '',
  layout = 'bar',
}: Props) {
  const [activeTab, setActiveTab] = useState<'macros' | 'emergency' | 'rx'>('macros');
  const [lastApplied, setLastApplied] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(layout === 'rail');

  const isRail = layout === 'rail';
  const showContent = isRail || isExpanded;

  const handleSoapClick = (macro: SoapMacro) => {
    if (readOnly) return;
    onApplySoapMacro(macro);
    setLastApplied(`Plantilla SOAP aplicada: ${macro.shortTitle}`);
    setTimeout(() => setLastApplied(null), 3500);
  };

  const handleBundleClick = (bundle: EmergencyBundle) => {
    if (readOnly) return;
    onApplyEmergencyBundle(bundle);
    setLastApplied(`Protocolo de Emergencia aplicado: ${bundle.title}`);
    setTimeout(() => setLastApplied(null), 3500);
  };

  const handleRxClick = (template: RxTemplate) => {
    if (readOnly) return;
    onApplyRxTemplate(template);
    setLastApplied(`Esquema de Prescripción aplicado: ${template.title}`);
    setTimeout(() => setLastApplied(null), 3500);
  };

  return (
    <div
      className={`rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] ${
        isRail ? 'p-3 space-y-3' : ''
      } ${className}`}
      role="toolbar"
      aria-label="Asistente clínico"
    >
      <div className={isRail ? 'space-y-2.5' : 'px-3 py-2 flex flex-wrap items-center justify-between gap-2'}>
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Zap className="w-4 h-4 text-[var(--ms-primary)] dark:text-sky-300 shrink-0" aria-hidden />
            <div className="min-w-0">
              <span className="text-xs font-semibold text-[var(--ms-text)] block truncate">
                Asistente clínico
              </span>
              {!isRail && (
                <span className="text-[11px] text-[var(--ms-muted)] hidden sm:inline">
                  Plantillas SOAP, urgencias y recetas · {patient.nombre || 'Paciente'}
                </span>
              )}
            </div>
          </div>

          {!isRail && (
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-1.5 min-h-[44px] min-w-[44px] lg:min-h-[32px] lg:min-w-[32px] rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-[var(--ms-text)] flex items-center justify-center cursor-pointer"
              title={isExpanded ? 'Colapsar asistente' : 'Expandir asistente'}
              aria-expanded={isExpanded}
            >
              {isExpanded ? <ChevronUp className="w-4 h-4" aria-hidden /> : <ChevronDown className="w-4 h-4" aria-hidden />}
            </button>
          )}
        </div>

        {lastApplied && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-xs font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden />
            <span className="truncate">{lastApplied}</span>
          </div>
        )}

        {/* Tabs segmentadas del asistente */}
        <div className={`flex flex-wrap items-center gap-1.5 ${isRail ? 'w-full' : ''}`}>
          <div
            className={`inline-flex p-0.5 rounded-full bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] ${
              isRail ? 'w-full grid grid-cols-3' : ''
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setActiveTab('macros');
                setIsExpanded(true);
              }}
              className={`px-2 py-1 min-h-[44px] lg:min-h-[30px] rounded-full text-[11px] font-medium transition flex items-center justify-center gap-1 cursor-pointer ${
                activeTab === 'macros' && showContent
                  ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)] font-semibold shadow-xs'
                  : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
              }`}
            >
              <FileText className="w-3 h-3 shrink-0" aria-hidden />
              <span className="truncate">SOAP ({CLINICAL_SOAP_MACROS.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('emergency');
                setIsExpanded(true);
              }}
              className={`px-2 py-1 min-h-[44px] lg:min-h-[30px] rounded-full text-[11px] font-medium transition flex items-center justify-center gap-1 cursor-pointer ${
                activeTab === 'emergency' && showContent
                  ? 'bg-rose-700 text-white font-semibold shadow-xs'
                  : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
              }`}
            >
              <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden />
              <span className="truncate">Urg. ({EMERGENCY_ORDER_BUNDLES.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('rx');
                setIsExpanded(true);
              }}
              className={`px-2 py-1 min-h-[44px] lg:min-h-[30px] rounded-full text-[11px] font-medium transition flex items-center justify-center gap-1 cursor-pointer ${
                activeTab === 'rx' && showContent
                  ? 'bg-teal-700 text-white font-semibold shadow-xs'
                  : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
              }`}
            >
              <Pill className="w-3 h-3 shrink-0" aria-hidden />
              <span className="truncate">Rx ({HIGH_FREQUENCY_RX_REGIMENS.length})</span>
            </button>
          </div>

          {!isRail && (onOpenCalculators || onOpenVademecum) && (
            <div className="flex items-center gap-1">
              {onOpenCalculators && (
                <button
                  type="button"
                  onClick={onOpenCalculators}
                  className="p-2 min-h-[44px] min-w-[44px] lg:min-h-[32px] lg:min-w-[32px] rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-[var(--ms-text)] text-xs font-medium flex items-center justify-center cursor-pointer"
                  title="Calculadoras Médicas"
                >
                  <Zap className="w-4 h-4 text-amber-600 dark:text-amber-300" aria-hidden />
                </button>
              )}
              {onOpenVademecum && (
                <button
                  type="button"
                  onClick={onOpenVademecum}
                  className="p-2 min-h-[44px] min-w-[44px] lg:min-h-[32px] lg:min-w-[32px] rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-[var(--ms-text)] text-xs font-medium flex items-center justify-center cursor-pointer"
                  title="Consultar Vademécum Farmacológico"
                >
                  <BookOpen className="w-4 h-4 text-teal-600 dark:text-teal-300" aria-hidden />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {showContent && (
        <div className={isRail ? 'space-y-2.5' : 'p-3 sm:p-4 border-t border-[var(--ms-border)] animate-in fade-in duration-150'}>
          {activeTab === 'macros' && (
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-[var(--ms-muted)]">
                Plantillas SOAP de autocompletado
              </div>
              <div className={isRail ? 'grid grid-cols-1 gap-1.5' : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2'}>
                {CLINICAL_SOAP_MACROS.map((macro) => (
                  <button
                    key={macro.id}
                    type="button"
                    disabled={readOnly}
                    onClick={() => handleSoapClick(macro)}
                    className="p-2.5 min-h-[48px] rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] transition flex flex-col justify-between text-left cursor-pointer disabled:opacity-50"
                    title={`${macro.title} (${macro.diagnosticoCie10.codigo} - ${macro.diagnosticoCie10.nombre})`}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/20 dark:text-sky-200 font-mono">
                        {macro.diagnosticoCie10.codigo}
                      </span>
                      <span className="text-[10px] font-medium uppercase text-[var(--ms-muted)]">
                        {macro.badge}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-[var(--ms-text)] line-clamp-1 mt-1">
                      {macro.shortTitle}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'emergency' && (
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-[var(--ms-muted)]">
                Protocolos y órdenes de urgencia
              </div>
              <div className={isRail ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5'}>
                {EMERGENCY_ORDER_BUNDLES.map((bundle) => (
                  <button
                    key={bundle.id}
                    type="button"
                    disabled={readOnly}
                    onClick={() => handleBundleClick(bundle)}
                    className="p-2.5 min-h-[56px] rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] transition flex flex-col justify-between text-left cursor-pointer disabled:opacity-50"
                    title={`${bundle.title} - ${bundle.subtitle}`}
                  >
                    <div className="flex items-center justify-between gap-1.5 w-full">
                      <span className="text-xs font-semibold text-[var(--ms-text)] truncate">
                        {bundle.title}
                      </span>
                      <span
                        className={`text-[10px] font-medium uppercase px-1.5 py-0.5 rounded-full shrink-0 ${
                          bundle.urgency === 'critico'
                            ? 'bg-rose-700 text-white'
                            : 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                        }`}
                      >
                        {bundle.urgency}
                      </span>
                    </div>
                    <p className="text-[11px] font-normal text-[var(--ms-muted)] line-clamp-1 mt-1">
                      {bundle.subtitle}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5 text-[10px] font-medium text-[var(--ms-muted)] tabular-nums">
                      <span>{bundle.labStudies.length} Labs</span>
                      <span>{bundle.imagingStudies.length} Imagen</span>
                      <span>{bundle.rxItems.length} Fármacos</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'rx' && (
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-[var(--ms-muted)]">
                Esquemas terapéuticos frecuentes
              </div>
              <div className={isRail ? 'grid grid-cols-1 gap-1.5' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2'}>
                {HIGH_FREQUENCY_RX_REGIMENS.map((regimen) => (
                  <button
                    key={regimen.id}
                    type="button"
                    disabled={readOnly}
                    onClick={() => handleRxClick(regimen)}
                    className="p-2.5 min-h-[52px] rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] transition flex flex-col justify-between text-left cursor-pointer disabled:opacity-50"
                    title={regimen.description}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-teal-500/15 text-teal-800 dark:text-teal-200 font-mono uppercase">
                        {regimen.badge}
                      </span>
                      <span className="text-[10px] text-[var(--ms-muted)] font-medium tabular-nums">
                        {regimen.items.length} med(s)
                      </span>
                    </div>
                    <span className="text-xs font-medium text-[var(--ms-text)] line-clamp-1 mt-1">
                      {regimen.title}
                    </span>
                    <p className="text-[11px] text-[var(--ms-muted)] line-clamp-1">
                      {regimen.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {isRail && (onOpenCalculators || onOpenVademecum) && (
            <div className="pt-2 border-t border-[var(--ms-border)] grid grid-cols-2 gap-1.5">
              {onOpenCalculators && (
                <button
                  type="button"
                  onClick={onOpenCalculators}
                  className="px-2.5 py-2 min-h-[44px] lg:min-h-[34px] rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" aria-hidden />
                  <span className="truncate">Calculadoras</span>
                </button>
              )}
              {onOpenVademecum && (
                <button
                  type="button"
                  onClick={onOpenVademecum}
                  className="px-2.5 py-2 min-h-[44px] lg:min-h-[34px] rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-teal-600 dark:text-teal-300 shrink-0" aria-hidden />
                  <span className="truncate">Vademécum</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
