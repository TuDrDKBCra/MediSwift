import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export interface Section07Props extends BaseSectionProps {
  isMale?: boolean;
}

export const Section07GinecoObstetricos: React.FC<Section07Props> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
  isMale = false,
}) => {
  const effectiveReadOnly = readOnly || isMale;

  return (
    <div className="as-section-group" id="sec-ago">
      <div className="as-sec flex items-center justify-between">
        <span>7. ANTECEDENTES GINECO-OBSTÉTRICOS</span>
        {isMale && (
          <span className="as-go-na-badge">No aplica · paciente masculino</span>
        )}
      </div>
      <div className="as-sub">
        Completar en pacientes femeninas o cuando sea clínicamente relevante
      </div>

      <div className="as-grid as-g4 border-t-0">
        <AcheField
          label="Menarca"
          name="go_menarca"
          value={isMale ? 'No aplica' : data.go_menarca}
          onChange={(v) => onChangeField('go_menarca', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Ciclos / Ritmo"
          name="go_ciclos"
          value={isMale ? 'No aplica' : data.go_ciclos}
          onChange={(v) => onChangeField('go_ciclos', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="FUM"
          name="go_fum"
          value={isMale ? 'No aplica' : data.go_fum}
          onChange={(v) => onChangeField('go_fum', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="IVSA"
          name="go_ivsa"
          value={isMale ? 'No aplica' : data.go_ivsa}
          onChange={(v) => onChangeField('go_ivsa', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />

        <AcheField
          label="Gestas (G)"
          name="go_g"
          value={isMale ? 'No aplica' : data.go_g}
          onChange={(v) => onChangeField('go_g', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Partos (P)"
          name="go_p"
          value={isMale ? 'No aplica' : data.go_p}
          onChange={(v) => onChangeField('go_p', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Cesáreas (C)"
          name="go_c"
          value={isMale ? 'No aplica' : data.go_c}
          onChange={(v) => onChangeField('go_c', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Abortos (A)"
          name="go_a"
          value={isMale ? 'No aplica' : data.go_a}
          onChange={(v) => onChangeField('go_a', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />

        <AcheField
          label="Ectópicos"
          name="go_ect"
          value={isMale ? 'No aplica' : data.go_ect}
          onChange={(v) => onChangeField('go_ect', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="# Parejas"
          name="go_parejas"
          value={isMale ? 'No aplica' : data.go_parejas}
          onChange={(v) => onChangeField('go_parejas', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="MAC"
          name="go_mac"
          value={isMale ? 'No aplica' : data.go_mac}
          onChange={(v) => onChangeField('go_mac', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Menopausia"
          name="go_meno"
          value={isMale ? 'No aplica' : data.go_meno}
          onChange={(v) => onChangeField('go_meno', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />

        <AcheField
          label="Últ. Papanicolau"
          name="go_pap"
          value={isMale ? 'No aplica' : data.go_pap}
          onChange={(v) => onChangeField('go_pap', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Resultado Pap"
          name="go_pap_res"
          value={isMale ? 'No aplica' : data.go_pap_res}
          onChange={(v) => onChangeField('go_pap_res', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Embarazo actual"
          name="go_emb"
          value={isMale ? 'No aplica' : data.go_emb}
          onChange={(v) => onChangeField('go_emb', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="FPP"
          name="go_fpp"
          value={isMale ? 'No aplica' : data.go_fpp}
          onChange={(v) => onChangeField('go_fpp', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />

        <AcheField
          full
          label="Otros / Observaciones"
          name="go_otros"
          value={isMale ? 'No aplica' : data.go_otros}
          onChange={(v) => onChangeField('go_otros', v)}
          readOnly={effectiveReadOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
