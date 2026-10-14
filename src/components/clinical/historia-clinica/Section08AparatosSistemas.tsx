import React, { useState, useEffect, useRef } from 'react';
import type { BaseSectionProps, AcheSwiftHistoriaClinicaData } from './types';
import { AutoExpandTextarea } from '../../common/AutoExpandTextarea';

export interface SystemCheck {
  key: keyof AcheSwiftHistoriaClinicaData;
  label: string;
}

export interface SystemDefinition {
  id: string;
  name: string;
  detailKey: keyof AcheSwiftHistoriaClinicaData;
  checks: SystemCheck[];
}

export const SYSTEMS: SystemDefinition[] = [
  {
    id: 'dig',
    name: 'DIGESTIVO',
    detailKey: 'dig_det',
    checks: [
      { key: 'dig_dolor', label: 'Dolor' },
      { key: 'dig_naus', label: 'Náuseas' },
      { key: 'dig_vom', label: 'Vómito' },
      { key: 'dig_diar', label: 'Diarrea' },
      { key: 'dig_estr', label: 'Estreñimiento' },
      { key: 'dig_agr', label: 'Agruras' },
      { key: 'dig_dist', label: 'Distensión' },
      { key: 'dig_mel', label: 'Melena' },
      { key: 'dig_hem', label: 'Hematemesis' },
    ],
  },
  {
    id: 'resp',
    name: 'RESPIRATORIO',
    detailKey: 'resp_det',
    checks: [
      { key: 'resp_tos', label: 'Tos' },
      { key: 'resp_disn', label: 'Disnea' },
      { key: 'resp_dolor', label: 'Dolor torácico' },
      { key: 'resp_exp', label: 'Expectoración' },
      { key: 'resp_hem', label: 'Hemoptisis' },
      { key: 'resp_sib', label: 'Sibilancias' },
    ],
  },
  {
    id: 'cv',
    name: 'CARDIOVASCULAR',
    detailKey: 'cv_det',
    checks: [
      { key: 'cv_palp', label: 'Palpitaciones' },
      { key: 'cv_dolor', label: 'Dolor precordial' },
      { key: 'cv_disn', label: 'Disnea esfuerzo' },
      { key: 'cv_edema', label: 'Edema' },
      { key: 'cv_sinc', label: 'Síncope' },
      { key: 'cv_clau', label: 'Claudicación' },
    ],
  },
  {
    id: 'gu',
    name: 'GENITOURINARIO',
    detailKey: 'gu_det',
    checks: [
      { key: 'gu_disu', label: 'Disuria' },
      { key: 'gu_pola', label: 'Polaquiuria' },
      { key: 'gu_hem', label: 'Hematúria' },
      { key: 'gu_sec', label: 'Secreción' },
      { key: 'gu_inc', label: 'Incontinencia' },
      { key: 'gu_lumb', label: 'Dolor lumbar' },
      { key: 'gu_disp', label: 'Dispareunia' },
    ],
  },
  {
    id: 'sn',
    name: 'SISTEMA NERVIOSO',
    detailKey: 'sn_det',
    checks: [
      { key: 'sn_cef', label: 'Cefalea' },
      { key: 'sn_mar', label: 'Mareo' },
      { key: 'sn_ver', label: 'Vértigo' },
      { key: 'sn_conv', label: 'Convulsiones' },
      { key: 'sn_par', label: 'Parestesias' },
      { key: 'sn_deb', label: 'Debilidad' },
      { key: 'sn_vis', label: 'Alt. visión/audición/olfato' },
    ],
  },
  {
    id: 'me',
    name: 'MÚSCULO-ESQUELÉTICO',
    detailKey: 'me_det',
    checks: [
      { key: 'me_mia', label: 'Mialgias' },
      { key: 'me_art', label: 'Artralgias' },
      { key: 'me_rig', label: 'Rigidez' },
      { key: 'me_lim', label: 'Limitación mov' },
      { key: 'me_con', label: 'Contractura' },
      { key: 'me_dol', label: 'Dolor cervical/dorsal/lumbar' },
    ],
  },
  {
    id: 'en',
    name: 'ENDÓCRINO / METAB.',
    detailKey: 'en_det',
    checks: [
      { key: 'en_poliu', label: 'Poliuria' },
      { key: 'en_polid', label: 'Polidipsia' },
      { key: 'en_polif', label: 'Polifagia' },
      { key: 'en_peso', label: 'Pérdida/ganancia peso' },
      { key: 'en_temp', label: 'Intol. calor/frío' },
    ],
  },
  {
    id: 'piel',
    name: 'PIEL Y ANEXOS',
    detailKey: 'piel_det',
    checks: [
      { key: 'piel_pru', label: 'Prurito' },
      { key: 'piel_eru', label: 'Erupciones' },
      { key: 'piel_ulc', label: 'Úlceras' },
      { key: 'piel_col', label: 'Cambio coloración' },
      { key: 'piel_cab', label: 'Caída cabello' },
    ],
  },
  {
    id: 'hem',
    name: 'HEMATOLÓGICO',
    detailKey: 'hem_det',
    checks: [
      { key: 'hem_sang', label: 'Sangrado fácil' },
      { key: 'hem_equ', label: 'Equimosis' },
      { key: 'hem_pet', label: 'Petequias' },
      { key: 'hem_ade', label: 'Adenopatías' },
    ],
  },
];

