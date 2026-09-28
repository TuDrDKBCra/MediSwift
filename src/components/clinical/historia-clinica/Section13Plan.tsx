import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const Section13Plan: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  return (
    <div className="as-section-group" id="sec-13">
      <div className="as-sec">13. PLAN DE MANEJO E INDICACIÓN TERAPÉUTICA</div>
      <div className="as-sub">
        Farmacológico + no farmacológico + interconsultas + estudios + recomendaciones + cita de control
      </div>
      <div className="as-grid border-t-0">
        <AcheField
          full
          label="Plan de manejo"
          name="plan"
          type="textarea"
          minRows={3}
          enableMedicalSuggestions
          value={data.plan}
          onChange={(v) => onChangeField('plan', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
