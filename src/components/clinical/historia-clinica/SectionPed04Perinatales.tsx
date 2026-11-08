import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const SectionPed04Perinatales: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  return (
    <div className="as-section-group" id="sec-ped-perinatales">
      <div className="as-sec">4. ANTECEDENTES PERINATALES</div>
      <div className="as-sub text-[11px] text-[#1e3a8a] font-semibold px-2 py-0.5 bg-sky-50/50 border-b border-slate-200">
        Relevantes en pediatría (gestación, parto, periodo neonatal)
      </div>

      <div className="as-grid border-t-0 grid-cols-1 sm:grid-cols-3">
        <AcheField
          label="Gesta / Para / Abortos / Cesáreas"
          name="ped_gesta"
          placeholder="G P A C"
          value={data.ped_gesta}
          onChange={(v) => onChangeField('ped_gesta', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Control prenatal"
          name="ped_cpn"
          type="select"
          options={[
            { label: '—', value: '' },
            { label: 'Adecuado', value: 'Adecuado' },
            { label: 'Inadecuado', value: 'Inadecuado' },
            { label: 'Ninguno', value: 'Ninguno' },
            { label: 'Desconocido', value: 'Desconocido' },
          ]}
          value={data.ped_cpn}
          onChange={(v) => onChangeField('ped_cpn', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Edad gestacional al nacer (sem)"
          name="ped_eg_sem"
          placeholder="Semanas"
          value={data.ped_eg_sem}
          onChange={(v) => onChangeField('ped_eg_sem', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Tipo de parto"
          name="ped_parto"
          type="select"
          options={[
            { label: '—', value: '' },
            { label: 'Vaginal', value: 'Vaginal' },
            { label: 'Cesárea', value: 'Cesárea' },
            { label: 'Instrumentado', value: 'Instrumentado' },
            { label: 'Desconocido', value: 'Desconocido' },
          ]}
          value={data.ped_parto}
          onChange={(v) => onChangeField('ped_parto', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Peso al nacer (g)"
          name="ped_peso_nacer"
          placeholder="Gramos"
          value={data.ped_peso_nacer}
          onChange={(v) => onChangeField('ped_peso_nacer', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="APGAR (1 / 5 min)"
          name="ped_apgar"
          placeholder="1 min / 5 min"
          value={data.ped_apgar}
          onChange={(v) => onChangeField('ped_apgar', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Complicaciones perinatales / UCIN"
          name="ped_perinatal_comp"
          placeholder="Sin complicaciones / fototerapia / estancia en UCIN…"
          value={data.ped_perinatal_comp}
          onChange={(v) => onChangeField('ped_perinatal_comp', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
