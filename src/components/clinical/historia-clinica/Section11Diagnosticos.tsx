import React, { useState, useMemo } from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';
import { CIE10_URGENCIAS, searchCie10UrgenciasFallback } from '../../../data/cie10Urgencias';
import { formatDiagnosticoCie10 } from '../../../utils/cie10Search';
import { useCie10Catalog } from '../../../hooks/useCie10Catalog';

export const Section11Diagnosticos: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  const [activeCatalog, setActiveCatalog] = useState<'cie10' | 'cie11'>('cie10');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedResult, setSelectedResult] = useState<{ code: string; desc: string } | null>(null);
  const { search, ready } = useCie10Catalog();

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) {
      return CIE10_URGENCIAS.slice(0, 15);
    }
    if (ready && activeCatalog === 'cie10') {
      const results = search(searchQuery, 25);
      if (results.length > 0) return results;
    }
    return searchCie10UrgenciasFallback(searchQuery, 25);
  }, [searchQuery, ready, activeCatalog, search]);

  const handleAddSelected = () => {
    if (!selectedResult) return;
    const formatted = formatDiagnosticoCie10(selectedResult.code, selectedResult.desc);
    const currentDx = data.dx ? String(data.dx).trim() : '';
    const newDx = currentDx ? `${currentDx}\n${formatted}` : formatted;
    onChangeField('dx', newDx);
    if (!data.cie10) {
      onChangeField('cie10', selectedResult.code);
    }
    setSelectedResult(null);
  };

  return (
    <div className="as-section-group" id="sec-cie10">
      <div className="as-sec">11. DIAGNÓSTICOS O PROBLEMAS CLÍNICOS</div>

      <div className="as-grid border-t-0">
        <div className="as-field as-full">
          {!printPreviewMode && (
            <div
              className="no-print-dx bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 mb-2 print:hidden"
            >
              <div className="flex items-center justify-between gap-3 flex-wrap mb-2">
                <span className="font-bold text-[#1F4E79] text-xs">
                  DIRECTORIO Y BUSCADOR COMPLETO CIE-10 / CIE-11
                </span>
                <div className="inline-flex border border-[#1F4E79] rounded-md overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => setActiveCatalog('cie10')}
                    className={`px-3 py-1 font-bold transition ${
                      activeCatalog === 'cie10'
                        ? 'bg-[#1F4E79] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    CIE-10
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveCatalog('cie11')}
                    className={`px-3 py-1 font-bold transition ${
                      activeCatalog === 'cie11'
                        ? 'bg-[#1F4E79] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    CIE-11
                  </button>
                </div>
              </div>

              <div className="flex gap-2 items-start flex-wrap">
                <div className="flex-1 min-w-[240px] flex flex-col gap-1.5">
                  <input
                    type="search"
                    id="cie_search"
                    placeholder="Escriba código CIE o descripción diagnóstica…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-800 outline-none"
                    disabled={readOnly}
                  />

                  <div className="flex gap-2 items-center flex-wrap">
                    <button
                      type="button"
                      disabled={!selectedResult || readOnly}
                      onClick={handleAddSelected}
                      className="px-3 py-1 bg-[#1F4E79] text-white rounded font-bold text-xs hover:bg-[#163a5b] disabled:opacity-50 transition"
                    >
                      ＋ Agregar seleccionado
                    </button>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Doble clic o clic en Agregar para insertar en la nota.
                  </div>
                </div>

                <div className="flex-[2] min-w-[280px]">
                  <select
                    size={5}
                    className="w-full p-1.5 border border-slate-300 rounded bg-white text-xs max-h-[140px]"
                    value={selectedResult ? `${selectedResult.code}|${selectedResult.desc}` : ''}
                    disabled={readOnly}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) {
                        setSelectedResult(null);
                        return;
                      }
                      const [code, ...rest] = val.split('|');
                      setSelectedResult({ code, desc: rest.join('|') });
                    }}
                    onDoubleClick={handleAddSelected}
                  >
                    {searchResults.map((item) => (
                      <option
                        key={item.code}
                        value={`${item.code}|${item.desc}`}
                      >
                        [{item.code}] {item.desc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          <AcheField
            full
            label="Diagnóstico(s) seleccionados"
            name="dx"
            id="dx_textarea"
            type="textarea"
            minRows={2}
            placeholder="Diagnósticos clínicos"
            value={data.dx}
            onChange={(v) => onChangeField('dx', v)}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />
        </div>
      </div>
    </div>
  );
};
