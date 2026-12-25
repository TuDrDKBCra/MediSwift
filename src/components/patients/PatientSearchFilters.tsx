import type { RefObject } from 'react';
import type { Theme } from '../../types';
import type { PatientEstado } from '../../types';
import { ALL_PATIENT_ESTADOS } from '../../constants/patientStatus';
import { Search, X, Filter } from '../../constants/icons';
import {
  COBRO_FILTER_LABEL,
  type CobroFilter,
  type PatientFilterState,
} from '../../utils/patientSearch';
import { insurerDisplayName } from '../../utils/insurerDisplay';

interface Props {
  theme: Theme;
  filters: PatientFilterState;
  insurers: string[];
  onChange: (next: PatientFilterState) => void;
  compact?: boolean;
  searchInputRef?: RefObject<HTMLInputElement | null>;
}

const COBRO_OPTS = Object.keys(COBRO_FILTER_LABEL) as CobroFilter[];

export function PatientSearchFilters({ theme, filters, insurers, onChange, compact, searchInputRef }: Props) {
  const patch = (partial: Partial<PatientFilterState>) => onChange({ ...filters, ...partial });
  const hasExtra =
    filters.estado !== 'all' ||
    filters.aseguradora !== 'all' ||
    filters.prioridad !== 'all' ||
    filters.cobro !== 'all';

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          ref={searchInputRef}
          type="search"
          placeholder="Buscar por nombre, folio, CURP o aseguradora…"
          title="Soporta búsqueda de varias palabras (ej. gomez chubb), folio, CURP, CIE-10 o alergia · Atajo: tecla /"
          value={filters.query}
          onChange={(e) => patch({ query: e.target.value })}
          className={`w-full text-xs rounded-[2px] pl-9 pr-9 py-2 border min-h-[36px] ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
          aria-label="Buscar pacientes"
        />
        {filters.query && (
          <button
            type="button"
            onClick={() => patch({ query: '' })}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
            aria-label="Limpiar búsqueda"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className={`grid grid-cols-2 ${compact ? 'lg:grid-cols-4' : 'sm:grid-cols-2 lg:grid-cols-4'} gap-2`}>
        <label className="block">
          <span className={`text-[10px] font-bold uppercase tracking-wide ${theme.muted}`}>Estado clínico</span>
          <select
            value={filters.estado}
            onChange={(e) => patch({ estado: e.target.value })}
            className={`mt-0.5 w-full text-xs font-semibold rounded-xl px-2 py-2 border min-h-[40px] ${theme.input}`}
          >
            <option value="all">Todos</option>
            {ALL_PATIENT_ESTADOS.map((st: PatientEstado) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={`text-[10px] font-bold uppercase tracking-wide ${theme.muted}`}>Aseguradora</span>
          <select
            value={filters.aseguradora}
            onChange={(e) => patch({ aseguradora: e.target.value })}
            className={`mt-0.5 w-full text-xs font-semibold rounded-xl px-2 py-2 border min-h-[40px] ${theme.input}`}
          >
            <option value="all">Todas</option>
            {insurers.map((a) => (
              <option key={a} value={a}>
                {insurerDisplayName(a)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={`text-[10px] font-bold uppercase tracking-wide ${theme.muted}`}>Triage</span>
          <select
            value={filters.prioridad}
            onChange={(e) => patch({ prioridad: e.target.value })}
            className={`mt-0.5 w-full text-xs font-semibold rounded-xl px-2 py-2 border min-h-[40px] ${theme.input}`}
          >
            <option value="all">Todas</option>
            <option value="Rojo">Rojo</option>
            <option value="Naranja">Naranja</option>
            <option value="Amarillo">Amarillo</option>
            <option value="Verde">Verde</option>
            <option value="Azul">Azul</option>
          </select>
        </label>
        <label className="block">
          <span className={`text-[10px] font-bold uppercase tracking-wide ${theme.muted}`}>
            <Filter className="w-3 h-3 inline mr-1" />
            Cobro / aseguradora
          </span>
          <select
            value={filters.cobro}
            onChange={(e) => patch({ cobro: e.target.value as CobroFilter })}
            className={`mt-0.5 w-full text-xs font-semibold rounded-xl px-2 py-2 border min-h-[40px] ${theme.input}`}
          >
            {COBRO_OPTS.map((c) => (
              <option key={c} value={c}>
                {COBRO_FILTER_LABEL[c]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {hasExtra && (
        <button
          type="button"
          className="text-[11px] font-bold text-mdc-teal"
          onClick={() =>
            onChange({
              ...filters,
              estado: 'all',
              aseguradora: 'all',
              prioridad: 'all',
              cobro: 'all',
            })
          }
        >
          Quitar filtros
        </button>
      )}
    </div>
  );
}
