import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';
import { CIE10_URGENCIAS, searchCie10UrgenciasFallback } from '../../../data/cie10Urgencias';
import { CIE11_URGENCIAS, searchCie11Urgencias } from '../../../data/cie11Urgencias';
import { formatDiagnosticoCie10, registrarFrecuenciaCie } from '../../../utils/cie10Search';
import { useCie10Catalog } from '../../../hooks/useCie10Catalog';
import { Cie11WhoModal } from '../Cie11WhoModal';
import { Plus, Search, Globe, X, Check } from 'lucide-react';

interface CieTagItem {
  code: string;
  desc: string;
}

function parseDxTextToTags(dxText: string): CieTagItem[] {
  if (!dxText || !dxText.trim()) return [];
  // Divide por saltos de línea o punto y coma
  const rawSegments = dxText
    .split(/[\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return rawSegments.map((seg) => {
    // Coincide solo con códigos diagnósticos CIE-10 / CIE-11 reales (al menos un dígito), sin corromper texto libre
    const match = seg.match(/^\[?([A-Z0-9]{1,2}\d[A-Z0-9.]{0,6})\]?(?:\s*[-—:]\s*|\s+)(.*)$/i);
    if (match && match[2]?.trim()) {
      return {
        code: match[1].trim().toUpperCase(),
        desc: match[2].trim(),
      };
    }
    return { code: seg, desc: seg };
  });
}

function tagsToDxText(tags: CieTagItem[]): string {
  return tags.map((t) => (t.code === t.desc ? t.code : `${t.code} — ${t.desc}`)).join('\n');
}

export const Section11Diagnosticos: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
  sectionNumber = '11',
}) => {
  const [activeCatalog, setActiveCatalog] = useState<'cie10' | 'cie11'>('cie10');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedResult, setSelectedResult] = useState<{ code: string; desc: string } | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const [isWhoModalOpen, setIsWhoModalOpen] = useState(false);
  const resultsContainerRef = useRef<HTMLDivElement>(null);

  const { search, ready } = useCie10Catalog();

  const searchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (activeCatalog === 'cie11') {
      return searchCie11Urgencias(q, 25);
    }

    if (!q) {
      return CIE10_URGENCIAS.slice(0, 15);
    }

    if (ready) {
      const results = search(q, 25);
      if (results.length > 0) return results;
    }
    return searchCie10UrgenciasFallback(q, 25);
  }, [searchQuery, activeCatalog, ready, search]);

  useEffect(() => {
    setSelectedIndex(-1);
    setSelectedResult(null);
  }, [searchResults, activeCatalog]);

  useEffect(() => {
    if (selectedIndex < 0 || !resultsContainerRef.current) return;
    const optionEl = resultsContainerRef.current.querySelector<HTMLElement>(
      `[data-option-idx="${selectedIndex}"]`,
    );
    optionEl?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  const tags = useMemo(() => {
    return parseDxTextToTags(String(data.dx || ''));
  }, [data.dx]);

  const handleAddDiagnosis = useCallback(
    (item: { code: string; desc: string }) => {
      if (readOnly) return;
      if (!item.code && !item.desc) return;
      registrarFrecuenciaCie(item.code);

      const currentTags = parseDxTextToTags(String(data.dx || ''));
      // Evitar duplicados exactos
      const exists = currentTags.some(
        (t) => t.code.toUpperCase() === item.code.toUpperCase() && t.code !== t.desc,
      );

      const updatedTags = exists ? currentTags : [...currentTags, item];
      const newDx = tagsToDxText(updatedTags);

      onChangeField('dx', newDx);
      if (!data.cie10) {
        onChangeField('cie10', item.code);
      }
      setSelectedResult(null);
      setSearchQuery('');
    },
    [readOnly, data.dx, data.cie10, onChangeField],
  );

  const handleRemoveTag = (indexToRemove: number) => {
    if (readOnly) return;
    const currentTags = parseDxTextToTags(String(data.dx || ''));
    const updatedTags = currentTags.filter((_, idx) => idx !== indexToRemove);
    const newDx = tagsToDxText(updatedTags);
    onChangeField('dx', newDx);
    if (indexToRemove === 0) {
      onChangeField('cie10', updatedTags[0]?.code || '');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!searchResults.length) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = (selectedIndex + 1) % searchResults.length;
      setSelectedIndex(nextIdx);
      setSelectedResult(searchResults[nextIdx]);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIdx = selectedIndex <= 0 ? searchResults.length - 1 : selectedIndex - 1;
      setSelectedIndex(prevIdx);
      setSelectedResult(searchResults[prevIdx]);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedResult) {
        handleAddDiagnosis(selectedResult);
      } else if (searchResults[0]) {
        handleAddDiagnosis(searchResults[0]);
      }
    } else if (e.key === 'Escape') {
      setSelectedResult(null);
      setSelectedIndex(-1);
    }
  };

  return (
    <div className="as-section-group" id="sec-cie10">
      <div className="as-sec">{sectionNumber}. DIAGNÓSTICOS O PROBLEMAS CLÍNICOS</div>

      <div className="as-grid border-t-0">
        <div className="as-field as-full">
          {!printPreviewMode && (
            <div className="no-print-dx bg-slate-50 border border-slate-300 rounded-lg p-3 mb-2.5 print:hidden text-slate-900">
              {/* Cabecera del buscador */}
              <div className="flex items-center justify-between gap-3 flex-wrap mb-2.5">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#1F4E79] text-xs tracking-wide">
                    DIRECTORIO Y BUSCADOR COMPLETO CIE-10 / CIE-11
                  </span>
                  {activeCatalog === 'cie10' && ready && (
                    <span className="text-[10px] text-emerald-600 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded font-medium">
                      10,982 códigos activos
                    </span>
                  )}
                  {activeCatalog === 'cie11' && (
                    <span className="text-[10px] text-sky-600 bg-sky-50 border border-sky-200 px-1.5 py-0.2 rounded font-medium">
                      37 urgencias + OMS
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {/* Selector CIE-10 / CIE-11 */}
                  <div className="inline-flex border border-[#1F4E79] rounded-md overflow-hidden text-xs">
                    <button
                      type="button"
                      onClick={() => setActiveCatalog('cie10')}
                      className={`px-3 py-1 font-bold transition-colors ${
                        activeCatalog === 'cie10'
                          ? 'bg-[#1F4E79] text-white'
                          : 'bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      CIE-10
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveCatalog('cie11')}
                      className={`px-3 py-1 font-bold transition-colors ${
                        activeCatalog === 'cie11'
                          ? 'bg-[#1F4E79] text-white'
                          : 'bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      CIE-11
                    </button>
                  </div>

                  {/* Botón de apertura a navegador OMS (Zero-Emoji) */}
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => {
                      if (!readOnly) setIsWhoModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-xs"
                    title="Consultar catálogo oficial CIE-11 en la OMS"
                  >
                    <Globe className="w-3.5 h-3.5 text-sky-600" />
                    <span>Navegador OMS</span>
                  </button>
                </div>
              </div>

              {/* Zona de búsqueda y lista combobox */}
              <div className="flex gap-3 items-start flex-wrap">
                {/* Columna Izquierda: Input y botón agregar */}
                <div className="flex-1 min-w-0 w-full sm:min-w-[220px] flex flex-col gap-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      id="cie_search"
                      placeholder={
                        activeCatalog === 'cie11'
                          ? 'Buscar por código o término diagnóstico CIE-11...'
                          : 'Buscar por código o descripción diagnóstica CIE-10...'
                      }
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={handleKeyDown}
                      className="w-full bg-white border border-slate-300 rounded-md pl-8 pr-2.5 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-[#1F4E79] focus:ring-1 focus:ring-[#1F4E79]"
                      disabled={readOnly}
                    />
                  </div>

                  <div className="flex gap-2 items-center flex-wrap">
                    <button
                      type="button"
                      disabled={!selectedResult || readOnly}
                      onClick={() => selectedResult && handleAddDiagnosis(selectedResult)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1F4E79] text-white rounded-md font-bold text-xs hover:bg-[#163a5b] disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Agregar seleccionado</span>
                    </button>
                  </div>
                  <div className="text-[10px] text-slate-500 leading-tight">
                    Presione Enter o haga doble clic en un resultado para agregarlo a la lista de diagnósticos.
                  </div>
                </div>

                {/* Columna Derecha: Resultados interactivos */}
                <div
                  ref={resultsContainerRef}
                  className="flex-[2] min-w-0 w-full sm:min-w-[260px] border border-slate-300 rounded-md bg-white max-h-[140px] overflow-y-auto divide-y divide-slate-100 shadow-inner"
                  role="listbox"
                  aria-label="Resultados de búsqueda diagnóstica"
                >
                  {searchResults.length === 0 ? (
                    <div className="p-3 text-xs text-slate-400 text-center italic">
                      No se encontraron diagnósticos para "{searchQuery}"
                    </div>
                  ) : (
                    searchResults.map((item, idx) => {
                      const isSelected =
                        selectedResult?.code === item.code || selectedIndex === idx;
                      return (
                        <div
                          key={`${item.code}-${idx}`}
                          data-option-idx={idx}
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            if (readOnly) return;
                            setSelectedResult(item);
                            setSelectedIndex(idx);
                          }}
                          onDoubleClick={() => {
                            if (!readOnly) handleAddDiagnosis(item);
                          }}
                          className={`flex items-center justify-between px-2.5 py-1.5 text-xs select-none transition-colors ${
                            readOnly ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                          } ${
                            isSelected
                              ? 'bg-sky-100/90 text-sky-900 font-medium'
                              : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate pr-2">
                            <span className="font-mono font-bold text-[#1F4E79] text-[11px] shrink-0 bg-slate-100 px-1 py-0.5 rounded">
                              {item.code}
                            </span>
                            <span className="truncate">{item.desc}</span>
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 text-sky-700 shrink-0" />}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Contenedor de chips interactivos .cie-tag */}
              {tags.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-600 mb-1.5">
                    Diagnósticos asignados ({tags.length}):
                  </div>
                  <div className="flex flex-wrap gap-1.5" id="cie_tags">
                    {tags.map((tag, idx) => (
                      <span
                        key={`${tag.code}-${idx}`}
                        className="cie-tag inline-flex items-center gap-1.5 bg-sky-50 border border-sky-300 text-sky-900 px-2 py-0.5 rounded-full text-xs font-medium shadow-xs"
                      >
                        <span className="font-mono font-bold text-sky-800">{tag.code}</span>
                        {tag.desc !== tag.code && (
                          <span className="max-w-[220px] truncate text-slate-700">{tag.desc}</span>
                        )}
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => handleRemoveTag(idx)}
                            className="p-0.5 rounded-full hover:bg-rose-100 text-rose-600 hover:text-rose-800 transition-colors ml-0.5"
                            title={`Quitar diagnóstico ${tag.code}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Campo de texto de diagnósticos vinculado al expediente */}
          <AcheField
            full
            label="Diagnóstico(s) clínicos formulados"
            name="dx"
            id="dx_textarea"
            type="textarea"
            minRows={2}
            placeholder=""
            value={data.dx}
            onChange={(v) => onChangeField('dx', v)}
            readOnly={readOnly}
            printPreviewMode={printPreviewMode}
          />

          <Cie11WhoModal
            isOpen={isWhoModalOpen}
            initialQuery={searchQuery}
            onClose={() => setIsWhoModalOpen(false)}
            onSelectDiagnosis={handleAddDiagnosis}
          />
        </div>
      </div>
    </div>
  );
};
