import { useMemo, useState } from 'react';
import type { Med, Theme } from '../../types';
import { getStockLevel } from '../../utils/stockLevel';
import { PosologyCombobox } from './PosologyCombobox';
import { Plus, Search, X, Shield, Pill, Sparkles, AlertTriangle, CheckCircle } from '../../constants/icons';

function rankMed(med: Med, query: string): number {
  const q = query.toLowerCase().trim();
  if (!q) return 0;
  const n = med.nombre.toLowerCase();
  const p = med.presentacion.toLowerCase();
  const c = med.codigo.toLowerCase();
  if (c === q || c.startsWith(q)) return 0;
  if (n.startsWith(q)) return 1;
  if (n.includes(q)) return 2;
  if (c.includes(q)) return 2;
  if (p.includes(q)) return 3;
  return 99;
}

const CATEGORIES = [
  { id: 'all', label: 'Todos' },
  { id: 'analgesicos', label: 'Analgésicos / AINEs', keywords: ['paracetamol', 'ketorolaco', 'ibuprofeno', 'metamizol', 'tramadol', 'diclofenaco', 'naproxeno', 'aspirina', 'clonixinato', 'celecoxib'] },
  { id: 'antibioticos', label: 'Antibióticos', keywords: ['amoxicilina', 'ceftriaxona', 'ciprofloxacino', 'levofloxacino', 'ampicilina', 'claritromicina', 'azitromicina', 'cefalotina', 'amikacina', 'gentamicina', 'metronidazol', 'clindamicina'] },
  { id: 'gastro', label: 'Gastrointestinal', keywords: ['omeprazol', 'pantoprazol', 'ranitidina', 'metoclopramida', 'ondansetron', 'butilhioscina', 'hidroxido', 'aluminio', 'magnesio', 'sucralfato', 'difenidol'] },
  { id: 'soluciones', label: 'Soluciones e IV', keywords: ['solucion', 'solución', 'fisiologica', 'fisiológica', 'hartmann', 'glucosada', 'cloruro', 'agua inyectable', 'dextrosa', 'salina'] },
  { id: 'respiratorio', label: 'Respiratorio', keywords: ['salbutamol', 'ipratropio', 'budesonida', 'dexametasona', 'ambroxol', 'bromhexina', 'montelukast', 'loratadina', 'clorfenamina'] },
  { id: 'cardio', label: 'Cardiovascular', keywords: ['captopril', 'enalapril', 'losartan', 'losartán', 'amlodipino', 'furosemida', 'nitroglicerina', 'hidralazina', 'metoprolol', 'propranolol'] },
  { id: 'otros', label: 'Otros / Insumos', keywords: [] },
];

interface Props {
  medStock: Med[];
  theme: Theme;
  readOnly?: boolean;
  onAdd: (med: Med, posology: string, cantidad: number) => void;
  patient?: import('../../types').Patient;
}

