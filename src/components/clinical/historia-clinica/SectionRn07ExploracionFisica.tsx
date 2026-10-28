import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const SectionRn07ExploracionFisica: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  return (
    <div className="as-section-group" id="sec-rn-ef">
      <div className="as-sec">7. EXPLORACIÓN FÍSICA DEL RECIÉN NACIDO</div>
      <div className="as-sub text-[11px] text-[#0f766e] font-semibold px-2 py-0.5 bg-teal-50/50 border-b border-slate-200">
        Somatometría actual, reflejos arcaicos y exploración neonatal minuciosa
      </div>

      <div className="as-grid border-t-0 grid-cols-2 sm:grid-cols-4">
        <AcheField
          label="Peso actual (g o kg)"
          name="peso"
          placeholder="Ej. 3150 g"
          value={data.peso}
          onChange={(v) => onChangeField('peso', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Longitud actual (cm)"
          name="talla"
          placeholder="Ej. 50"
          value={data.talla}
          onChange={(v) => onChangeField('talla', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="PC actual (cm)"
          name="rn_pc_act"
          placeholder="Ej. 34.5"
          value={data.rn_pc_act}
          onChange={(v) => onChangeField('rn_pc_act', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Coloración / Ictericia"
          name="rn_ictericia"
          placeholder="Kramer zona 1-5 / Sin ictericia"
          value={data.rn_ictericia}
          onChange={(v) => onChangeField('rn_ictericia', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="FC (lpm)"
          name="fc"
          placeholder="Ej. 138"
          value={data.fc}
          onChange={(v) => onChangeField('fc', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="FR (rpm)"
          name="fr"
          placeholder="Ej. 44"
          value={data.fr}
          onChange={(v) => onChangeField('fr', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Temp (°C)"
          name="temp"
          placeholder="Ej. 36.8"
          value={data.temp}
          onChange={(v) => onChangeField('temp', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="SatO₂ (%)"
          name="sato2"
          placeholder="Ej. 97"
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
          placeholder="Postura en flexión, llanto vigoroso, reactivo a estímulos…"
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
          placeholder="Fontanela anterior normotensa, paladar íntegro sin fisura, permeabilidad de coanas…"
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
          placeholder="Murmullo vesicular simétrico bilateral, sin tiraje, ruidos cardiacos sin soplos…"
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
          placeholder="Blando, depresible, muñón umbilical con 2 arterias y 1 vena sin eritema ni secreción…"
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
          placeholder="Genitales acordes a sexo biológico, permeabilidad anal confirmada…"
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
          placeholder="Maniobras de Ortolani y Barlow negativas, simetría de pliegues femorales, pulsos femorales palpables…"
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
          placeholder="Turgencia adecuada, vérnix caseosa, mancha mongólica sacra, ausencia de ictericia…"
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
          placeholder="Moro simétrico, succión vigorosa, búsqueda presente, prensión palmar y plantar presentes…"
          value={data.ef_neuro}
          onChange={(v) => onChangeField('ef_neuro', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
