import React, { useEffect } from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';
import { SomatometryEngine } from '../../../services/clinicalEngine/somatometry';

export const SectionPed09ExploracionFisica: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  const handlePesoChange = (v: string) => {
    onChangeField('peso', v);
    const res = SomatometryEngine.calculateImc(v, data.talla);
    if (res.imc !== null) {
      onChangeField('imc', `${res.imc} (${res.clasificacion})`);
    }
  };

  const handleTallaChange = (v: string) => {
    onChangeField('talla', v);
    const res = SomatometryEngine.calculateImc(data.peso, v);
    if (res.imc !== null) {
      onChangeField('imc', `${res.imc} (${res.clasificacion})`);
    }
  };

  return (
    <div className="as-section-group" id="sec-ped-ef">
      <div className="as-sec">9. EXPLORACIÓN FÍSICA PEDIÁTRICA</div>
      <div className="as-sub text-[11px] text-[#1e3a8a] font-semibold px-2 py-0.5 bg-sky-50/50 border-b border-slate-200">
        Signos vitales y somatometría (percentiles según curvas oficiales / OMS-CDC)
      </div>

      <div className="as-grid border-t-0 grid-cols-2 sm:grid-cols-4">
        <AcheField
          label="Peso (kg)"
          name="peso"
          inputMode="decimal"
          placeholder="Ej. 14.5"
          value={data.peso}
          onChange={handlePesoChange}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Talla / Longitud (cm)"
          name="talla"
          inputMode="decimal"
          placeholder="Ej. 95"
          value={data.talla}
          onChange={handleTallaChange}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Perímetro cefálico (cm)"
          name="ped_pc"
          inputMode="decimal"
          placeholder="Ej. 48.5"
          value={data.ped_pc}
          onChange={(v) => onChangeField('ped_pc', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="IMC / Estado nutricional"
          name="imc"
          placeholder="Calculado"
          value={data.imc}
          onChange={(v) => onChangeField('imc', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="FC (lpm)"
          name="fc"
          placeholder="Ej. 100"
          value={data.fc}
          onChange={(v) => onChangeField('fc', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="FR (rpm)"
          name="fr"
          placeholder="Ej. 24"
          value={data.fr}
          onChange={(v) => onChangeField('fr', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Temp (°C)"
          name="temp"
          placeholder="Ej. 36.6"
          value={data.temp}
          onChange={(v) => onChangeField('temp', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="SatO₂ (%)"
          name="sato2"
          placeholder="Ej. 98"
          value={data.sato2}
          onChange={(v) => onChangeField('sato2', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="PA (si aplica)"
          name="pa"
          placeholder="mmHg"
          value={data.pa}
          onChange={(v) => onChangeField('pa', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Percentil peso / talla / PC"
          name="ped_percentiles"
          placeholder="P50 / P75…"
          value={data.ped_percentiles}
          onChange={(v) => onChangeField('ped_percentiles', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>

      <div className="as-grid border-t-0">
        <AcheField
          full
          label="Habitus exterior / estado general"
          name="habitus"
          type="textarea"
          minRows={1}
          value={data.habitus}
          onChange={(v) => onChangeField('habitus', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Cabeza / fontanelas / cuello"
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
          label="Tórax / pulmones"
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
          label="Genitales / escala de Tanner (si aplica)"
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
          label="Extremidades / caderas / columna"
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
          label="Neurológico / reflejos"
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
          label="Piel y anexos"
          name="ef_piel"
          type="textarea"
          minRows={1}
          value={data.ef_piel}
          onChange={(v) => onChangeField('ef_piel', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
