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
}

export function ClinicalCommandCenter({
  patient,
  theme,
  onApplySoapMacro,
  onApplyEmergencyBundle,
  onApplyRxTemplate,
  onOpenCalculators,
  onOpenVademecum,
  readOnly = false,
  className = '',
}: Props) {
  const [activeTab, setActiveTab] = useState<'macros' | 'emergency' | 'rx'>('macros');
  const [lastApplied, setLastApplied] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(true);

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
      className={`sticky top-0 z-30 rounded-2xl border backdrop-blur-md shadow-md transition-all ${theme.panelAlt} ${theme.border} ${className}`}
      role="toolbar"
      aria-label="Centro de Comando Clínico y Acciones Rápidas para Médicos"
    >
      {/* Barra superior de control */}
      <div className="px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-gradient-to-r from-mdc-blue to-mdc-teal text-white shadow-xs">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              Clinical Command Center
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-mdc-teal/15 text-teal-700 dark:text-teal-300">
                1-Click Assist · {patient.nombre || 'Paciente'}
              </span>
            </span>
          </div>
        </div>

        {/* Notificación de aplicación exitosa */}
        {lastApplied && (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold animate-in fade-in slide-in-from-top-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            <span>{lastApplied}</span>
          </div>
        )}

        {/* Acciones de pestañas del Command Center */}
        <div className="flex items-center gap-1 sm:gap-2">
          <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 border border-slate-300/60 dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                setActiveTab('macros');
                setIsExpanded(true);
              }}
              className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-extrabold transition flex items-center gap-1.5 ${
                activeTab === 'macros' && isExpanded
                  ? 'bg-white dark:bg-slate-900 text-mdc-blue dark:text-mdc-teal shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>SOAP Macros ({CLINICAL_SOAP_MACROS.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('emergency');
                setIsExpanded(true);
              }}
              className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-extrabold transition flex items-center gap-1.5 ${
                activeTab === 'emergency' && isExpanded
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              <span>Códigos Urgencia ({EMERGENCY_ORDER_BUNDLES.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('rx');
                setIsExpanded(true);
              }}
              className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-extrabold transition flex items-center gap-1.5 ${
                activeTab === 'rx' && isExpanded
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Pill className="w-3.5 h-3.5" />
              <span>Esquemas Rx ({HIGH_FREQUENCY_RX_REGIMENS.length})</span>
            </button>
          </div>

          {/* Botones de soporte y vademécum */}
          {onOpenCalculators && (
            <button
              type="button"
              onClick={onOpenCalculators}
              className="p-2 min-h-[36px] min-w-[36px] rounded-xl bg-slate-200/70 dark:bg-slate-800/80 hover:bg-slate-300 text-slate-700 dark:text-slate-300 text-xs font-bold transition flex items-center justify-center"
              title="Calculadoras Médicas (TFG, Déficit de agua, Alvarado, CURB-65)"
            >
              <Zap className="w-4 h-4 text-amber-500" />
            </button>
          )}
          {onOpenVademecum && (
            <button
              type="button"
              onClick={onOpenVademecum}
              className="p-2 min-h-[36px] min-w-[36px] rounded-xl bg-slate-200/70 dark:bg-slate-800/80 hover:bg-slate-300 text-slate-700 dark:text-slate-300 text-xs font-bold transition flex items-center justify-center"
              title="Consultar Vademécum Farmacológico"
            >
              <BookOpen className="w-4 h-4 text-teal-500" />
            </button>
          )}

          {/* Toggle de expansión */}
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-2 min-h-[36px] min-w-[36px] rounded-xl bg-slate-200/70 dark:bg-slate-800/80 hover:bg-slate-300 text-slate-700 dark:text-slate-300 text-xs font-bold transition flex items-center justify-center"
            title={isExpanded ? 'Colapsar barra de comando' : 'Expandir barra de comando'}
            aria-expanded={isExpanded}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Contenido expandible del Command Center */}
      {isExpanded && (
        <div className="p-3 sm:p-4 animate-in fade-in duration-150">
          {/* 1. SECCIÓN: 6 SOAP NOTE MACROS */}
          {activeTab === 'macros' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className={`text-[11px] font-bold uppercase tracking-wider ${theme.muted}`}>
                  Plantillas Clínicas SOAP de Alta Frecuencia (1-Click Autocompletado):
                </span>
                <span className="text-[10px] text-slate-500 font-medium">
                  Rellena motivo, padecimiento, exploración, CIE-10 y plan de tratamiento
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {CLINICAL_SOAP_MACROS.map((macro) => (
                  <button
                    key={macro.id}
                    type="button"
                    disabled={readOnly}
                    onClick={() => handleSoapClick(macro)}
                    className="p-2.5 min-h-[52px] rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/80 hover:border-mdc-teal hover:shadow-md active:scale-98 transition flex flex-col justify-between text-left group"
                    title={`${macro.title} (${macro.diagnosticoCie10.codigo} - ${macro.diagnosticoCie10.nombre})`}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-mdc-blue/10 text-mdc-blue dark:text-mdc-teal font-mono">
                        {macro.diagnosticoCie10.codigo}
                      </span>
                      <span className="text-[9px] font-bold uppercase text-slate-400">
                        {macro.badge}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 line-clamp-1 group-hover:text-mdc-teal transition mt-1">
                      {macro.shortTitle}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 2. SECCIÓN: 4 EMERGENCY DIAGNOSTIC & TREATMENT ORDER TRIGGERS */}
          {activeTab === 'emergency' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className={`text-[11px] font-bold uppercase tracking-wider ${theme.muted}`}>
                  Protocolos y Códigos de Urgencia (Laboratorio + Imagenología + Terapéutica):
                </span>
                <span className="text-[10px] text-red-600 font-bold">
                  Activa estudios diagnósticos simultáneos y órdenes de choque
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {EMERGENCY_ORDER_BUNDLES.map((bundle) => (
                  <button
                    key={bundle.id}
                    type="button"
                    disabled={readOnly}
                    onClick={() => handleBundleClick(bundle)}
                    className="p-3 min-h-[64px] rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/90 hover:border-red-500 hover:shadow-lg active:scale-98 transition flex flex-col justify-between text-left group"
                    title={`${bundle.title} - ${bundle.subtitle}`}
                  >
                    <div className="flex items-center justify-between gap-1.5 w-full">
                      <span className="text-xs font-black text-slate-900 dark:text-slate-100 group-hover:text-red-600 transition">
                        {bundle.title}
                      </span>
                      <span
                        className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-full ${
                          bundle.urgency === 'critico'
                            ? 'bg-red-600 text-white animate-pulse'
                            : 'bg-amber-500 text-slate-950 font-bold'
                        }`}
                      >
                        {bundle.urgency}
                      </span>
                    </div>
                    <p className={`text-[11px] font-medium ${theme.muted} line-clamp-1 mt-1`}>
                      {bundle.subtitle}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      <span>🧪 {bundle.labStudies.length} Labs</span>
                      <span>📷 {bundle.imagingStudies.length} Imagen</span>
                      <span>💊 {bundle.rxItems.length} Fármacos</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 3. SECCIÓN: 5 HIGH-FREQUENCY PRESCRIPTION REGIMENS */}
          {activeTab === 'rx' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className={`text-[11px] font-bold uppercase tracking-wider ${theme.muted}`}>
                  Esquemas Terapéuticos y de Prescripción Frecuentes (1-Click):
                </span>
                <span className="text-[10px] text-teal-600 font-bold">
                  Inserta fármacos dosificados en la receta e indicaciones
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                {HIGH_FREQUENCY_RX_REGIMENS.map((regimen) => (
                  <button
                    key={regimen.id}
                    type="button"
                    disabled={readOnly}
                    onClick={() => handleRxClick(regimen)}
                    className="p-2.5 min-h-[56px] rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/80 hover:border-teal-500 hover:shadow-md active:scale-98 transition flex flex-col justify-between text-left group"
                    title={regimen.description}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-teal-500/10 text-teal-700 dark:text-teal-300 font-mono uppercase">
                        {regimen.badge}
                      </span>
                      <span className="text-[9px] text-slate-400 font-bold">
                        {regimen.items.length} med(s)
                      </span>
                    </div>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 line-clamp-1 group-hover:text-teal-600 transition mt-1">
                      {regimen.title}
                    </span>
                    <p className={`text-[10px] ${theme.muted} line-clamp-1`}>
                      {regimen.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