/**
 * Formatea un síntoma positivo con semántica clínica:
 * "refiere [síntoma]" + tiempo de evolución (si existe) + detalle (si existe)
 */
export function formatSingleSymptom(label: string, evol?: string, det?: string): string {
  const name = label.toLowerCase().trim();
  const cleanEvol = (evol || '').trim();
  const cleanDet = (det || '').trim();

  let text = `refiere ${name}`;

  if (cleanEvol) {
    if (/^de\s+/i.test(cleanEvol) || /^desde\s+/i.test(cleanEvol) || /^hace\s+/i.test(cleanEvol)) {
      if (/evolución/i.test(cleanEvol)) {
        text += ` ${cleanEvol}`;
      } else {
        text += ` ${cleanEvol} de evolución`;
      }
    } else {
      if (/evolución/i.test(cleanEvol)) {
        text += ` de ${cleanEvol}`;
      } else {
        text += ` de ${cleanEvol} de evolución`;
      }
    }
  }

  if (cleanDet) {
    if (/^[,\-:]/.test(cleanDet)) {
      text += cleanDet;
    } else {
      text += `, ${cleanDet}`;
    }
  }

  return text;
}

/**
 * Construye la narrativa clínica completa de un sistema:
 * Positivos referidos con evolución y detalle, seguidos de los negativos en bloque ("niega disnea, niega tos")
 */
export function buildSystemNarrative(
  sys: SystemDefinition,
  currentData: AcheSwiftHistoriaClinicaData
): string {
  const positiveChecks = sys.checks.filter((c) => Boolean(currentData[c.key]));
  const negativeChecks = sys.checks.filter((c) => !currentData[c.key]);

  const parts: string[] = [];

  // 1. Síntomas positivos referidos
  if (positiveChecks.length > 0) {
    const positivePhrases = positiveChecks.map((c) => {
      const evolKey = `${String(c.key)}_evol` as keyof AcheSwiftHistoriaClinicaData;
      const detKey = `${String(c.key)}_det` as keyof AcheSwiftHistoriaClinicaData;
      const evol = currentData[evolKey] as string;
      const det = currentData[detKey] as string;
      const sentence = formatSingleSymptom(c.label, evol, det);
      return sentence.charAt(0).toUpperCase() + sentence.slice(1);
    });
    parts.push(positivePhrases.map((p) => (p.endsWith('.') ? p : `${p}.`)).join(' '));
  }

  // 2. Síntomas negativos en bloque
  // "Al no marcar una casilla, el síntoma se anota en negativo en bloque por aparato: 'niega disnea, niega tos'."
  if (negativeChecks.length > 0) {
    const negativeList = negativeChecks
      .map((c) => `niega ${c.label.toLowerCase().trim()}`)
      .join(', ');
    const negativeSentence = negativeList.charAt(0).toUpperCase() + negativeList.slice(1) + '.';
    parts.push(negativeSentence);
  }

  return parts.join(' ');
}

