import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const SectionPed05AlimentacionDesarrollo: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  return (
    <div className="as-section-group" id="sec-ped-alimentacion">
      <div className="as-sec">5. ALIMENTACIÓN Y DESARROLLO</div>
      <div className="as-sub text-[11px] text-[#1e3a8a] font-semibold px-2 py-0.5 bg-sky-50/50 border-b border-slate-200">
        Nutrición infantil e hitos del desarrollo psicomotor
      </div>

      <div className="as-grid border-t-0 grid-cols-1 sm:grid-cols-2">
        <AcheField
          label="Alimentación actual"
          name="ped_alimentacion"
          placeholder="Seno materno / Fórmula / Mixta / Sólidos"
          value={data.ped_alimentacion}
          onChange={(v) => onChangeField('ped_alimentacion', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Destete / ablactación"
          name="ped_ablactacion"
          placeholder="Edad de inicio de sólidos"
          value={data.ped_ablactacion}
          onChange={(v) => onChangeField('ped_ablactacion', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Desarrollo psicomotor (hitos)"
          name="ped_desarrollo"
          type="textarea"
          minRows={1}
          placeholder="Sostén cefálico, sedestación, marcha, lenguaje, control de esfínteres…"
          value={data.ped_desarrollo}
          onChange={(v) => onChangeField('ped_desarrollo', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Escolaridad / guardería"
          name="ped_escuela"
          placeholder="Guardería / preescolar / primaria"
          value={data.ped_escuela}
          onChange={(v) => onChangeField('ped_escuela', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Sueño / conducta"
          name="ped_sueno"
          placeholder="Patrón de sueño, conducta habitual"
          value={data.ped_sueno}
          onChange={(v) => onChangeField('ped_sueno', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
