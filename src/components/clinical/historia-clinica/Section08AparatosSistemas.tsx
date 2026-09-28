import React from 'react';
import type { BaseSectionProps, AcheSwiftHistoriaClinicaData } from './types';
import { AutoExpandTextarea } from '../../common/AutoExpandTextarea';

interface SystemDefinition {
  id: string;
  name: string;
  detailKey: keyof AcheSwiftHistoriaClinicaData;
  checks: Array<{ key: keyof AcheSwiftHistoriaClinicaData; label: string }>;
}

const SYSTEMS: SystemDefinition[] = [
  {
    id: 'dig',
    name: 'DIGESTIVO',
    detailKey: 'dig_det',
    checks: [
      { key: 'dig_dolor', label: 'Dolor' },
      { key: 'dig_naus', label: 'Náuseas' },
      { key: 'dig_vom', label: 'Vómito' },
      { key: 'dig_diar', label: 'Diarrea' },
      { key: 'dig_estr', label: 'Estreñimiento' },
      { key: 'dig_agr', label: 'Agruras' },
      { key: 'dig_dist', label: 'Distensión' },
      { key: 'dig_mel', label: 'Melena' },
      { key: 'dig_hem', label: 'Hematemesis' },
    ],
  },
  {
    id: 'resp',
    name: 'RESPIRATORIO',
    detailKey: 'resp_det',
    checks: [
      { key: 'resp_tos', label: 'Tos' },
      { key: 'resp_disn', label: 'Disnea' },
      { key: 'resp_dolor', label: 'Dolor torácico' },
      { key: 'resp_exp', label: 'Expectoración' },
      { key: 'resp_hem', label: 'Hemoptisis' },
      { key: 'resp_sib', label: 'Sibilancias' },
    ],
  },
  {
    id: 'cv',
    name: 'CARDIOVASCULAR',
    detailKey: 'cv_det',
    checks: [
      { key: 'cv_palp', label: 'Palpitaciones' },
      { key: 'cv_dolor', label: 'Dolor precordial' },
      { key: 'cv_disn', label: 'Disnea esfuerzo' },
      { key: 'cv_edema', label: 'Edema' },
      { key: 'cv_sinc', label: 'Síncope' },
      { key: 'cv_clau', label: 'Claudicación' },
    ],
  },
  {
    id: 'gu',
    name: 'GENITOURINARIO',
    detailKey: 'gu_det',
    checks: [
      { key: 'gu_disu', label: 'Disuria' },
      { key: 'gu_pola', label: 'Polaquiuria' },
      { key: 'gu_hem', label: 'Hematúria' },
      { key: 'gu_sec', label: 'Secreción' },
      { key: 'gu_inc', label: 'Incontinencia' },
      { key: 'gu_lumb', label: 'Dolor lumbar' },
      { key: 'gu_disp', label: 'Dispareunia' },
    ],
  },
  {
    id: 'sn',
    name: 'SISTEMA NERVIOSO',
    detailKey: 'sn_det',
    checks: [
      { key: 'sn_cef', label: 'Cefalea' },
      { key: 'sn_mar', label: 'Mareo' },
      { key: 'sn_ver', label: 'Vértigo' },
      { key: 'sn_conv', label: 'Convulsiones' },
      { key: 'sn_par', label: 'Parestesias' },
      { key: 'sn_deb', label: 'Debilidad' },
      { key: 'sn_vis', label: 'Alt. visión/audición/olfato' },
    ],
  },
  {
    id: 'me',
    name: 'MÚSCULO-ESQUELÉTICO',
    detailKey: 'me_det',
    checks: [
      { key: 'me_mia', label: 'Mialgias' },
      { key: 'me_art', label: 'Artralgias' },
      { key: 'me_rig', label: 'Rigidez' },
      { key: 'me_lim', label: 'Limitación mov' },
      { key: 'me_con', label: 'Contractura' },
      { key: 'me_dol', label: 'Dolor cervical/dorsal/lumbar' },
    ],
  },
  {
    id: 'en',
    name: 'ENDÓCRINO / METAB.',
    detailKey: 'en_det',
    checks: [
      { key: 'en_poliu', label: 'Poliuria' },
      { key: 'en_polid', label: 'Polidipsia' },
      { key: 'en_polif', label: 'Polifagia' },
      { key: 'en_peso', label: 'Pérdida/ganancia peso' },
      { key: 'en_temp', label: 'Intol. calor/frío' },
    ],
  },
  {
    id: 'piel',
    name: 'PIEL Y ANEXOS',
    detailKey: 'piel_det',
    checks: [
      { key: 'piel_pru', label: 'Prurito' },
      { key: 'piel_eru', label: 'Erupciones' },
      { key: 'piel_ulc', label: 'Úlceras' },
      { key: 'piel_col', label: 'Cambio coloración' },
      { key: 'piel_cab', label: 'Caída cabello' },
    ],
  },
  {
    id: 'hem',
    name: 'HEMATOLÓGICO',
    detailKey: 'hem_det',
    checks: [
      { key: 'hem_sang', label: 'Sangrado fácil' },
      { key: 'hem_equ', label: 'Equimosis' },
      { key: 'hem_pet', label: 'Petequias' },
      { key: 'hem_ade', label: 'Adenopatías' },
    ],
  },
];

export const Section08AparatosSistemas: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  return (
    <div className="as-section-group" id="sec-ipas">
      <div className="as-sec">8. INTERROGATORIO POR APARATOS Y SISTEMAS</div>
      <div className="as-sub">
        Marque lo positivo. Si todo negativo escriba NEGADO y detalle lo positivo.
      </div>

      <div className="border-t-0">
        {SYSTEMS.map((sys) => {
          const detailValue = (data[sys.detailKey] as string) || '';
          const positiveChecks = sys.checks.filter((c) => Boolean(data[c.key]));

          return (
            <div key={sys.id} className="as-row-sys">
              <div className="as-sys-lab">{sys.name}</div>
              <div className="as-sys-cont">
                {printPreviewMode ? (
                  <div>
                    {positiveChecks.length > 0 && (
                      <div className="text-[11px] font-semibold text-rose-800 mb-1">
                        Positivos:{' '}
                        {positiveChecks.map((c) => c.label).join(', ')}
                      </div>
                    )}
                    <div className="as-val as-val-multiline">
                      {detailValue || (positiveChecks.length === 0 ? 'NEGADO' : '')}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="as-sys-checks">
                      {sys.checks.map((chk) => (
                        <label key={String(chk.key)}>
                          <input
                            type="checkbox"
                            name={String(chk.key)}
                            checked={Boolean(data[chk.key])}
                            disabled={readOnly}
                            onChange={(e) => onChangeField(chk.key, e.target.checked)}
                          />
                          <span>{chk.label}</span>
                        </label>
                      ))}
                    </div>
                    <AutoExpandTextarea
                      className="as-val as-sys-textarea"
                      name={String(sys.detailKey)}
                      placeholder="Detalle / NEGADO"
                      value={detailValue}
                      onChange={(e) => onChangeField(sys.detailKey, e.target.value)}
                      minRows={1}
                      readOnly={readOnly}
                    />
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
