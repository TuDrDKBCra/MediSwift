import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const Section10Estudios: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  return (
    <div className="as-section-group" id="sec-gabinete">
      <div className="as-sec">10. RESULTADOS DE ESTUDIOS DE LABORATORIO, GABINETE Y OTROS</div>
      <div className="as-sub">
        Incluir estudios previos y actuales (fechas y hallazgos relevantes)
      </div>
      <div className="as-grid border-t-0">
        <AcheField
          full
          label="Estudios"
          name="estudios"
          type="textarea"
          minRows={2}
          placeholder="Estudios de laboratorio, gabinete u otros hallazgos"
          value={data.estudios}
          onChange={(v) => onChangeField('estudios', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
