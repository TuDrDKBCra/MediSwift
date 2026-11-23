import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const Section02Motivo: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
  sectionNumber = '2',
}) => {
  return (
    <div className="as-section-group" id="sec-motivo">
      <div className="as-sec">{sectionNumber}. MOTIVO DE CONSULTA</div>
      <div className="as-grid border-t-0">
        <AcheField
          full
          label="Motivo principal"
          name="motivo"
          type="textarea"
          minRows={1}
          value={data.motivo}
          onChange={(v) => onChangeField('motivo', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
