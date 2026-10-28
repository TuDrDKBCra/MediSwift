import { useState, useMemo, useEffect } from 'react';
import type { Theme } from '../../types';
import {
  ESPECIALIDADES_CATALOGO_COMPLETO,
  ESPECIALIDADES_ACTIVAS_DEFAULT,
  getActiveEspecialidades,
  saveActiveEspecialidades,
  type EspecialidadItem,
} from '../../constants/catalogs';
import { Stethoscope, CheckCircle, Search, RotateCcw, X } from '../../constants/icons';

interface Props {
  theme: Theme;
  onNotify?: (msg: string, type: 'success' | 'error' | 'warning') => void;
}

const CATEGORIAS_CONFIG: Record<
  EspecialidadItem['categoria'],
  { label: string; badgeCls: string }
> = {
  clinica: {
    label: 'Especialidades Clínicas',
    badgeCls: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  },
  quirurgica: {
    label: 'Especialidades Quirúrgicas',
    badgeCls: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
  },
  pediatria_materno: {
    label: 'Pediatría y Materno-Infantil',
    badgeCls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  criticos_apoyo: {
    label: 'Servicios de Apoyo y Críticos',
    badgeCls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
};

export function EspecialidadesAdminPanel({ theme, onNotify }: Props) {
  const [activas, setActivas] = useState<string[]>(() => getActiveEspecialidades());
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('todas');

  useEffect(() => {
    const reload = () => {
      setActivas(getActiveEspecialidades());
    };
    window.addEventListener('mediswift_tenant_changed', reload);
    window.addEventListener('mediswift_especialidades_changed', reload);
    return () => {
      window.removeEventListener('mediswift_tenant_changed', reload);
      window.removeEventListener('mediswift_especialidades_changed', reload);
    };
  }, []);

  const filteredEspecialidades = useMemo(() => {
    return ESPECIALIDADES_CATALOGO_COMPLETO.filter((item) => {
      const matchCat = selectedCat === 'todas' || item.categoria === selectedCat;
      const matchSearch =
        !search.trim() ||
        item.nombre.toLowerCase().includes(search.toLowerCase().trim());
      return matchCat && matchSearch;
    });
  }, [search, selectedCat]);

  const toggleItem = (nombre: string) => {
    const next = activas.includes(nombre)
      ? activas.filter((n) => n !== nombre)
      : [...activas, nombre];
    setActivas(next);
    saveActiveEspecialidades(next);
    onNotify?.(
      activas.includes(nombre)
        ? `Especialidad "${nombre}" desactivada de interconsultas.`
        : `Especialidad "${nombre}" activada para interconsultas.`,
      'success'
    );
  };

  const handleSelectAll = () => {
    const allNames = ESPECIALIDADES_CATALOGO_COMPLETO.map((e) => e.nombre);
    setActivas(allNames);
    saveActiveEspecialidades(allNames);
    onNotify?.('Todas las especialidades hospitalarias han sido activadas.', 'success');
  };

  const handleRestoreDefaults = () => {
    setActivas([...ESPECIALIDADES_ACTIVAS_DEFAULT]);
    saveActiveEspecialidades([...ESPECIALIDADES_ACTIVAS_DEFAULT]);
    onNotify?.('Cartera restaurada a especialidades nativas de AcheSwift.', 'success');
  };

  const handleDeselectAll = () => {
    setActivas([]);
    saveActiveEspecialidades([]);
    onNotify?.('Se han desactivado todas las especialidades.', 'warning');
  };

  return (
    <section className={`rounded-2xl border overflow-hidden shadow-sm ${theme.panel} ${theme.border}`}>
      <header className={`px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${theme.border}`}>
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-mdc-teal/15 text-mdc-teal border border-mdc-teal/30">
            <Stethoscope className="w-5 h-5" strokeWidth={2} />
          </div>
          <div>
            <h3 className={`font-bold text-base uppercase tracking-wide ${theme.text}`}>
              Cartera de Especialidades para Interconsulta
            </h3>
            <p className={`text-xs ${theme.muted}`}>
              Active o desactive las especialidades disponibles en el hospital. Los cambios se reflejan al instante en Solicitudes y AcheSwift.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-mdc-blue/10 text-mdc-blue border border-mdc-blue/20">
            {activas.length} de {ESPECIALIDADES_CATALOGO_COMPLETO.length} activas
          </span>
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="his-btn-secondary text-xs px-3 py-1.5 flex items-center gap-1.5"
            title="Restaurar a las especialidades activas nativas de AcheSwift"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>AcheSwift por Defecto</span>
          </button>
          <button
            type="button"
            onClick={handleSelectAll}
            className="his-btn-secondary text-xs px-3 py-1.5 flex items-center gap-1.5"
            title="Activar todo el catálogo hospitalario"
          >
            <CheckCircle className="w-3.5 h-3.5" />
            <span>Activar Todo</span>
          </button>
          <button
            type="button"
            onClick={handleDeselectAll}
            className="his-btn-secondary text-xs px-3 py-1.5 flex items-center gap-1.5"
            title="Desactivar todo"
          >
            <X className="w-3.5 h-3.5" />
            <span>Desactivar Todo</span>
          </button>
        </div>
      </header>

      {/* Controles de búsqueda y filtros */}
      <div className={`p-4 border-b flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/40 ${theme.border}`}>
        <div className="relative flex-1 min-w-[220px]">
          <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${theme.muted}`} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar especialidad médica por nombre..."
            className={`w-full pl-9 pr-3 py-2 border rounded-xl text-xs ${theme.input}`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCat('todas')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              selectedCat === 'todas'
                ? 'bg-mdc-blue text-white shadow-xs'
                : `hover:bg-slate-200 dark:hover:bg-slate-800 ${theme.muted}`
            }`}
          >
            Todas ({ESPECIALIDADES_CATALOGO_COMPLETO.length})
          </button>
          {Object.entries(CATEGORIAS_CONFIG).map(([catKey, config]) => {
            const count = ESPECIALIDADES_CATALOGO_COMPLETO.filter((e) => e.categoria === catKey).length;
            return (
              <button
                key={catKey}
                type="button"
                onClick={() => setSelectedCat(catKey)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  selectedCat === catKey
                    ? 'bg-mdc-blue text-white shadow-xs'
                    : `hover:bg-slate-200 dark:hover:bg-slate-800 ${theme.muted}`
                }`}
              >
                {config.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid interactivo de especialidades con switches */}
      <div className="p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredEspecialidades.map((item) => {
            const isActive = activas.includes(item.nombre);
            const catConfig = CATEGORIAS_CONFIG[item.categoria];

            return (
              <div
                key={item.id}
                onClick={() => toggleItem(item.nombre)}
                className={`p-3.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-3 select-none ${
                  isActive
                    ? 'bg-white dark:bg-slate-800 border-teal-500/40 shadow-xs ring-1 ring-teal-500/20'
                    : 'bg-slate-100/60 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 opacity-65 hover:opacity-100'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold truncate ${isActive ? theme.text : theme.muted}`}>
                      {item.nombre}
                    </span>
                    {isActive && (
                      <CheckCircle className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${catConfig.badgeCls}`}>
                      {catConfig.label}
                    </span>
                  </div>
                </div>

                {/* Toggle Switch */}
                <button
                  type="button"
                  aria-pressed={isActive}
                  className={`w-11 h-6 rounded-full transition-colors relative shrink-0 p-0.5 focus:outline-hidden ${
                    isActive ? 'bg-mdc-teal' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleItem(item.nombre);
                  }}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                      isActive ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>

        {filteredEspecialidades.length === 0 && (
          <p className={`text-center py-8 text-sm ${theme.muted}`}>
            No se encontraron especialidades que coincidan con los filtros de búsqueda.
          </p>
        )}
      </div>
    </section>
  );
}
