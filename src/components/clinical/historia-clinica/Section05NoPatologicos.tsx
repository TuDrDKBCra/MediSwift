import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const Section05NoPatologicos: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  return (
    <div className="as-section-group" id="sec-apnp">
      <div className="as-sec">5. ANTECEDENTES PERSONALES NO PATOLÓGICOS</div>
      <div className="as-grid as-g2 border-t-0">
        <AcheField
          label="Hábitos higiénicos"
          name="apnp_higiene"
          value={data.apnp_higiene}
          onChange={(v) => onChangeField('apnp_higiene', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Alimentación adecuada"
          name="apnp_alim"
          value={data.apnp_alim}
          onChange={(v) => onChangeField('apnp_alim', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Baño diario"
          name="apnp_bano"
          placeholder="Sí / No"
          value={data.apnp_bano}
          onChange={(v) => onChangeField('apnp_bano', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Lavado dental diario"
          name="apnp_dientes"
          value={data.apnp_dientes}
          onChange={(v) => onChangeField('apnp_dientes', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Cambio de ropa diario"
          name="apnp_ropa"
          value={data.apnp_ropa}
          onChange={(v) => onChangeField('apnp_ropa', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Vivienda (tipo / servicios)"
          name="apnp_vivienda"
          value={data.apnp_vivienda}
          onChange={(v) => onChangeField('apnp_vivienda', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="N° habitantes / hacinamiento"
          name="apnp_hab"
          value={data.apnp_hab}
          onChange={(v) => onChangeField('apnp_hab', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Zona (urbana / rural / marginada)"
          name="apnp_zona"
          value={data.apnp_zona}
          onChange={(v) => onChangeField('apnp_zona', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Tabaquismo (cig/día · años · ex)"
          name="apnp_tabaco"
          value={data.apnp_tabaco}
          onChange={(v) => onChangeField('apnp_tabaco', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Alcoholismo (tipo · frec. · cant.)"
          name="apnp_alcohol"
          value={data.apnp_alcohol}
          onChange={(v) => onChangeField('apnp_alcohol', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Drogas / sustancias psicoactivas"
          name="apnp_drogas"
          value={data.apnp_drogas}
          onChange={(v) => onChangeField('apnp_drogas', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Otros hábitos / observaciones"
          name="apnp_otros"
          value={data.apnp_otros}
          onChange={(v) => onChangeField('apnp_otros', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
