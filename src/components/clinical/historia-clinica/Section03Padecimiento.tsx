import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const Section03Padecimiento: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  return (
    <div className="as-section-group" id="sec-padecimiento">
      <div className="as-sec">3. PADECIMIENTO ACTUAL (Principio y Evolución)</div>
      <div className="as-sub">
        Incluir: inicio, evolución cronológica, características, tratamientos previos
        (convencionales / alternativos / tradicionales)
      </div>
      <div className="as-grid border-t-0">
        <AcheField
          full
          label="Descripción del padecimiento actual"
          name="padecimiento"
          type="textarea"
          minRows={3}
          enableMedicalSuggestions
          value={data.padecimiento}
          onChange={(v) => onChangeField('padecimiento', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
