import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const SectionRn05AlimentacionCuidados: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  return (
    <div className="as-section-group" id="sec-rn-cuidados">
      <div className="as-sec">5. ALIMENTACIÓN Y CUIDADOS DEL RECIÉN NACIDO</div>
      <div className="as-sub text-[11px] text-[#0f766e] font-semibold px-2 py-0.5 bg-teal-50/50 border-b border-slate-200">
        Lactancia materna, evacuaciones y ambiente de cuidado
      </div>

      <div className="as-grid border-t-0 grid-cols-1 sm:grid-cols-2">
        <AcheField
          label="Lactancia / alimentación"
          name="rn_lactancia"
          type="select"
          options={[
            { label: '—', value: '' },
            { label: 'Seno materno exclusivo', value: 'Seno materno exclusivo' },
            { label: 'Mixta', value: 'Mixta' },
            { label: 'Fórmula maternizada', value: 'Fórmula' },
            { label: 'Ayuno / Nutrición parenteral', value: 'Ayuno / NP' },
          ]}
          value={data.rn_lactancia}
          onChange={(v) => onChangeField('rn_lactancia', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Primera micción / meconio"
          name="rn_orina_mec"
          placeholder="Presente / No · horas de vida"
          value={data.rn_orina_mec}
          onChange={(v) => onChangeField('rn_orina_mec', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Cuidados / alojamiento conjunto / incubadora"
          name="rn_cuidados"
          type="textarea"
          minRows={1}
          placeholder="Alojamiento conjunto madre-hijo / termorregulación en cuna térmica / cuidados del cordón umbilical…"
          value={data.rn_cuidados}
          onChange={(v) => onChangeField('rn_cuidados', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
