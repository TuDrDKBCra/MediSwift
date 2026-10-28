import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';
import { ShieldCheck, Activity, AlertTriangle } from 'lucide-react';

export const SectionRn03ValoracionInmediata: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  // Interpretación dinámica de APGAR 1 y 5 min
  const getApgarBadge = (valStr?: string) => {
    if (!valStr || !valStr.trim()) return null;
    const num = parseInt(valStr.trim(), 10);
    if (isNaN(num)) return null;
    if (num >= 7) {
      return (
        <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
          Normal (sin depresión)
        </span>
      );
    }
    if (num >= 4) {
      return (
        <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
          Depresión moderada
        </span>
      );
    }
    return (
      <span className="text-[10px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
        Depresión severa
      </span>
    );
  };

  // Interpretación dinámica de Silverman-Andersen (menor es mejor)
  const getSilvermanBadge = (valStr?: string) => {
    if (!valStr || !valStr.trim()) return null;
    const num = parseInt(valStr.trim(), 10);
    if (isNaN(num)) return null;
    if (num === 0) {
      return (
        <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
          Sin dificultad resp.
        </span>
      );
    }
    if (num <= 3) {
      return (
        <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
          Dificultad leve
        </span>
      );
    }
    if (num <= 5) {
      return (
        <span className="text-[10px] font-semibold text-orange-700 bg-orange-50 border border-orange-200 px-1.5 py-0.5 rounded">
          Dificultad moderada
        </span>
      );
    }
    return (
      <span className="text-[10px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
        Dificultad severa
      </span>
    );
  };

  return (
    <div className="as-section-group" id="sec-rn-valoracion">
      <div className="as-sec">3. VALORACIÓN INMEDIATA DEL RN</div>
      <div className="as-sub text-[11px] text-[#0f766e] font-semibold px-2 py-0.5 bg-teal-50/50 border-b border-slate-200 flex items-center justify-between">
        <span>APGAR y dificultad respiratoria (Silverman-Andersen) — NOM-007</span>
      </div>

      <div className="as-grid border-t-0 grid-cols-1 sm:grid-cols-3">
        <div>
          <AcheField
            label="APGAR 1 min"
            name="rn_apgar1"
            placeholder="0–10"
            value={data.rn_apgar1}
            onChange={(v) => onChangeField('rn_apgar1', v)}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          {!printPreviewMode && data.rn_apgar1 && (
            <div className="px-2 pt-0.5 pb-1">{getApgarBadge(data.rn_apgar1)}</div>
          )}
        </div>

        <div>
          <AcheField
            label="APGAR 5 min"
            name="rn_apgar5"
            placeholder="0–10"
            value={data.rn_apgar5}
            onChange={(v) => onChangeField('rn_apgar5', v)}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          {!printPreviewMode && data.rn_apgar5 && (
            <div className="px-2 pt-0.5 pb-1">{getApgarBadge(data.rn_apgar5)}</div>
          )}
        </div>

        <AcheField
          label="APGAR 10 min (si aplica)"
          name="rn_apgar10"
          placeholder="0–10"
          value={data.rn_apgar10}
          onChange={(v) => onChangeField('rn_apgar10', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />

        <div>
          <AcheField
            label="Silverman-Andersen"
            name="rn_silverman"
            placeholder="0–10 (menor es mejor)"
            value={data.rn_silverman}
            onChange={(v) => onChangeField('rn_silverman', v)}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
          {!printPreviewMode && data.rn_silverman && (
            <div className="px-2 pt-0.5 pb-1">{getSilvermanBadge(data.rn_silverman)}</div>
          )}
        </div>

        <AcheField
          label="Reanimación"
          name="rn_reanim"
          type="select"
          options={[
            { label: 'No', value: 'No' },
            { label: 'Estímulos', value: 'Estímulos' },
            { label: 'VPP', value: 'VPP' },
            { label: 'Intubación', value: 'Intubación' },
            { label: 'Masaje / fármacos', value: 'Masaje / fármacos' },
          ]}
          value={data.rn_reanim}
          onChange={(v) => onChangeField('rn_reanim', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />

        <AcheField
          label="Método EG clínica"
          name="rn_metodo_eg"
          type="select"
          options={[
            { label: '—', value: '' },
            { label: 'Capurro', value: 'Capurro' },
            { label: 'Ballard', value: 'Ballard' },
            { label: 'USG obstétrico', value: 'USG obstétrico' },
            { label: 'FUM', value: 'FUM' },
          ]}
          value={data.rn_metodo_eg}
          onChange={(v) => onChangeField('rn_metodo_eg', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />

        <AcheField
          full
          label="Observaciones de la reanimación / transición"
          name="rn_reanim_obs"
          type="textarea"
          minRows={1}
          placeholder="Respuesta a maniobras iniciales, esfuerzo respiratorio, permeabilidad de vía aérea…"
          value={data.rn_reanim_obs}
          onChange={(v) => onChangeField('rn_reanim_obs', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