export function MedPickerSection({ medStock, theme, readOnly, onAdd, patient }: Props) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selected, setSelected] = useState<Med | null>(null);
  const [posology, setPosology] = useState('');
  const [cantidad, setCantidad] = useState(1);

  // Calculadora pediátrica
  const isPediatric = Boolean(patient && (patient.edad !== undefined ? patient.edad < 18 : false));
  const [pedDoseMgKg, setPedDoseMgKg] = useState<string>('');
  const [pedConcentrationMg, setPedConcentrationMg] = useState<string>('250');
  const [pedConcentrationMl, setPedConcentrationMl] = useState<string>('5');
  const [pedFrequency, setPedFrequency] = useState<string>('8');

  const filteredByCategory = useMemo(() => {
    if (selectedCategory === 'all') return medStock;
    const cat = CATEGORIES.find((c) => c.id === selectedCategory);
    if (!cat) return medStock;

    if (cat.id === 'otros') {
      const allKeywords = CATEGORIES.flatMap((c) => c.keywords || []);
      return medStock.filter((m) => {
        const text = `${m.nombre} ${m.presentacion}`.toLowerCase();
        return !allKeywords.some((k) => text.includes(k));
      });
    }

    return medStock.filter((m) => {
      const text = `${m.nombre} ${m.presentacion}`.toLowerCase();
      return (cat.keywords || []).some((k) => text.includes(k));
    });
  }, [medStock, selectedCategory]);

  const filtered = useMemo(() => {
    const q = search.trim();
    return [...filteredByCategory]
      .map((m) => ({ med: m, rank: rankMed(m, q) }))
      .filter((x) => !q || x.rank < 99)
      .sort((a, b) => {
        // Priorizar disponibles sobre agotados
        if (a.med.stock > 0 && b.med.stock <= 0) return -1;
        if (a.med.stock <= 0 && b.med.stock > 0) return 1;
        return a.rank - b.rank || a.med.nombre.localeCompare(b.med.nombre, 'es');
      })
      .slice(0, 35)
      .map((x) => x.med);
  }, [filteredByCategory, search]);

  // Búsqueda de sustitutos disponibles de la misma categoría o grupo terapéutico
  const substitutes = useMemo(() => {
    if (!selected || selected.stock > 0) return [];
    const keywords = (CATEGORIES.find((c) => c.keywords?.some((k) => selected.nombre.toLowerCase().includes(k)))?.keywords) || [];
    return medStock.filter((m) => {
      if (m.id === selected.id || m.stock <= 0) return false;
      const text = `${m.nombre} ${m.presentacion}`.toLowerCase();
      return keywords.some((k) => text.includes(k));
    }).slice(0, 3);
  }, [selected, medStock]);

  const handleSelectMed = (med: Med) => {
    setSelected(med);
    setCantidad(1);

    // Sugerencia inteligente de posología según la forma farmacéutica
    const pres = med.presentacion.toLowerCase();
    if (pres.includes('amp') || pres.includes('iny') || pres.includes('solución iny') || pres.includes('f.a.')) {
      setPosology('1 ampolleta IV / IM Dosis Única');
    } else if (pres.includes('tab') || pres.includes('comp') || pres.includes('cap')) {
      setPosology('1 tableta vía oral cada 8 horas por 5 días');
    } else if (pres.includes('susp') || pres.includes('jbe') || pres.includes('jarabe')) {
      setPosology('5 ml vía oral cada 8 horas por 5 días');
    } else if (pres.includes('gotas') || pres.includes('oft') || pres.includes('sol. oft')) {
      setPosology('2 gotas cada 8 horas por 7 días');
    } else if (pres.includes('gel') || pres.includes('crema') || pres.includes('ung') || pres.includes('pomada')) {
      setPosology('Aplicar capa delgada cada 12 horas por 7 días');
    } else {
      setPosology('1 dosis vía oral cada 8 horas');
    }
  };

  const handleAdd = () => {
    if (!selected || !posology.trim() || readOnly) return;
    onAdd(selected, posology.trim(), Math.max(1, cantidad));
    setPosology('');
    setCantidad(1);
    setSelected(null);
  };

  return (
    <div className={`p-4 sm:p-5 rounded-2xl border ${theme.border} ${theme.panel} shadow-xs space-y-4`}>
      {/* Header del Catálogo */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Pill className="w-5 h-5 text-mdc-teal" />
          <h3 className={`text-sm sm:text-base font-bold ${theme.text}`}>
            Inventario y Dosificación Rápida
          </h3>
        </div>
        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700`}>
          {filtered.length} disponibles
        </span>
      </div>

      {/* Buscador Rápido */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          disabled={readOnly}
          placeholder="Buscar por nombre genérico/comercial, código o presentación…"
          className={`w-full pl-10 pr-9 py-2.5 border rounded-xl text-sm transition focus:ring-2 focus:ring-mdc-teal focus:border-mdc-teal ${theme.input}`}
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Chips de Categorías */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {CATEGORIES.map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition border ${
                active
                  ? 'bg-mdc-teal text-slate-950 border-mdc-teal shadow-xs'
                  : 'bg-white dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-mdc-teal/50'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Lista de Medicamentos Filtrados */}
      <div className={`max-h-60 overflow-y-auto rounded-xl border divide-y ${theme.border} bg-white dark:bg-slate-900/60 shadow-inner`}>
        {filtered.length === 0 ? (
          <div className={`p-6 text-sm text-center ${theme.muted}`}>
            <p className="font-semibold">No se encontraron medicamentos disponibles en stock con ese criterio.</p>
            <p className="text-xs mt-1">Verifique la búsqueda o seleccione otra categoría.</p>
          </div>
        ) : (
          filtered.map((med) => {
            const stock = getStockLevel(med.stock);
            const active = selected?.id === med.id;
            return (
              <button
                key={med.id}
                type="button"
                disabled={readOnly}
                onClick={() => handleSelectMed(med)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition ${
                  active
                    ? 'bg-teal-500/15 dark:bg-teal-500/25 border-l-4 border-l-mdc-teal'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-mdc-teal bg-teal-500/10 px-1.5 py-0.5 rounded">
                      {med.codigo}
                    </span>
                    <p className={`text-sm font-bold truncate ${theme.text}`}>{med.nombre}</p>
                    {(Boolean(med.esControlado) || Boolean((med as { controlado?: boolean }).controlado)) && (
                      <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 flex items-center gap-0.5">
                        <Shield className="w-2.5 h-2.5" /> Controlado
                      </span>
                    )}
                  </div>
                  <p className={`text-xs truncate ${theme.muted} mt-0.5`}>{med.presentacion}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-xs font-extrabold px-2.5 py-1 rounded-full border shadow-2xs ${stock.badge}`}>
                    {med.stock} {med.unidad ?? 'uds'}
                  </span>
                  <span className={`text-xs font-semibold px-2 py-1 rounded-lg border transition ${
                    active ? 'bg-mdc-teal text-slate-950 border-mdc-teal font-bold' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}>
                    {active ? 'Seleccionado' : '+ Dosificar'}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Panel de Dosificación y Confirmación */}
      {selected && (
        <div className={`p-4 rounded-xl border-2 border-mdc-teal/40 bg-teal-500/5 dark:bg-teal-500/10 space-y-3.5 animate-in fade-in zoom-in-98 duration-150`}>
          <div className="flex items-start justify-between gap-2 border-b border-teal-500/20 pb-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-mdc-teal bg-teal-500/20 px-2 py-0.5 rounded">
                  {selected.codigo}
                </span>
                <h4 className={`text-sm sm:text-base font-extrabold ${theme.text}`}>{selected.nombre}</h4>
              </div>
              <p className={`text-xs font-medium ${theme.muted} mt-0.5`}>{selected.presentacion}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              title="Cerrar selección"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Advertencia de existencias en tiempo real y sustitutos */}
          {selected.stock <= 0 ? (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 space-y-2">
              <div className="flex items-center gap-1.5 font-bold">
                <span className="text-base">⚠️</span>
                <span>Fármaco agotado en farmacia (Stock: 0).</span>
              </div>
              {substitutes.length > 0 ? (
                <div className="pt-1">
                  <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Sustitutos sugeridos disponibles en almacén:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {substitutes.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleSelectMed(sub)}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white dark:bg-slate-800 border border-teal-500 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition shadow-2xs flex items-center gap-1.5"
                      >
                        <span>{sub.nombre}</span>
                        <span className="text-[10px] px-1 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                          {sub.stock} disp.
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">No hay alternativas exactas registradas con stock en esta categoría.</p>
              )}
            </div>
          ) : selected.stock < 10 ? (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-1.5 font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Stock crítico en farmacia: Solo quedan {selected.stock} unidades.</span>
            </div>
          ) : (
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 font-semibold">
              <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Stock disponible en farmacia: {selected.stock} {selected.unidad ?? 'unidades'}.</span>
            </div>
          )}

          {/* Asistente Calculador Pediátrico por Peso */}
          {isPediatric && (
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-200 flex items-center gap-1">
                  <span>👶</span> Asistente de Dosis Pediátrica
                </span>
                <span className="text-[10px] font-bold text-blue-600 dark:text-blue-300">
                  {patient?.edad} años · {patient?.signosVitales?.peso ? `${patient.signosVitales.peso} kg` : 'Sin peso en signos'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Dosis (mg/kg/día)</label>
                  <input
                    type="number"
                    value={pedDoseMgKg}
                    onChange={(e) => setPedDoseMgKg(e.target.value)}
                    placeholder="Dosis mg/kg/día"
                    className="w-full text-xs p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Conc. (mg)</label>
                  <input
                    type="number"
                    value={pedConcentrationMg}
                    onChange={(e) => setPedConcentrationMg(e.target.value)}
                    placeholder="Miligramos"
                    className="w-full text-xs p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase">en (ml)</label>
                  <input
                    type="number"
                    value={pedConcentrationMl}
                    onChange={(e) => setPedConcentrationMl(e.target.value)}
                    placeholder="Mililitros"
                    className="w-full text-xs p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Frecuencia (horas)</label>
                  <select
                    value={pedFrequency}
                    onChange={(e) => setPedFrequency(e.target.value)}
                    className="w-full text-xs p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                  >
                    <option value="6">c/6h (4 tomas)</option>
                    <option value="8">c/8h (3 tomas)</option>
                    <option value="12">c/12h (2 tomas)</option>
                    <option value="24">c/24h (1 toma)</option>
                  </select>
                </div>
              </div>
              {(() => {
                const pesoNum = Number(patient?.signosVitales?.peso);
                const doseNum = Number(pedDoseMgKg);
                const concMg = Number(pedConcentrationMg);
                const concMl = Number(pedConcentrationMl);
                const freqNum = Number(pedFrequency);

                if (!pesoNum || isNaN(pesoNum) || !doseNum || !concMg || !concMl) {
                  return (
                    <p className="text-[10px] text-slate-500 italic">
                      Ingrese el peso del paciente y la dosis deseada en mg/kg/día para calcular los ml a administrar.
                    </p>
                  );
                }

                const tomasAlDia = 24 / freqNum;
                const totalMgDia = pesoNum * doseNum;
                const mgPorToma = totalMgDia / tomasAlDia;
                const mlPorToma = ((mgPorToma * concMl) / concMg).toFixed(1);

                return (
                  <div className="flex items-center justify-between pt-1 border-t border-blue-200 dark:border-blue-900/60">
                    <span className="text-xs font-bold text-blue-900 dark:text-blue-100">
                      Resultado: <span className="text-sm font-black text-blue-600 dark:text-teal-300">{mlPorToma} ml</span> vía oral cada {freqNum} horas
                    </span>
                    <button
                      type="button"
                      onClick={() => setPosology(`${mlPorToma} ml vía oral cada ${freqNum} horas por 5 días`)}
                      className="px-2 py-1 rounded-lg text-xs font-black bg-blue-600 hover:bg-blue-500 text-white shadow-xs transition"
                    >
                      Aplicar a receta
                    </button>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Posología */}
          <PosologyCombobox
            theme={theme}
            value={posology}
            onChange={setPosology}
            disabled={readOnly}
          />

          {/* Atajos de posología rápida para el medicamento seleccionado */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`text-[11px] font-bold ${theme.muted} flex items-center gap-1`}>
              <Sparkles className="w-3 h-3 text-mdc-teal" /> Opciones rápidas:
            </span>
            {[
              '1 tableta c/8h x 5 días',
              '1 tableta c/12h x 7 días',
              '1 ampolleta IV Dosis Única',
              '1 ampolleta IM Dosis Única',
              '1 tableta c/8h si dolor (SOS)',
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={readOnly}
                onClick={() => setPosology(preset)}
                className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-mdc-teal text-slate-700 dark:text-slate-200 transition"
              >
                {preset}
              </button>
            ))}
          </div>

          {/* Cantidad y Botón de Agregar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold ${theme.text}`}>Cantidad a despachar:</span>
              <div className="flex items-center border border-slate-300 dark:border-slate-600 rounded-lg overflow-hidden bg-white dark:bg-slate-800">
                <button
                  type="button"
                  disabled={readOnly || cantidad <= 1}
                  onClick={() => setCantidad((c) => Math.max(1, c - 1))}
                  className="px-2.5 py-1 text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30"
                >
                  -
                </button>
                <input
                  type="number"
                  min={1}
                  max={selected.stock}
                  value={cantidad}
                  disabled={readOnly}
                  onChange={(e) => setCantidad(Math.min(selected.stock, Math.max(1, parseInt(e.target.value, 10) || 1)))}
                  className={`w-14 text-center py-1 text-sm font-extrabold bg-transparent border-x border-slate-300 dark:border-slate-600 ${theme.text}`}
                />
                <button
                  type="button"
                  disabled={readOnly || cantidad >= selected.stock}
                  onClick={() => setCantidad((c) => Math.min(selected.stock, c + 1))}
                  className="px-2.5 py-1 text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30"
                >
                  +
                </button>
              </div>
              <span className={`text-[11px] ${theme.muted}`}>
                (Máx: {selected.stock})
              </span>
            </div>

            {!readOnly && (
              <button
                type="button"
                onClick={handleAdd}
                disabled={!posology.trim()}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold bg-gradient-to-r from-mdc-teal to-teal-400 hover:from-teal-400 hover:to-teal-300 text-slate-950 shadow-md transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-4 h-4" strokeWidth={2.5} />
                <span>Agregar a la Receta</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}