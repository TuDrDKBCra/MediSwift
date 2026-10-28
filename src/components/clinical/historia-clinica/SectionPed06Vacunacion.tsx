import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const SectionPed06Vacunacion: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  return (
    <div className="as-section-group" id="sec-ped-vacunas">
      <div className="as-sec">6. ESQUEMA DE VACUNACIÓN</div>
      <div className="as-sub text-[11px] text-[#1e3a8a] font-semibold px-2 py-0.5 bg-sky-50/50 border-b border-slate-200">
        Cartilla Nacional de Salud / esquema vigente
      </div>

      <div className="as-grid border-t-0">
        <AcheField
          full
          label="Vacunas (completas / incompletas / pendientes)"
          name="ped_vacunas"
          type="textarea"
          minRows={2}
          placeholder="BCG, Hepatitis B, Hexavalente acelular, Neumococo conjugada, Rotavirus, SRP, DPT, Influenza, COVID-19…"
          value={data.ped_vacunas}
          onChange={(v) => onChangeField('ped_vacunas', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
