import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const SectionRn07ExploracionFisica: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
  sectionNumber = '8',
}) => {
  return (
    <div className="as-section-group" id="sec-exploracion">
      <div className="as-sec">{sectionNumber}. EXPLORACIÓN FÍSICA DEL RECIÉN NACIDO</div>
      <div className="as-sub text-[11px] text-[#0f766e] font-semibold px-2 py-0.5 bg-teal-50/50 border-b border-slate-200">
        Somatometría actual, reflejos arcaicos y exploración neonatal minuciosa
      </div>

      <div className="as-grid as-g4 border-t-0 grid-cols-2 sm:grid-cols-4">
        <AcheField
          label="Peso actual (g o kg)"
          name="peso"
          placeholder=""
          value={data.peso}
          onChange={(v) => onChangeField('peso', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Longitud actual (cm)"
          name="talla"
          placeholder=""
          value={data.talla}
          onChange={(v) => onChangeField('talla', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="PC actual (cm)"
          name="rn_pc_act"
          placeholder=""
          value={data.rn_pc_act}
          onChange={(v) => onChangeField('rn_pc_act', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Coloración / Ictericia"
          name="rn_ictericia"
          placeholder=""
          value={data.rn_ictericia}
          onChange={(v) => onChangeField('rn_ictericia', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="FC (lpm)"
          name="fc"
          placeholder=""
          value={data.fc}
          onChange={(v) => onChangeField('fc', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="FR (rpm)"
          name="fr"
          placeholder=""
          value={data.fr}
          onChange={(v) => onChangeField('fr', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Temp (°C)"
          name="temp"
          placeholder=""
          value={data.temp}
          onChange={(v) => onChangeField('temp', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="SatO₂ (%)"
          name="sato2"
          placeholder=""
          value={data.sato2}
          onChange={(v) => onChangeField('sato2', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>

      <div className="as-grid border-t-0">
        <AcheField
          full
          label="Aspecto general / tono muscular / actividad"
          name="habitus"
          type="textarea"
          minRows={1}
          placeholder=""
          value={data.habitus}
          onChange={(v) => onChangeField('habitus', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Cabeza, fontanelas, suturas, ojos, oídos, boca"
          name="ef_cabeza"
          type="textarea"
          minRows={1}
          placeholder=""
          value={data.ef_cabeza}
          onChange={(v) => onChangeField('ef_cabeza', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Tórax / ruidos respiratorios / ruidos cardiacos"
          name="ef_torax"
          type="textarea"
          minRows={1}
          placeholder=""
          value={data.ef_torax}
          onChange={(v) => onChangeField('ef_torax', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Abdomen / cordón umbilical"
          name="ef_abd"
          type="textarea"
          minRows={1}
          placeholder=""
          value={data.ef_abd}
          onChange={(v) => onChangeField('ef_abd', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Genitales y región anorrectal"
          name="ef_gen"
          type="textarea"
          minRows={1}
          placeholder=""
          value={data.ef_gen}
          onChange={(v) => onChangeField('ef_gen', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Caderas (Ortolani / Barlow) y extremidades"
          name="ef_ext"
          type="textarea"
          minRows={1}
          placeholder=""
          value={data.ef_ext}
          onChange={(v) => onChangeField('ef_ext', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Piel y anexos"
          name="ef_piel"
          type="textarea"
          minRows={1}
          placeholder=""
          value={data.ef_piel}
          onChange={(v) => onChangeField('ef_piel', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          full
          label="Neurológico / reflejos primitivos"
          name="ef_neuro"
          type="textarea"
          minRows={1}
          placeholder=""
          value={data.ef_neuro}
          onChange={(v) => onChangeField('ef_neuro', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
