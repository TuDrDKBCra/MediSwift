import React, { useState } from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';
import { Clock, FolderOpen } from 'lucide-react';
import { HistorialEstudiosModal } from '../HistorialEstudiosModal';

export const Section10Estudios: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
  patient,
}) => {
  const [isHistorialOpen, setIsHistorialOpen] = useState(false);

  const handleInsertSummary = (summaryText: string) => {
    const current = (data.estudios || '').trim();
    const updated = current ? `${current}\n\n${summaryText}` : summaryText;
    onChangeField('estudios', updated);
  };

  return (
    <div className="as-section-group" id="sec-gabinete">
      <div className="as-sec flex items-center justify-between">
        <span>10. RESULTADOS DE ESTUDIOS DE LABORATORIO, GABINETE Y OTROS</span>
        {!readOnly && !printPreviewMode && patient && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsHistorialOpen(true);
            }}
            className="px-2 py-0.5 rounded bg-white/20 hover:bg-white/30 text-white text-[10.5px] font-medium transition cursor-pointer flex items-center gap-1 border border-white/30"
            title="Abrir ventana emergente con los laboratorios y estudios de gabinete documentados previamente"
          >
            <FolderOpen className="w-3 h-3" />
            <span>Consultar Estudios Previos</span>
          </button>
        )}
      </div>

      <div className="as-sub">
        Incluir estudios previos y actuales (fechas y hallazgos relevantes)
      </div>

      <div className="as-grid border-t-0">
        <AcheField
          full
          label="Estudios"
          name="estudios"
          type="textarea"
          minRows={2}
          placeholder="Estudios de laboratorio, gabinete u otros hallazgos clínicos relevantes"
          value={data.estudios}
          onChange={(v) => onChangeField('estudios', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>

      {/* Modal emergente de acceso rápido a estudios previos */}
      {isHistorialOpen && patient && (
        <HistorialEstudiosModal
          patient={patient}
          theme={{ panel: 'bg-white', text: 'text-slate-900', muted: 'text-slate-500', border: 'border-slate-200' } as any}
          onClose={() => setIsHistorialOpen(false)}
          onInsertSummary={handleInsertSummary}
        />
      )}
    </div>
  );
};
