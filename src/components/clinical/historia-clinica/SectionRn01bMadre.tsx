import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const SectionRn01bMadre: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  return (
    <div className="as-section-group" id="sec-rn-madre">
      <div className="as-sec">1b. DATOS DE LA MADRE</div>
      <div className="as-sub text-[11px] text-[#0f766e] font-semibold px-2 py-0.5 bg-teal-50/50 border-b border-slate-200">
        Antecedentes obstétricos y perinatales maternos
      </div>

      <div className="as-grid border-t-0 grid-cols-1 sm:grid-cols-3">
        <AcheField
          label="Nombre de la madre"
          name="rn_madre_nombre"
          value={data.rn_madre_nombre}
          onChange={(v) => onChangeField('rn_madre_nombre', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Edad materna"
          name="rn_madre_edad"
          placeholder="Años"
          value={data.rn_madre_edad}
          onChange={(v) => onChangeField('rn_madre_edad', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Gesta / Para / Abortos / Cesáreas"
          name="rn_gesta"
          placeholder="G P A C"
          value={data.rn_gesta}
          onChange={(v) => onChangeField('rn_gesta', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Grupo y Rh materno"
          name="rn_madre_grupo"
          placeholder="Ej. O positivo"
          value={data.rn_madre_grupo}
          onChange={(v) => onChangeField('rn_madre_grupo', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Control prenatal"
          name="rn_cpn"
          type="select"
          options={[
            { label: '—', value: '' },
            { label: 'Adecuado', value: 'Adecuado' },
            { label: 'Inadecuado', value: 'Inadecuado' },
            { label: 'Ninguno', value: 'Ninguno' },
          ]}
          value={data.rn_cpn}
          onChange={(v) => onChangeField('rn_cpn', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Patologías maternas"
          name="rn_madre_pat"
          placeholder="DMG, preeclampsia, ITU, corioamnionitis…"
          value={data.rn_madre_pat}
          onChange={(v) => onChangeField('rn_madre_pat', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Medicamentos / exposiciones en el embarazo"
          name="rn_madre_meds"
          placeholder="Inductores de madurez, antibióticos, suplementos…"
          value={data.rn_madre_meds}
          onChange={(v) => onChangeField('rn_madre_meds', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
