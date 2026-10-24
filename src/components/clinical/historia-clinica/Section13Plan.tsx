import React, { useMemo } from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';
import { checkMedicationSafety } from '../../../utils/swiftsClinicalCore';

export const Section13Plan: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  const safetyAlerts = useMemo(
    () =>
      checkMedicationSafety(
        [data.alergias_lista, data.app_alergias_det].filter(Boolean).join('; '),
        data.plan || '',
      ),
    [data.alergias_lista, data.app_alergias_det, data.plan],
  );

  return (
    <div className="as-section-group" id="sec-13">
      <div className="as-sec">13. PLAN DE MANEJO E INDICACIÓN TERAPÉUTICA</div>
      <div className="as-sub">
        Farmacológico + no farmacológico + interconsultas + estudios + recomendaciones + cita de control
      </div>

      {/* Detector en vivo de Alergias Cruzadas e Interacciones Medicamentosas */}
      {!printPreviewMode && safetyAlerts.length > 0 && (
        <div className="no-print space-y-1.5 p-2 bg-rose-50/70 border-x border-[#1F4E79]/30">
          {safetyAlerts.map((alert, idx) => (
            <div
              key={idx}
              role="alert"
              className={`px-3 py-2 rounded-md border text-xs leading-snug ${
                alert.level === 'critical'
                  ? 'bg-rose-50 border-rose-500 text-rose-900'
                  : 'bg-amber-50 border-amber-500 text-amber-900'
              }`}
            >
              <div className="font-extrabold uppercase tracking-wide">{alert.title}</div>
              <div className="mt-0.5 font-medium">{alert.detail}</div>
            </div>
          ))}
        </div>
      )}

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
