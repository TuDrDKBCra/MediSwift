import { useState, useEffect } from 'react';
import {
  Activity,
  Bed,
  Calculator,
  Zap,
  RefreshCw,
  X,
  Maximize,
  Minimize,
  Heart,
  FileText
} from '../../constants/icons';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSelectShortcut?: (templateId: string) => void;
}

export function ClinicalWidgetsPanel({ isOpen, onClose, onSelectShortcut }: Props) {
  const [activeTab, setActiveTab] = useState<'vitals' | 'census' | 'calc' | 'shortcuts' | 'sync'>('vitals');
  const [isExpanded, setIsExpanded] = useState(false);

  // Widget 1: PAM & Shock Calculator Live
  const [pas, setPas] = useState<number>(120);
  const [pad, setPad] = useState<number>(80);
  const [fc, setFc] = useState<number>(75);
  const [temp, setTemp] = useState<number>(36.5);
  const [spo2, setSpo2] = useState<number>(98);

  // Widget 2: Rapid Dosage / GFR (Cockcroft-Gault)
  const [calcType, setCalcType] = useState<'gfr' | 'drip' | 'bmi'>('bmi');
  const [weightKg, setWeightKg] = useState<number>(70);
  const [heightCm, setHeightCm] = useState<number>(170);
  const [ageYrs, setAgeYrs] = useState<number>(45);
  const [creatinineMg, setCreatinineMg] = useState<number>(0.9);
  const [isFemale, setIsFemale] = useState<boolean>(false);
  const [dripVolumeMl, setDripVolumeMl] = useState<number>(1000);
  const [dripHours, setDripHours] = useState<number>(8);

  // Widget 3: Live Beds censo
  const [bedCensus, setBedCensus] = useState({
    total: 24,
    occupied: 18,
    available: 6,
    urgencias: 8,
    quirofano: 2,
    hospitalizacion: 14
  });

  // Widget 4: PWA / Sync state
  const [syncStatus, setSyncStatus] = useState<'online' | 'offline'>('online');
  const [lastSyncTime, setLastSyncTime] = useState<string>(new Date().toLocaleTimeString());

  useEffect(() => {
    const handleOnline = () => setSyncStatus('online');
    const handleOffline = () => setSyncStatus('offline');
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOpen) return null;

  // Calculados
  const pam = Math.round(pad + (pas - pad) / 3);
  const shockIndex = pas > 0 ? (fc / pas).toFixed(2) : '0.00';
  const shockWarning = parseFloat(shockIndex) > 0.9;

  const bmi = heightCm > 0 ? (weightKg / Math.pow(heightCm / 100, 2)).toFixed(1) : '0';
  const gfrCockcroft = creatinineMg > 0
    ? (((140 - ageYrs) * weightKg) / (72 * creatinineMg) * (isFemale ? 0.85 : 1.0)).toFixed(1)
    : '0';
  const dripGttMin = dripHours > 0 ? Math.round((dripVolumeMl * 20) / (dripHours * 60)) : 0;
  const dripMlHr = dripHours > 0 ? Math.round(dripVolumeMl / dripHours) : 0;

  return (
    <div
      className={`fixed z-50 transition-all duration-300 shadow-2xl flex flex-col bg-slate-900 border border-slate-700 text-slate-100 rounded-t-2xl md:rounded-2xl ${
        isExpanded
          ? 'inset-2 md:inset-6'
          : 'inset-x-0 bottom-0 max-h-[85vh] md:inset-auto md:right-4 md:bottom-16 md:w-[480px] md:h-[620px]'
      }`}
      style={{
        paddingBottom: 'env(safe-area-inset-bottom, 0px)'
      }}
      role="region"
      aria-label="Panel de Widgets Clínicos"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-950/80 rounded-t-2xl">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-cyan-500/20 text-cyan-400 rounded-lg">
            <Activity className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-tight text-white flex items-center gap-2">
              MediSwift Widgets
              <span className="text-[10px] bg-cyan-900/60 text-cyan-300 font-semibold px-2 py-0.5 rounded-full border border-cyan-700/50">
                Clínico & Móvil
              </span>
            </h2>
            <p className="text-[11px] text-slate-400">Herramientas dinámicas y telemetría rápida</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition min-w-[36px] min-h-[36px] flex items-center justify-center"
            title={isExpanded ? 'Contraer' : 'Expandir'}
          >
            {isExpanded ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-red-400 rounded-lg hover:bg-slate-800 transition min-w-[36px] min-h-[36px] flex items-center justify-center"
            title="Cerrar widgets"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Tabs bar */}
      <div className="flex items-center gap-1 px-3 py-2 border-b border-slate-800 bg-slate-900/60 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab('vitals')}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition min-h-[38px] ${
            activeTab === 'vitals'
              ? 'bg-cyan-500 text-slate-950 shadow'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Heart className="w-3.5 h-3.5" />
          Telemetría & PAM
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('census')}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition min-h-[38px] ${
            activeTab === 'census'
              ? 'bg-cyan-500 text-slate-950 shadow'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Bed className="w-3.5 h-3.5" />
          Censo Camas
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('calc')}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition min-h-[38px] ${
            activeTab === 'calc'
              ? 'bg-cyan-500 text-slate-950 shadow'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Calculator className="w-3.5 h-3.5" />
          Calculadoras
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('shortcuts')}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition min-h-[38px] ${
            activeTab === 'shortcuts'
              ? 'bg-cyan-500 text-slate-950 shadow'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          Atajos 1-Clic
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('sync')}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition min-h-[38px] ${
            activeTab === 'sync'
              ? 'bg-cyan-500 text-slate-950 shadow'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Sync & Red
        </button>
      </div>

      {/* Widget Content Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* TAB 1: TELEMETRIA & PAM / SHOCK */}
        {activeTab === 'vitals' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700/60">
                <span className="text-[11px] font-medium text-slate-400 block">Presión Arterial Media (PAM)</span>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-3xl font-extrabold text-cyan-400">{pam}</span>
                  <span className="text-xs text-slate-400">mmHg</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  {pam >= 65 && pam <= 100 ? '✅ Perfusión óptima (≥65)' : '⚠️ Perfusión limítrofe'}
                </p>
              </div>

              <div className={`p-3 rounded-xl border ${shockWarning ? 'bg-red-950/40 border-red-500/60 text-red-200' : 'bg-slate-800/80 border-slate-700/60'}`}>
                <span className="text-[11px] font-medium text-slate-400 block">Índice de Choque (FC/PAS)</span>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className={`text-3xl font-extrabold ${shockWarning ? 'text-red-400' : 'text-emerald-400'}`}>
                    {shockIndex}
                  </span>
                </div>
                <p className="text-[10px] mt-1">
                  {shockWarning ? '🚨 Alto riesgo hipoperfusión (>0.9)' : '✅ Normal (0.5 - 0.7)'}
                </p>
              </div>
            </div>

            {/* Inputs de signos */}
            <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800 space-y-3">
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Ajuste de Signos Vitales</h3>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] font-medium text-slate-400">PAS (Sistólica)</label>
                  <input
                    type="number"
                    value={pas}
                    onChange={(e) => setPas(Number(e.target.value))}
                    className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-medium text-slate-400">PAD (Diastólica)</label>
                  <input
                    type="number"
                    value={pad}
                    onChange={(e) => setPad(Number(e.target.value))}
                    className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-medium text-slate-400">FC (lpm)</label>
                  <input
                    type="number"
                    value={fc}
                    onChange={(e) => setFc(Number(e.target.value))}
                    className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="text-[10px] font-medium text-slate-400">Temperatura (°C)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={temp}
                    onChange={(e) => setTemp(Number(e.target.value))}
                    className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-medium text-slate-400">SpO2 (%)</label>
                  <input
                    type="number"
                    value={spo2}
                    onChange={(e) => setSpo2(Number(e.target.value))}
                    className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CENSO DE CAMAS */}
        {activeTab === 'census' && (
          <div className="space-y-4">
            <div className="p-4 bg-gradient-to-br from-slate-800 to-slate-900 rounded-xl border border-slate-700">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-400 font-medium">Ocupación General</span>
                  <div className="text-2xl font-bold text-white mt-0.5">
                    {Math.round((bedCensus.occupied / bedCensus.total) * 100)}%
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs text-emerald-400 font-medium">{bedCensus.available} Disponibles</span>
                  <p className="text-[11px] text-slate-400">{bedCensus.occupied} de {bedCensus.total} Camas</p>
                </div>
              </div>

              <div className="w-full bg-slate-700 h-2.5 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-cyan-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${(bedCensus.occupied / bedCensus.total) * 100}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="p-3 bg-slate-800/60 rounded-xl border border-slate-700/50 text-center">
                <span className="text-[10px] text-slate-400 font-medium">Urgencias</span>
                <p className="text-lg font-bold text-amber-400 mt-0.5">{bedCensus.urgencias} camas</p>
              </div>
              <div className="p-3 bg-slate-800/60 rounded-xl border border-slate-700/50 text-center">
                <span className="text-[10px] text-slate-400 font-medium">Hospitalización</span>
                <p className="text-lg font-bold text-cyan-400 mt-0.5">{bedCensus.hospitalizacion} camas</p>
              </div>
              <div className="p-3 bg-slate-800/60 rounded-xl border border-slate-700/50 text-center">
                <span className="text-[10px] text-slate-400 font-medium">Quirófano</span>
                <p className="text-lg font-bold text-purple-400 mt-0.5">{bedCensus.quirofano} salas</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setBedCensus((prev) => ({
                  ...prev,
                  occupied: Math.min(prev.total, prev.occupied + 1),
                  available: Math.max(0, prev.available - 1)
                }));
              }}
              className="w-full py-2.5 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-xl text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 transition"
            >
              <Bed className="w-4 h-4 text-cyan-400" />
              Simular Ingreso / Asignar Cama
            </button>
          </div>
        )}

        {/* TAB 3: CALCULADORAS CLINICAS */}
        {activeTab === 'calc' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => setCalcType('bmi')}
                className={`py-1.5 text-xs font-semibold rounded-lg transition ${
                  calcType === 'bmi' ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400'
                }`}
              >
                IMC / Peso
              </button>
              <button
                type="button"
                onClick={() => setCalcType('gfr')}
                className={`py-1.5 text-xs font-semibold rounded-lg transition ${
                  calcType === 'gfr' ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400'
                }`}
              >
                Dep. Renal
              </button>
              <button
                type="button"
                onClick={() => setCalcType('drip')}
                className={`py-1.5 text-xs font-semibold rounded-lg transition ${
                  calcType === 'drip' ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400'
                }`}
              >
                Goteo IV
              </button>
            </div>

            {calcType === 'bmi' && (
              <div className="p-3.5 bg-slate-800/80 rounded-xl border border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">Índice de Masa Corporal</span>
                  <span className="text-2xl font-black text-cyan-400">{bmi} <span className="text-xs font-normal text-slate-400">kg/m²</span></span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-400">Peso (kg)</label>
                    <input
                      type="number"
                      value={weightKg}
                      onChange={(e) => setWeightKg(Number(e.target.value))}
                      className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">Talla (cm)</label>
                    <input
                      type="number"
                      value={heightCm}
                      onChange={(e) => setHeightCm(Number(e.target.value))}
                      className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {calcType === 'gfr' && (
              <div className="p-3.5 bg-slate-800/80 rounded-xl border border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">Cockcroft-Gault (ClCr)</span>
                  <span className="text-2xl font-black text-emerald-400">{gfrCockcroft} <span className="text-xs font-normal text-slate-400">ml/min</span></span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-400">Edad</label>
                    <input
                      type="number"
                      value={ageYrs}
                      onChange={(e) => setAgeYrs(Number(e.target.value))}
                      className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">Creatinina (mg/dL)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={creatinineMg}
                      onChange={(e) => setCreatinineMg(Number(e.target.value))}
                      className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div className="flex flex-col justify-end">
                    <button
                      type="button"
                      onClick={() => setIsFemale(!isFemale)}
                      className={`w-full py-1.5 text-[11px] font-semibold rounded-lg border transition ${
                        isFemale ? 'bg-pink-900/60 border-pink-600 text-pink-200' : 'bg-blue-900/60 border-blue-600 text-blue-200'
                      }`}
                    >
                      {isFemale ? 'Mujer' : 'Hombre'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {calcType === 'drip' && (
              <div className="p-3.5 bg-slate-800/80 rounded-xl border border-slate-700 space-y-3">
                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="p-2 bg-slate-900 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400">Velocidad</span>
                    <p className="text-xl font-bold text-cyan-400">{dripMlHr} <span className="text-xs font-normal text-slate-400">ml/h</span></p>
                  </div>
                  <div className="p-2 bg-slate-900 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400">Normogotero</span>
                    <p className="text-xl font-bold text-emerald-400">{dripGttMin} <span className="text-xs font-normal text-slate-400">gotas/min</span></p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-400">Volumen Total (ml)</label>
                    <input
                      type="number"
                      value={dripVolumeMl}
                      onChange={(e) => setDripVolumeMl(Number(e.target.value))}
                      className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">Tiempo (Horas)</label>
                    <input
                      type="number"
                      value={dripHours}
                      onChange={(e) => setDripHours(Number(e.target.value))}
                      className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: ATAJOS 1-CLIC DE FORMATOS */}
        {activeTab === 'shortcuts' && (
          <div className="space-y-2">
            <p className="text-xs text-slate-400 mb-2">Abre instantáneamente cualquier formato clínico unificado:</p>
            {[
              { id: 'nota_ingreso', title: 'Nota de Urgencias / Admisión', tag: 'Oficial' },
              { id: 'nota_evolucion', title: 'Nota de Evolución Médica', tag: 'Diario' },
              { id: 'nota_receta', title: 'Receta Médica Rápida', tag: 'Farmacia' },
              { id: 'sol_lab', title: 'Solicitud de Laboratorio', tag: 'Clínico' },
              { id: 'sol_consentimiento', title: 'Consentimiento Informado', tag: 'Legal' },
              { id: 'sol_interconsulta', title: 'Interconsulta Médica', tag: 'Especialista' }
            ].map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                onClick={() => {
                  onSelectShortcut?.(fmt.id);
                  onClose();
                }}
                className="w-full flex items-center justify-between p-2.5 bg-slate-800 hover:bg-slate-700/80 border border-slate-700 rounded-xl text-left transition group min-h-[44px]"
              >
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
                  <span className="text-xs font-semibold text-slate-200">{fmt.title}</span>
                </div>
                <span className="text-[10px] bg-slate-900 text-slate-400 px-2 py-0.5 rounded border border-slate-700">
                  {fmt.tag}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* TAB 5: SYNC & RED */}
        {activeTab === 'sync' && (
          <div className="space-y-3">
            <div className="p-3.5 bg-slate-800/80 rounded-xl border border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">Estado de Conectividad</span>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                  syncStatus === 'online' ? 'bg-emerald-950 text-emerald-400 border border-emerald-700' : 'bg-red-950 text-red-400 border border-red-700'
                }`}>
                  <span className={`w-2 h-2 rounded-full ${syncStatus === 'online' ? 'bg-emerald-400 animate-ping' : 'bg-red-400'}`} />
                  {syncStatus === 'online' ? 'En línea (PWA)' : 'Modo Fuera de Línea'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Sincronización en tiempo real activa mediante <code className="text-cyan-400">BroadcastChannel</code> y almacenamiento local unificado.
              </p>
            </div>

            <div className="p-3.5 bg-slate-800/80 rounded-xl border border-slate-700 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Última sincronización</span>
                <span className="text-slate-200 font-mono">{lastSyncTime}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLastSyncTime(new Date().toLocaleTimeString());
                  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
                    const bc = new BroadcastChannel('ache_mediswift_sync_channel');
                    bc.postMessage({ type: 'MANUAL_SYNC', timestamp: Date.now() });
                    bc.close();
                  }
                }}
                className="w-full py-2 bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 transition mt-2 min-h-[40px]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Forzar Sincronización Inmediata
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Footer info */}
      <div className="px-4 py-2 bg-slate-950/90 border-t border-slate-800 text-[10px] text-slate-500 flex items-center justify-between rounded-b-2xl">
        <span>MediSwift Clinical Suite</span>
        <span className="text-cyan-500">AcheSwift Native Sync v2.0</span>
      </div>
    </div>
  );
}
