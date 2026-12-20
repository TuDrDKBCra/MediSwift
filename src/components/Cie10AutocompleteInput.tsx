import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Cie10Entry } from '../types/cie10';
import { useCie10Catalog, preloadCie10Catalog } from '../hooks/useCie10Catalog';
import { formatDiagnosticoCie10, registrarFrecuenciaCie } from '../utils/cie10Search';
import { matchesCie10StrictAnd, mergeCie10Results, searchCie10ApiStrict } from '../utils/cie10Api';

interface Props {
  id?: string;
  name?: string;
  value: string;
  onChange: (nextValue: string) => void;
  onPickEntry?: (entry: Cie10Entry) => void;
  multiline?: boolean;
  rows?: number;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  dataFieldId?: string;
  ariaLabel?: string;
}

function getActiveLine(value: string, cursorPos: number, multiline?: boolean) {
  if (!multiline) return { text: value, start: 0, end: value.length };
  const start = value.lastIndexOf('\n', Math.max(0, cursorPos - 1)) + 1;
  const nextNl = value.indexOf('\n', cursorPos);
  const end = nextNl === -1 ? value.length : nextNl;
  return { text: value.slice(start, end), start, end };
}

export function Cie10AutocompleteInput({
  id,
  name,
  value,
  onChange,
  onPickEntry,
  multiline = false,
  rows = 3,
  disabled = false,
  placeholder = '',
  className = '',
  dataFieldId,
  ariaLabel,
}: Props) {
  const { search } = useCie10Catalog();
  const [open, setOpen] = useState(false);
  const [queryText, setQueryText] = useState('');
  const [apiResults, setApiResults] = useState<Cie10Entry[]>([]);
  const [loadingApi, setLoadingApi] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const cursorRef = useRef<number>(value.length);

  const localStrict = useMemo(() => {
    const q = queryText.trim();
    if (q.length < 2 || /\s—\s/.test(q)) return [];
    return search(q, 25).filter((e) => matchesCie10StrictAnd(e, q));
  }, [queryText, search]);

  const items = useMemo(
    () => mergeCie10Results(localStrict, apiResults, 20),
    [localStrict, apiResults],
  );

  useEffect(() => {
    if (!open) return;
    const q = queryText.trim();
    if (q.length < 2 || /\s—\s/.test(q)) {
      setApiResults([]);
      setLoadingApi(false);
      return;
    }
    const ctrl = new AbortController();
    setLoadingApi(true);
    const t = window.setTimeout(async () => {
      const res = await searchCie10ApiStrict(q, { limit: 20, signal: ctrl.signal });
      if (!ctrl.signal.aborted) {
        setApiResults(res);
        setLoadingApi(false);
      }
    }, 180);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [open, queryText]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleTextChange = (nextVal: string, pos: number) => {
    onChange(nextVal);
    cursorRef.current = pos;
    const line = getActiveLine(nextVal, pos, multiline);
    const q = line.text.trim();
    setQueryText(q);
    if (q.length >= 2 && !/\s—\s/.test(q)) {
      preloadCie10Catalog();
      setOpen(true);
      setActiveIndex(-1);
    } else {
      setOpen(false);
      setApiResults([]);
    }
  };

  const applyEntry = (entry: Cie10Entry) => {
    const line = getActiveLine(value, cursorRef.current, multiline);
    const formatted = formatDiagnosticoCie10(entry.code, entry.desc);
    const nextValue = multiline
      ? `${value.slice(0, line.start)}${formatted}${value.slice(line.end)}`
      : formatted;
    onChange(nextValue);
    registrarFrecuenciaCie(entry.code);
    onPickEntry?.(entry);
    setOpen(false);
    setActiveIndex(-1);
    setQueryText('');
    setApiResults([]);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
    } else if (e.key === 'ArrowDown' && items.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % items.length);
    } else if (e.key === 'ArrowUp' && items.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? items.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && items[activeIndex]) {
      e.preventDefault();
      applyEntry(items[activeIndex]);
    }
  };

  return (
    <div ref={wrapRef} className="relative w-full">
      {multiline ? (
        <textarea
          ref={(el) => {
            inputRef.current = el;
          }}
          id={id}
          name={name}
          data-field-id={dataFieldId}
          rows={rows}
          value={value}
          disabled={disabled}
          aria-label={ariaLabel}
          placeholder={placeholder}
          onChange={(e) => handleTextChange(e.target.value, e.target.selectionStart ?? e.target.value.length)}
          onKeyDown={handleKeyDown}
          className={className}
        />
      ) : (
        <input
          ref={(el) => {
            inputRef.current = el;
          }}
          id={id}
          name={name}
          data-field-id={dataFieldId}
          type="text"
          value={value}
          disabled={disabled}
          aria-label={ariaLabel}
          placeholder={placeholder}
          autoComplete="off"
          onChange={(e) => handleTextChange(e.target.value, e.target.selectionStart ?? e.target.value.length)}
          onKeyDown={handleKeyDown}
          className={className}
        />
      )}

      {open && !disabled && (
        <div
          role="listbox"
          aria-label="Coincidencias CIE-10"
          className="absolute left-0 right-0 z-50 mt-1 max-h-64 overflow-y-auto rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl text-xs"
        >
          <div className="px-2.5 py-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
            <span>CIE-10 · «{queryText}»</span>
            <span>{loadingApi ? 'Consultando API…' : `${items.length} coincidencia(s)`}</span>
          </div>
          {items.length === 0 ? (
            <div className="px-3 py-2.5 text-slate-500 dark:text-slate-400 text-center">
              {loadingApi ? 'Buscando en CIE-10…' : 'Sin coincidencias en CIE-10 para esta búsqueda.'}
            </div>
          ) : (
            items.map((item, idx) => (
              <button
                key={`${item.code}-${idx}`}
                type="button"
                role="option"
                aria-selected={idx === activeIndex}
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  applyEntry(item);
                }}
                className={`w-full text-left px-2.5 py-2 flex items-baseline gap-2 border-b last:border-b-0 border-slate-100 dark:border-slate-800 cursor-pointer transition ${
                  idx === activeIndex
                    ? 'bg-sky-100 dark:bg-sky-500/20 text-slate-900 dark:text-white'
                    : 'hover:bg-sky-50 dark:hover:bg-sky-500/15 text-slate-800 dark:text-slate-200'
                }`}
              >
                <span className="font-mono font-bold text-[11px] text-sky-700 dark:text-sky-300 bg-sky-500/10 px-1.5 py-0.5 rounded shrink-0">
                  {item.code}
                </span>
                <span>{item.desc}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
