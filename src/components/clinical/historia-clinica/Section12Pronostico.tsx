import React from 'react';
import type { BaseSectionProps } from './types';

const PRONOSTICO_OPTIONS = ['Bueno', 'Regular', 'Malo', 'Reservado', 'Grave', 'Otro'] as const;

export const Section12Pronostico: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
  sectionNumber = '12',
}) => {
  const selectedPronostico = data.pronostico || '';

  return (
    <div className="as-section-group" id="sec-pronostico">
      <div className="as-sec">{sectionNumber}. PRONÓSTICO</div>

      <div className="as-prognostico-box">
        <div className="as-prognostico-title">Pronóstico</div>

        {printPreviewMode ? (
          <div className="flex items-center gap-3">
            <span className="font-bold text-xs px-2.5 py-0.5 rounded bg-blue-50 text-[#1F4E79] border border-blue-200">
              {selectedPronostico || 'No referido'}
            </span>
            {data.pronostico_fund && (
              <span className="text-xs text-slate-700">
                — {data.pronostico_fund}
              </span>
            )}
          </div>
        ) : (
          <>
            <div className="as-prognostico-opts">
              {PRONOSTICO_OPTIONS.map((opt) => (
                <label key={opt}>
                  <input
                    type="radio"
                    name="pronostico"
                    value={opt}
                    checked={selectedPronostico === opt}
                    disabled={readOnly}
                    onChange={() => onChangeField('pronostico', opt)}
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>

            <input
              type="text"
              name="pronostico_fund"
              className="as-val as-prognostico-fund"
              placeholder=""
              value={data.pronostico_fund || ''}
              disabled={readOnly}
              onChange={(e) => onChangeField('pronostico_fund', e.target.value)}
            />
          </>
        )}
      </div>
    </div>
  );
};
