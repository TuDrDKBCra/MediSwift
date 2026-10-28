import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const SectionRn02PartoNacimiento: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  return (
    <div className="as-section-group" id="sec-rn-parto">
      <div className="as-sec">2. DATOS DEL PARTO Y NACIMIENTO</div>
      <div className="as-sub text-[11px] text-[#0f766e] font-semibold px-2 py-0.5 bg-teal-50/50 border-b border-slate-200">
        Detalles del nacimiento y somatometría inicial al nacer
      </div>

      <div className="as-grid border-t-0 grid-cols-1 sm:grid-cols-3">
        <AcheField
          label="Fecha y hora de nacimiento"
          name="rn_fecha_nac"
          type="datetime-local"
          value={data.rn_fecha_nac}
          onChange={(v) => onChangeField('rn_fecha_nac', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Lugar del nacimiento"
          name="rn_lugar"
          placeholder="Hospital / Quirófano / Toco-cirugía…"
          value={data.rn_lugar}
          onChange={(v) => onChangeField('rn_lugar', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Tipo de parto"
          name="rn_parto"
          type="select"
          options={[
            { label: '—', value: '' },
            { label: 'Vaginal eutócico', value: 'Vaginal eutócico' },
            { label: 'Vaginal distócico', value: 'Vaginal distócico' },
            { label: 'Cesárea', value: 'Cesárea' },
            { label: 'Fórceps / vacuum', value: 'Fórceps / vacuum' },
          ]}
          value={data.rn_parto}
          onChange={(v) => onChangeField('rn_parto', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Presentación"
          name="rn_presentacion"
          placeholder="Cefálica / Podálica / Pélvica…"
          value={data.rn_presentacion}
          onChange={(v) => onChangeField('rn_presentacion', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Líquido amniótico"
          name="rn_la"
          placeholder="Claro / Meconial fluido / Meconial espeso…"
          value={data.rn_la}
          onChange={(v) => onChangeField('rn_la', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Edad gestacional (sem + días)"
          name="rn_eg"
          placeholder="Ej. 39 + 2 sem"
          value={data.rn_eg}
          onChange={(v) => onChangeField('rn_eg', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Peso al nacer (g)"
          name="rn_peso"
          placeholder="Ej. 3150"
          value={data.rn_peso}
          onChange={(v) => onChangeField('rn_peso', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Longitud al nacer (cm)"
          name="rn_talla"
          placeholder="Ej. 50"
          value={data.rn_talla}
          onChange={(v) => onChangeField('rn_talla', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Perímetro cefálico (cm)"
          name="rn_pc"
          placeholder="Ej. 34.5"
          value={data.rn_pc}
          onChange={(v) => onChangeField('rn_pc', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Clasificación peso/EG"
          name="rn_clasif"
          type="select"
          options={[
            { label: '—', value: '' },
            { label: 'Adecuado para EG (AEG)', value: 'Adecuado para EG (AEG)' },
            { label: 'Pequeño para EG (PEG)', value: 'Pequeño para EG (PEG)' },
            { label: 'Grande para EG (GEG)', value: 'Grande para EG (GEG)' },
            { label: 'Prematuro', value: 'Prematuro' },
            { label: 'Postérmino', value: 'Postérmino' },
          ]}
          value={data.rn_clasif}
          onChange={(v) => onChangeField('rn_clasif', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
