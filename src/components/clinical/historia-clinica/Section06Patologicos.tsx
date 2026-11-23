import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const Section06Patologicos: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
  sectionNumber = '6',
}) => {
  return (
    <div className="as-section-group" id="sec-app">
      <div className="as-sec">{sectionNumber}. ANTECEDENTES PERSONALES PATOLÓGICOS</div>
      <div className="as-grid as-g2 border-t-0">
        <AcheField
          label="Cirugías previas"
          name="app_cirugias"
          placeholder=""
          value={data.app_cirugias}
          onChange={(v) => onChangeField('app_cirugias', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Hospitalizaciones"
          name="app_hosp"
          value={data.app_hosp}
          onChange={(v) => onChangeField('app_hosp', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Diabetes mellitus"
          name="app_dm"
          value={data.app_dm}
          onChange={(v) => onChangeField('app_dm', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Hipertensión arterial"
          name="app_hta"
          value={data.app_hta}
          onChange={(v) => onChangeField('app_hta', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Tiroidopatías"
          name="app_tiroides"
          value={data.app_tiroides}
          onChange={(v) => onChangeField('app_tiroides', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Cáncer"
          name="app_ca"
          value={data.app_ca}
          onChange={(v) => onChangeField('app_ca', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Alergias (meds / alimentos / otras)"
          name="app_alergias"
          value={data.app_alergias}
          onChange={(v) => onChangeField('app_alergias', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Traumatismos / fracturas"
          name="app_trauma"
          value={data.app_trauma}
          onChange={(v) => onChangeField('app_trauma', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Transfusiones"
          name="app_transf"
          value={data.app_transf}
          onChange={(v) => onChangeField('app_transf', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Enf. infectocontagiosas"
          name="app_infec"
          value={data.app_infec}
          onChange={(v) => onChangeField('app_infec', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Medicamentos actuales"
          name="app_meds"
          value={data.app_meds}
          onChange={(v) => onChangeField('app_meds', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Otros (especificar)"
          name="app_otros"
          value={data.app_otros}
          onChange={(v) => onChangeField('app_otros', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