/**
 * Calcula el orden estable de los sistemas según la frecuencia de síntomas positivos
 */
export const getSortedSystemIds = (
  currentOrder: string[],
  currentData: AcheSwiftHistoriaClinicaData
): string[] => {
  const counts: Record<string, number> = {};
  SYSTEMS.forEach((sys) => {
    counts[sys.id] = sys.checks.filter((c) => Boolean(currentData[c.key])).length;
  });

  return [...currentOrder].sort((a, b) => {
    const countA = counts[a] || 0;
    const countB = counts[b] || 0;
    if (countB !== countA) {
      return countB - countA; // Mayor número de positivos al inicio
    }
    return currentOrder.indexOf(a) - currentOrder.indexOf(b); // Orden relativo estable
  });
};

export const Section08AparatosSistemas: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  // Orden de los sistemas
  const [orderedSystemIds, setOrderedSystemIds] = useState<string[]>(() =>
    getSortedSystemIds(SYSTEMS.map((s) => s.id), data)
  );

  // Dos niveles de focus:
  // 1. General (cubre toda la sección)
  const [isSectionFocused, setIsSectionFocused] = useState(false);
  // 2. Subfocus (el aparato individual activo actualmente)
  const [activeSubfocus, setActiveSubfocus] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const blurTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  // Cleanup de timeouts al desmontar
  useEffect(() => {
    return () => {
      if (blurTimeoutRef.current) clearTimeout(blurTimeoutRef.current);
    };
  }, []);

  // Manejo de foco global y subfoco por aparato
  const handleFocusCapture = (e: React.FocusEvent<HTMLDivElement>) => {
    if (blurTimeoutRef.current) {
      clearTimeout(blurTimeoutRef.current);
      blurTimeoutRef.current = null;
    }

    setIsSectionFocused(true);

    const target = e.target as HTMLElement | null;
    const sysRow = target?.closest('[data-sys-id]');
    const sysId = sysRow?.getAttribute('data-sys-id') || null;
    if (sysId) {
      setActiveSubfocus(sysId);
    }
  };

  // Reordenamiento solo cuando se quita el focus de la sección completa
  const handleBlurCapture = (e: React.FocusEvent<HTMLDivElement>) => {
    const relatedTarget = e.relatedTarget as Node | null;

    // Si el nuevo foco sigue dentro del contenedor de la sección 8:
    if (containerRef.current && containerRef.current.contains(relatedTarget)) {
      const target = relatedTarget as HTMLElement | null;
      const sysRow = target?.closest('[data-sys-id]');
      const nextSysId = sysRow?.getAttribute('data-sys-id') || null;
      setActiveSubfocus(nextSysId);
      return;
    }

    // Si el foco salió o no hay relatedTarget (ej. click afuera), comprobar
    if (blurTimeoutRef.current) clearTimeout(blurTimeoutRef.current);
    blurTimeoutRef.current = setTimeout(() => {
      const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
      if (!containerRef.current || !containerRef.current.contains(activeEl)) {
        // Se perdió el foco general de toda la sección de aparatos y sistemas
        setIsSectionFocused(false);
        setActiveSubfocus(null);

        // EJECUTAR REORDENAMIENTO AQUÍ
        setOrderedSystemIds((prevOrder) => getSortedSystemIds(prevOrder, dataRef.current));
      }
    }, 120);
  };

  const handleRowClick = (sysId: string) => {
    setIsSectionFocused(true);
    setActiveSubfocus(sysId);
  };

  const handleCheckboxChange = (
    sys: SystemDefinition,
    chk: SystemCheck,
    checked: boolean
  ) => {
    if (readOnly) return;
    const nextData: AcheSwiftHistoriaClinicaData = {
      ...data,
      [chk.key]: checked,
    };
    onChangeField(chk.key, checked);

    // Regenerar narrativa automáticamente
    const updatedNarrative = buildSystemNarrative(sys, nextData);
    onChangeField(sys.detailKey, updatedNarrative);
  };

  const handleEvolChange = (
    sys: SystemDefinition,
    chk: SystemCheck,
    val: string
  ) => {
    if (readOnly) return;
    const evolKey = `${String(chk.key)}_evol` as keyof AcheSwiftHistoriaClinicaData;
    const nextData: AcheSwiftHistoriaClinicaData = {
      ...data,
      [evolKey]: val,
    };
    onChangeField(evolKey, val);

    const updatedNarrative = buildSystemNarrative(sys, nextData);
    onChangeField(sys.detailKey, updatedNarrative);
  };

  const handleDetailChange = (
    sys: SystemDefinition,
    chk: SystemCheck,
    val: string
  ) => {
    if (readOnly) return;
    const detKey = `${String(chk.key)}_det` as keyof AcheSwiftHistoriaClinicaData;
    const nextData: AcheSwiftHistoriaClinicaData = {
      ...data,
      [detKey]: val,
    };
    onChangeField(detKey, val);

    const updatedNarrative = buildSystemNarrative(sys, nextData);
    onChangeField(sys.detailKey, updatedNarrative);
  };

  const handleGenerarNegativosBloque = (sys: SystemDefinition) => {
    if (readOnly) return;
    const narrative = buildSystemNarrative(sys, data);
    onChangeField(sys.detailKey, narrative);
  };

  return (
    <div
      className={`as-section-group transition-all duration-200 ${
        isSectionFocused ? 'ring-1 ring-[#1F4E79]/40' : ''
      }`}
      id="sec-ipas"
      ref={containerRef}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
    >
      <div className="as-sec flex items-center justify-between">
        <span>8. INTERROGATORIO POR APARATOS Y SISTEMAS</span>
        {isSectionFocused && (
          <span className="text-[10px] font-normal text-sky-800 bg-sky-100 px-2 py-0.5 rounded normal-case tracking-normal">
            {activeSubfocus
              ? `Editando: ${SYSTEMS.find((s) => s.id === activeSubfocus)?.name || activeSubfocus}`
              : 'En edición (orden fijo)'}
          </span>
        )}
      </div>
      <div className="as-sub">
        Marque lo positivo para detallar tiempo de evolución y características. Los síntomas no marcados se registrarán en negativo en bloque.
      </div>

      <div className="border-t-0">
        {orderedSystemIds.map((sysId) => {
          const sys = SYSTEMS.find((s) => s.id === sysId);
          if (!sys) return null;

          const detailValue = (data[sys.detailKey] as string) || '';
          const positiveChecks = sys.checks.filter((c) => Boolean(data[c.key]));
          const isSubfocused = activeSubfocus === sys.id;

          return (
            <div
              key={sys.id}
              data-sys-id={sys.id}
              onClick={() => handleRowClick(sys.id)}
              className={`as-row-sys transition-all duration-200 ${
                isSubfocused ? 'bg-sky-50/30' : ''
              }`}
            >
              <div
                className={`as-sys-lab flex flex-col items-start justify-center gap-1 ${
                  isSubfocused ? 'border-r-2 border-r-[#1F4E79] font-extrabold' : ''
                }`}
              >
                <div className="flex items-center gap-1.5 w-full">
                  <span>{sys.name}</span>
                </div>
                {positiveChecks.length > 0 && (
                  <span className="inline-block text-[9px] px-1.5 py-0.2 bg-rose-600 text-white rounded font-bold tracking-tight">
                    {positiveChecks.length} positivo{positiveChecks.length > 1 ? 's' : ''}
                  </span>
                )}
              </div>

              <div className="as-sys-cont">
                {printPreviewMode ? (
                  <div>
                    {positiveChecks.length > 0 && (
                      <div className="text-[11px] font-semibold text-rose-800 mb-1">
                        Positivos: {positiveChecks.map((c) => c.label).join(', ')}
                      </div>
                    )}
                    <div className="as-val as-val-multiline">
                      {detailValue || (positiveChecks.length === 0 ? 'NEGADO' : '')}
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Casillas de síntomas */}
                    <div className="as-sys-checks">
                      {sys.checks.map((chk) => {
                        const isChecked = Boolean(data[chk.key]);
                        return (
                          <label
                            key={String(chk.key)}
                            className={`inline-flex items-center gap-1 cursor-pointer px-1 py-0.5 rounded transition-colors ${
                              isChecked
                                ? 'bg-rose-100/80 text-rose-900 font-semibold'
                                : 'text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <input
                              type="checkbox"
                              name={String(chk.key)}
                              checked={isChecked}
                              disabled={readOnly}
                              onChange={(e) => handleCheckboxChange(sys, chk, e.target.checked)}
                              className="rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                            />
                            <span>{chk.label}</span>
                          </label>
                        );
                      })}
                    </div>

                    {/* Micro-panel de síntomas positivos: refiere [síntoma] + tiempo de evolución + detalle */}
                    {positiveChecks.length > 0 && (
                      <div className="flex flex-col gap-1.5 p-2 bg-white rounded border border-rose-200 shadow-xs my-1">
                        <div className="text-[10px] font-bold text-rose-800 uppercase tracking-wide flex items-center justify-between border-b border-rose-100 pb-1">
                          <span>Detalle de síntomas referidos:</span>
                          <span className="text-[9.5px] font-normal text-slate-500">
                            Tiempo y detalle opcionales
                          </span>
                        </div>
                        {positiveChecks.map((chk) => {
                          const evolKey = `${String(chk.key)}_evol` as keyof AcheSwiftHistoriaClinicaData;
                          const detKey = `${String(chk.key)}_det` as keyof AcheSwiftHistoriaClinicaData;
                          const evolVal = (data[evolKey] as string) || '';
                          const detVal = (data[detKey] as string) || '';

                          return (
                            <div
                              key={String(chk.key)}
                              className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center bg-rose-50/50 p-1 rounded border border-rose-100 text-[11px]"
                            >
                              <div className="sm:col-span-3 font-semibold text-rose-900 flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block shrink-0"></span>
                                <span className="truncate">Refiere {chk.label.toLowerCase()}</span>
                              </div>
                              <div className="sm:col-span-4">
                                <input
                                  type="text"
                                  placeholder="Tiempo (ej. 3 días, 2 sem)"
                                  value={evolVal}
                                  disabled={readOnly}
                                  onChange={(e) => handleEvolChange(sys, chk, e.target.value)}
                                  className="w-full text-[11px] px-2 py-0.5 bg-white border border-slate-300 rounded focus:border-rose-500 focus:ring-1 focus:ring-rose-500 outline-none"
                                />
                              </div>
                              <div className="sm:col-span-5">
                                <input
                                  type="text"
                                  placeholder="Detalle (ej. punzante, matutino)"
                                  value={detVal}
                                  disabled={readOnly}
                                  onChange={(e) => handleDetailChange(sys, chk, e.target.value)}
                                  className="w-full text-[11px] px-2 py-0.5 bg-white border border-slate-300 rounded focus:border-rose-500 focus:ring-1 focus:ring-rose-500 outline-none"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Textarea con narrativa clínica final */}
                    <div className="relative flex items-start gap-1">
                      <AutoExpandTextarea
                        className="as-val as-sys-textarea flex-1"
                        name={String(sys.detailKey)}
                        placeholder="Detalle / NEGADO"
                        value={detailValue}
                        onChange={(e) => onChangeField(sys.detailKey, e.target.value)}
                        minRows={1}
                        readOnly={readOnly}
                      />
                      {!detailValue && positiveChecks.length === 0 && !readOnly && (
                        <button
                          type="button"
                          onClick={() => handleGenerarNegativosBloque(sys)}
                          className="text-[9.5px] text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 px-1.5 py-0.5 rounded border border-slate-300 shrink-0 self-center cursor-pointer transition-colors"
                          title="Anotar síntomas no marcados en negativo"
                        >
                          Anotar negativos en bloque
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
