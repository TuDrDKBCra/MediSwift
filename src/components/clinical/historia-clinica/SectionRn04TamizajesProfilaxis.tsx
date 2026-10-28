import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const SectionRn04TamizajesProfilaxis: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  return (
    <div className="as-section-group" id="sec-rn-tamizajes">
      <div className="as-sec">4. TAMIZAJES Y PROFILAXIS</div>
      <div className="as-sub text-[11px] text-[#0f766e] font-semibold px-2 py-0.5 bg-teal-50/50 border-b border-slate-200">
        Profilaxis neonatal de rutina y pruebas obligatorias de tamizaje
      </div>

      <div className="as-grid border-t-0 grid-cols-1 sm:grid-cols-3">
        <AcheField
          label="Vitamina K"
          name="rn_vitk"
          type="select"
          options={[
            { label: '—', value: '' },
            { label: 'Aplicada', value: 'Aplicada' },
            { label: 'No', value: 'No' },
            { label: 'Pendiente', value: 'Pendiente' },
          ]}
          value={data.rn_vitk}
          onChange={(v) => onChangeField('rn_vitk', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Profilaxis oftálmica"
          name="rn_oftal"
          type="select"
          options={[
            { label: '—', value: '' },
            { label: 'Aplicada', value: 'Aplicada' },
            { label: 'No', value: 'No' },
          ]}
          value={data.rn_oftal}
          onChange={(v) => onChangeField('rn_oftal', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="BCG / Hep B (si aplica)"
          name="rn_vacunas_nac"
          placeholder="Aplicadas / pendientes"
          value={data.rn_vacunas_nac}
          onChange={(v) => onChangeField('rn_vacunas_nac', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Tamiz metabólico"
          name="rn_tamiz_met"
          type="select"
          options={[
            { label: '—', value: '' },
            { label: 'Tomado', value: 'Tomado' },
            { label: 'Pendiente', value: 'Pendiente' },
            { label: 'Resultado normal', value: 'Resultado normal' },
            { label: 'Anormal / seguimiento', value: 'Anormal / seguimiento' },
          ]}
          value={data.rn_tamiz_met}
          onChange={(v) => onChangeField('rn_tamiz_met', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Tamiz auditivo"
          name="rn_tamiz_aud"
          type="select"
          options={[
            { label: '—', value: '' },
            { label: 'Pasa', value: 'Pasa' },
            { label: 'No pasa / retest', value: 'No pasa / retest' },
            { label: 'Pendiente', value: 'Pendiente' },
          ]}
          value={data.rn_tamiz_aud}
          onChange={(v) => onChangeField('rn_tamiz_aud', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Tamiz cardiaco (SpO₂)"
          name="rn_tamiz_card"
          type="select"
          options={[
            { label: '—', value: '' },
            { label: 'Normal', value: 'Normal' },
            { label: 'Sospechoso', value: 'Sospechoso' },
            { label: 'Pendiente', value: 'Pendiente' },
          ]}
          value={data.rn_tamiz_card}
          onChange={(v) => onChangeField('rn_tamiz_card', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Resultados / observaciones de tamiz"
          name="rn_tamiz_obs"
          type="textarea"
          minRows={1}
          placeholder="Folio de tarjeta de tamiz, centro de procesamiento, observaciones…"
          value={data.rn_tamiz_obs}
          onChange={(v) => onChangeField('rn_tamiz_obs', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
