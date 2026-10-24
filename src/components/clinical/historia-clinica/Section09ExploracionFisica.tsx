import React, { useMemo } from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';
import { evaluateVitalsScores } from '../../../utils/swiftsClinicalCore';

export const Section09ExploracionFisica: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  const scores = useMemo(
    () =>
      evaluateVitalsScores({
        peso: data.peso,
        talla: data.talla,
        pa: data.pa,
        fc: data.fc,
        fr: data.fr,
        temp: data.temp,
        sato2: data.sato2,
      }),
    [data.peso, data.talla, data.pa, data.fc, data.fr, data.temp, data.sato2],
  );

  const hasAnyVital = Boolean(data.pa || data.fc || data.fr || data.temp || data.sato2 || data.peso);

  return (
    <div className="as-section-group" id="sec-exploracion">
      <div className="as-sec">9. EXPLORACIÓN FÍSICA</div>
      <div className="as-sub">SIGNOS VITALES Y SOMATOMETRÍA</div>

      {/* Rejilla de Signos Vitales y Somatometría */}
      <div className="as-grid as-g4 as-sv border-t-0">
        <AcheField
          label="Peso (kg)"
          name="peso"
          inputMode="decimal"
          value={data.peso}
          onChange={(v) => onChangeField('peso', v)}
          placeholder="70"
          suffix="kg"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Talla (cm)"
          name="talla"
          inputMode="decimal"
          value={data.talla}
          onChange={(v) => onChangeField('talla', v)}
          placeholder="170"
          suffix="cm"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="IMC"
          name="imc"
          value={data.imc}
          onChange={(v) => onChangeField('imc', v)}
          placeholder="Auto"
          suffix="kg/m²"
          title="Calculado automáticamente: peso (kg) ÷ talla² (m)"
          readOnly
          style={{ background: '#eef2f7', cursor: 'default' }}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="PA (mmHg)"
          name="pa"
          inputMode="text"
          value={data.pa}
          onChange={(v) => onChangeField('pa', v)}
          placeholder="120/80"
          suffix="mmHg"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="FC (lpm)"
          name="fc"
          inputMode="numeric"
          value={data.fc}
          onChange={(v) => onChangeField('fc', v)}
          placeholder="80"
          suffix="lpm"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="FR (rpm)"
          name="fr"
          inputMode="numeric"
          value={data.fr}
          onChange={(v) => onChangeField('fr', v)}
          placeholder="16"
          suffix="rpm"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Temp (°C)"
          name="temp"
          inputMode="decimal"
          value={data.temp}
          onChange={(v) => onChangeField('temp', v)}
          placeholder="36.5"
          suffix="°C"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="SatO₂ (%)"
          name="sato2"
          inputMode="numeric"
          value={data.sato2}
          onChange={(v) => onChangeField('sato2', v)}
          placeholder="98"
          suffix="%"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>

      {/* Barra de Escalas Clínicas Automáticas en Vivo (PAM, NEWS2, qSOFA, Índice de Choque, IMC) */}
      {!printPreviewMode && hasAnyVital && (
        <div
          id="ms-vitals-clinical-scores-bar"
          className="no-print flex flex-wrap items-center gap-2 px-2.5 py-1.5 bg-slate-50 border-x border-b border-[#1F4E79]/30 text-[11px] text-slate-800"
        >
          <strong className="text-[#0B2F64]">Escalas Clínicas en Vivo:</strong>
          {scores.pam !== null && (
            <span
              className={`px-2 py-0.5 rounded-full font-bold border ${
                scores.pamStatus === 'normal'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                  : 'bg-rose-50 text-rose-700 border-rose-300'
              }`}
              title="Presión Arterial Media = (PAS + 2×PAD)/3 (Normal: 70–105 mmHg)"
            >
              PAM: {scores.pam} mmHg
            </span>
          )}
          {scores.imc !== null && scores.imcCategory && (
            <span className="px-2 py-0.5 rounded-full font-bold bg-blue-50 text-blue-700 border border-blue-300">
              IMC: {scores.imc} ({scores.imcCategory})
            </span>
          )}
          {scores.shockIndex !== null && (
            <span
              className={`px-2 py-0.5 rounded-full font-bold border ${
                scores.shockRisk
                  ? 'bg-rose-50 text-rose-700 border-rose-300'
                  : 'bg-slate-100 text-slate-700 border-slate-300'
              }`}
              title="Índice de Choque = FC / PAS (Normal ≤ 0.9)"
            >
              Índ. Choque: {scores.shockIndex}
              {scores.shockRisk ? ' (ALERTA)' : ''}
            </span>
          )}
          <span
            className={`px-2 py-0.5 rounded-full font-extrabold border ${
              scores.news2Score >= 7
                ? 'bg-rose-50 text-rose-700 border-rose-400'
                : scores.news2Score >= 5
                ? 'bg-amber-50 text-amber-800 border-amber-400'
                : 'bg-emerald-50 text-emerald-700 border-emerald-300'
            }`}
            title={scores.news2Triggers.join(', ') || 'Parámetros fisiológicos estables'}
          >
            NEWS2: {scores.news2Score} pts ({scores.news2Level})
          </span>
          {scores.qsofaScore > 0 && (
            <span
              className={`px-2 py-0.5 rounded-full font-extrabold border ${
                scores.qsofaAlert
                  ? 'bg-rose-50 text-rose-700 border-rose-400'
                  : 'bg-amber-50 text-amber-800 border-amber-400'
              }`}
            >
              qSOFA: {scores.qsofaScore}/3
            </span>
          )}
        </div>
      )}

      {/* Exploración Física Regional */}
      <div className="as-grid border-t-0">
        <AcheField
          full
          label="Habitus exterior (edad aparente, marcha, actitud, cooperador, orientación ×3, Glasgow, estado general)"
          name="habitus"
          type="textarea"
          minRows={2}
          enableMedicalSuggestions
          value={data.habitus}
          onChange={(v) => onChangeField('habitus', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Piel y anexos"
          name="ef_piel"
          type="textarea"
          minRows={1}
          value={data.ef_piel}
          onChange={(v) => onChangeField('ef_piel', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Cabeza y cuello"
          name="ef_cabeza"
          type="textarea"
          minRows={1}
          value={data.ef_cabeza}
          onChange={(v) => onChangeField('ef_cabeza', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Tórax / Pulmones"
          name="ef_torax"
          type="textarea"
          minRows={1}
          value={data.ef_torax}
          onChange={(v) => onChangeField('ef_torax', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Cardiovascular"
          name="ef_cv"
          type="textarea"
          minRows={1}
          value={data.ef_cv}
          onChange={(v) => onChangeField('ef_cv', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Abdomen"
          name="ef_abd"
          type="textarea"
          minRows={1}
          value={data.ef_abd}
          onChange={(v) => onChangeField('ef_abd', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Genitales"
          name="ef_gen"
          type="textarea"
          minRows={1}
          value={data.ef_gen}
          onChange={(v) => onChangeField('ef_gen', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Extremidades"
          name="ef_ext"
          type="textarea"
          minRows={1}
          value={data.ef_ext}
          onChange={(v) => onChangeField('ef_ext', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Neurológico"
          name="ef_neuro"
          type="textarea"
          minRows={1}
          value={data.ef_neuro}
          onChange={(v) => onChangeField('ef_neuro', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Columna / Músculo-esquelético"
          name="ef_columna"
          type="textarea"
          minRows={1}
          value={data.ef_columna}
          onChange={(v) => onChangeField('ef_columna', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
