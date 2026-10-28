import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const SectionPed01bTutor: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  return (
    <div className="as-section-group" id="sec-tutor">
      <div className="as-sec">1b. MADRE / PADRE / TUTOR RESPONSABLE</div>
      <div className="as-sub text-[11px] text-[#1e3a8a] font-semibold px-2 py-0.5 bg-sky-50/50 border-b border-slate-200">
        Identificación del responsable legal (práctica pediátrica / consentimiento informado)
      </div>

      <div className="as-grid border-t-0 grid-cols-1 sm:grid-cols-3">
        <AcheField
          label="Nombre del tutor"
          name="tutor_nombre"
          value={data.tutor_nombre}
          onChange={(v) => onChangeField('tutor_nombre', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Parentesco"
          name="tutor_parentesco"
          placeholder="Madre / Padre / Abuelo(a)…"
          value={data.tutor_parentesco}
          onChange={(v) => onChangeField('tutor_parentesco', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Edad del tutor"
          name="tutor_edad"
          value={data.tutor_edad}
          onChange={(v) => onChangeField('tutor_edad', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Ocupación"
          name="tutor_ocupacion"
          value={data.tutor_ocupacion}
          onChange={(v) => onChangeField('tutor_ocupacion', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Escolaridad"
          name="tutor_escolaridad"
          value={data.tutor_escolaridad}
          onChange={(v) => onChangeField('tutor_escolaridad', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Teléfono alterno"
          name="tutor_tel"
          type="tel"
          value={data.tutor_tel}
          onChange={(v) => onChangeField('tutor_tel', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
