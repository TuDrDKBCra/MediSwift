import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const Section04Heredofamiliares: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
  sectionNumber = '4',
}) => {
  return (
    <div className="as-section-group" id="sec-ahf">
      <div className="as-sec">{sectionNumber}. ANTECEDENTES HEREDOFAMILIARES</div>
      <div className="as-grid as-g3 border-t-0">
        <AcheField
          label="Diabetes mellitus"
          name="ahf_dm"
          placeholder=""
          value={data.ahf_dm}
          onChange={(v) => onChangeField('ahf_dm', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Hipertensión arterial"
          name="ahf_hta"
          value={data.ahf_hta}
          onChange={(v) => onChangeField('ahf_hta', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Cardiopatías"
          name="ahf_cardio"
          value={data.ahf_cardio}
          onChange={(v) => onChangeField('ahf_cardio', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Tiroidopatías"
          name="ahf_tiroides"
          value={data.ahf_tiroides}
          onChange={(v) => onChangeField('ahf_tiroides', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Cáncer"
          name="ahf_ca"
          value={data.ahf_ca}
          onChange={(v) => onChangeField('ahf_ca', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Nefropatías"
          name="ahf_nefro"
          value={data.ahf_nefro}
          onChange={(v) => onChangeField('ahf_nefro', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Enf. mentales / psiquiátricas"
          name="ahf_mental"
          value={data.ahf_mental}
          onChange={(v) => onChangeField('ahf_mental', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Tuberculosis"
          name="ahf_tb"
          value={data.ahf_tb}
          onChange={(v) => onChangeField('ahf_tb', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Asma / Alergias"
          name="ahf_asma"
          value={data.ahf_asma}
          onChange={(v) => onChangeField('ahf_asma', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Otros (especificar)"
          name="ahf_otros"
          value={data.ahf_otros}
          onChange={(v) => onChangeField('ahf_otros', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
