import { useState } from 'react';
import type { Patient, Theme } from '../../types';
import { MedicalCalculators } from '../../utils/medicalCalculators';
import { Calculator, X, Copy, Check, Stethoscope } from '../../constants/icons';
import { displayFolio } from '../../utils/patientFolio';

interface Props {
  patient: Patient;
  theme: Theme;
  onClose: () => void;
  onInsertIntoNote?: (text: string) => void;
}

type CalculatorTab = 'ckd' | 'water' | 'surface' | 'alvarado' | 'curb65';

function parsePositiveNum(raw: unknown): number {
  if (typeof raw === 'number' && !Number.isNaN(raw) && raw > 0) return raw;
  if (typeof raw === 'string') {
    const m = raw.replace(',', '.').match(/(\d+(?:\.\d+)?)/);
    if (m) {
      const n = parseFloat(m[1]);
      if (!Number.isNaN(n) && n > 0) return n;
    }
  }
  return 0;
}

export function ClinicalCalculatorsModal({ patient, theme, onClose, onInsertIntoNote }: Props) {
  const [activeCalc, setActiveCalc] = useState<CalculatorTab>('ckd');
  const [copied, setCopied] = useState(false);

  const acheData = (patient.acheSwift?.data || {}) as Record<string, unknown>;
  const soma = patient.historiaClinicaNom004?.somatometria || {};
  const sv = (patient.signosVitales || {}) as Record<string, unknown>;

  const initialAge = parsePositiveNum(patient.edad ?? acheData.edad);
  const rawSex = String(patient.sexo || acheData.genero || '').trim().toUpperCase();
  const initialSex: 'M' | 'F' = rawSex === 'F' || rawSex.startsWith('FEM') ? 'F' : 'M';
  const initialPeso = parsePositiveNum(soma.peso ?? acheData.peso ?? sv.peso);
  const rawTalla = parsePositiveNum(soma.talla ?? acheData.talla ?? sv.talla);
  const initialTalla = rawTalla > 0 && rawTalla < 3 ? Math.round(rawTalla * 100) : rawTalla;

  // CKD
  const [creatinina, setCreatinina] = useState<number>(1.0);
  const [edad, setEdad] = useState<number>(initialAge);
  const [sexo, setSexo] = useState<'M' | 'F'>(initialSex);
  const [peso, setPeso] = useState<number>(initialPeso);
  const [talla, setTalla] = useState<number>(initialTalla);

  // Agua Libre
  const [sodio, setSodio] = useState<number>(140);

  // Alvarado (inicia en 0 sin criterios pre-marcados)
  const [alvParams, setAlvParams] = useState({
    migracionDolor: false,
    anorexia: false,
    nauseasVomito: false,
    dolorFosailiaca: false,
    reboteBlumberg: false,
    fiebre: false,
    leucocitosis: false,
    desviacionIzquierda: false,
  });

  // CURB-65 (inicia en 0 salvo edad real >= 65)
  const [curbParams, setCurbParams] = useState({
    confusion: false,
    ureaElevada: false,
    frecuenciaRespiratoriaAlta: false,
    presionBaja: false,
    edadMayor65: initialAge >= 65,
  });

  // Resultados
  const ckdRes = MedicalCalculators.ckdEpi({ creatinina, edad, sexo });
  const cockcroftRes = MedicalCalculators.cockcroftGault({ creatinina, edad, peso, sexo });
  const waterRes = MedicalCalculators.freeWaterDeficit({ sodioActual: sodio, peso, sexo });
  const bsaRes = MedicalCalculators.bodySurface({ peso, talla });
  const alvRes = MedicalCalculators.alvarado(alvParams);
  const curbRes = MedicalCalculators.curb65(curbParams);

  const handleCopyOrInsert = () => {
    let report = '';
    if (activeCalc === 'ckd') {
      report = MedicalCalculators.formatReportForNote('Tasa de Filtración Glomerular', [
        { label: 'Creatinina sérica', value: `${creatinina} mg/dL` },
        { label: 'TFG (CKD-EPI 2021)', value: `${ckdRes.tfg} mL/min/1.73m² (${ckdRes.categoria})` },
        { label: 'Aclaramiento Creatinina (Cockcroft-Gault)', value: `${cockcroftRes} mL/min` },
        { label: 'Interpretación', value: ckdRes.descripcion },
      ]);
    } else if (activeCalc === 'water') {
      report = MedicalCalculators.formatReportForNote('Déficit de Agua Libre en Hipernatremia', [
        { label: 'Sodio actual', value: `${sodio} mEq/L` },
        { label: 'Agua Corporal Total estimada', value: `${waterRes.act} L` },
        { label: 'Déficit de Agua Libre', value: `${waterRes.deficitLitros} Litros` },
        { label: 'Recomendación', value: 'Reponer en 48-72h evitando descenso >10-12 mEq/L/día.' },
      ]);
    } else if (activeCalc === 'surface') {
      report = MedicalCalculators.formatReportForNote('Superficie Corporal y Antropometría', [
        { label: 'Peso / Talla', value: `${peso} kg / ${talla} cm` },
        { label: 'Fórmula de Mosteller', value: `${bsaRes.mosteller} m²` },
        { label: 'Fórmula de DuBois', value: `${bsaRes.dubois} m²` },
      ]);
    } else if (activeCalc === 'alvarado') {
      report = MedicalCalculators.formatReportForNote('Score de Alvarado (Apendicitis Aguda)', [
        { label: 'Puntaje Total', value: `${alvRes.score}/10 puntos` },
        { label: 'Estrato de Riesgo', value: alvRes.riesgo },
        { label: 'Conducta sugerida', value: alvRes.recomendacion },
      ]);
    } else if (activeCalc === 'curb65') {
      report = MedicalCalculators.formatReportForNote('Score CURB-65 (Neumonía Adquirida en Comunidad)', [
        { label: 'Puntaje Total', value: `${curbRes.score}/5 puntos` },
        { label: 'Estratificación', value: curbRes.estrato },
        { label: 'Mortalidad estimada', value: curbRes.mortalidad },
        { label: 'Manejo recomendado', value: curbRes.manejo },
      ]);
    }

    if (onInsertIntoNote) {
      onInsertIntoNote(report);
      onClose();
    } else {
      navigator.clipboard.writeText(report);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden ${theme.panel} flex flex-col max-h-[90vh]`}>
        {/* Header */}
        <div className="p-4 sm:p-5 border-b flex items-center justify-between gap-3 bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-500/20 text-teal-300 border border-teal-500/40">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Calculadoras Clínicas de Urgencias</h3>
              <p className="text-xs text-slate-300">Paciente: {patient.nombre} (Folio: {displayFolio(patient)})</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b overflow-x-auto bg-slate-100 dark:bg-slate-800/80 p-1.5 gap-1">
          {[
            { id: 'ckd', label: 'TFG / Renal' },
            { id: 'water', label: 'Déficit Agua' },
            { id: 'surface', label: 'Superficie Corp.' },
            { id: 'alvarado', label: 'Score Alvarado' },
            { id: 'curb65', label: 'CURB-65' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveCalc(t.id as CalculatorTab)}
              className={`px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                activeCalc === t.id ? 'bg-mdc-blue text-white shadow' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {activeCalc === 'ckd' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase block mb-1">Creatinina (mg/dL)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={creatinina}
                    onChange={(e) => setCreatinina(parseFloat(e.target.value) || 0)}
                    className={`w-full px-3 py-2 border rounded-lg text-sm font-bold ${theme.input}`}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase block mb-1">Edad (años)</label>
                  <input
                    type="number"
                    value={edad}
                    onChange={(e) => setEdad(parseInt(e.target.value, 10) || 0)}
                    className={`w-full px-3 py-2 border rounded-lg text-sm font-bold ${theme.input}`}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase block mb-1">Sexo</label>
                  <select
                    value={sexo}
                    onChange={(e) => setSexo(e.target.value as 'M' | 'F')}
                    className={`w-full px-3 py-2 border rounded-lg text-sm font-bold ${theme.input}`}
                  >
                    <option value="M">Masculino</option>
                    <option value="F">Femenino</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase block mb-1">Peso (kg)</label>
                  <input
                    type="number"
                    value={peso}
                    onChange={(e) => setPeso(parseFloat(e.target.value) || 0)}
                    className={`w-full px-3 py-2 border rounded-lg text-sm font-bold ${theme.input}`}
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-teal-800 dark:text-teal-300">TFG estimada (CKD-EPI 2021)</span>
                  <span className="text-2xl font-black text-teal-600 dark:text-teal-400">{ckdRes.tfg} <span className="text-xs font-normal">mL/min/1.73m²</span></span>
                </div>
                <p className="text-xs font-bold text-teal-900 dark:text-teal-200">{ckdRes.categoria}</p>
                <p className="text-xs text-teal-700 dark:text-teal-400">{ckdRes.descripcion}</p>
                <div className="pt-2 border-t border-teal-200 dark:border-teal-800/60 flex justify-between text-xs">
                  <span>Cockcroft-Gault: <strong>{cockcroftRes} mL/min</strong></span>
                </div>
              </div>
            </div>
          )}

          {activeCalc === 'water' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase block mb-1">Sodio Actual (mEq/L)</label>
                  <input
                    type="number"
                    value={sodio}
                    onChange={(e) => setSodio(parseFloat(e.target.value) || 0)}
                    className={`w-full px-3 py-2 border rounded-lg text-sm font-bold ${theme.input}`}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase block mb-1">Peso (kg)</label>
                  <input
                    type="number"
                    value={peso}
                    onChange={(e) => setPeso(parseFloat(e.target.value) || 0)}
                    className={`w-full px-3 py-2 border rounded-lg text-sm font-bold ${theme.input}`}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase block mb-1">Sexo</label>
                  <select
                    value={sexo}
                    onChange={(e) => setSexo(e.target.value as 'M' | 'F')}
                    className={`w-full px-3 py-2 border rounded-lg text-sm font-bold ${theme.input}`}
                  >
                    <option value="M">Masculino</option>
                    <option value="F">Femenino</option>
                  </select>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-blue-800 dark:text-blue-300">Déficit de Agua Libre</span>
                  <span className="text-2xl font-black text-blue-600 dark:text-blue-400">{waterRes.deficitLitros} <span className="text-xs font-normal">Litros</span></span>
                </div>
                <p className="text-xs text-blue-700 dark:text-blue-300">Agua Corporal Total: {waterRes.act} L (Meta Na: 140 mEq/L)</p>
              </div>
            </div>
          )}

          {activeCalc === 'surface' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase block mb-1">Peso (kg)</label>
                  <input
                    type="number"
                    value={peso}
                    onChange={(e) => setPeso(parseFloat(e.target.value) || 0)}
                    className={`w-full px-3 py-2 border rounded-lg text-sm font-bold ${theme.input}`}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase block mb-1">Talla (cm)</label>
                  <input
                    type="number"
                    value={talla}
                    onChange={(e) => setTalla(parseFloat(e.target.value) || 0)}
                    className={`w-full px-3 py-2 border rounded-lg text-sm font-bold ${theme.input}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-center">
                  <span className="text-xs font-bold uppercase text-purple-700 dark:text-purple-300 block">Mosteller</span>
                  <span className="text-2xl font-black text-purple-600 dark:text-purple-400">{bsaRes.mosteller} m²</span>
                </div>
                <div className="p-4 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-center">
                  <span className="text-xs font-bold uppercase text-purple-700 dark:text-purple-300 block">DuBois</span>
                  <span className="text-2xl font-black text-purple-600 dark:text-purple-400">{bsaRes.dubois} m²</span>
                </div>
              </div>
            </div>
          )}

          {activeCalc === 'alvarado' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {[
                  { key: 'migracionDolor', label: 'Migración del dolor a FID (1 pt)' },
                  { key: 'anorexia', label: 'Anorexia o acetonuria (1 pt)' },
                  { key: 'nauseasVomito', label: 'Náuseas o vómitos (1 pt)' },
                  { key: 'dolorFosailiaca', label: 'Dolor en fosa ilíaca derecha (2 pts)' },
                  { key: 'reboteBlumberg', label: 'Rebote positivo / Blumberg (1 pt)' },
                  { key: 'fiebre', label: 'Fiebre > 37.3 °C (1 pt)' },
                  { key: 'leucocitosis', label: 'Leucocitosis > 10,000 /mm³ (2 pts)' },
                  { key: 'desviacionIzquierda', label: 'Desviación a la izquierda >75% (1 pt)' },
                ].map((item) => (
                  <label key={item.key} className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                    <input
                      type="checkbox"
                      checked={alvParams[item.key as keyof typeof alvParams]}
                      onChange={(e) => setAlvParams({ ...alvParams, [item.key]: e.target.checked })}
                      className="rounded text-mdc-blue w-4 h-4"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-amber-800 dark:text-amber-300">Score Alvarado</span>
                  <span className="text-2xl font-black text-amber-600 dark:text-amber-400">{alvRes.score} / 10 pts</span>
                </div>
                <p className="text-xs font-bold text-amber-900 dark:text-amber-200">{alvRes.riesgo}</p>
                <p className="text-xs text-amber-700 dark:text-amber-400">{alvRes.recomendacion}</p>
              </div>
            </div>
          )}

          {activeCalc === 'curb65' && (
            <div className="space-y-3">
              <div className="space-y-2 text-xs">
                {[
                  { key: 'confusion', label: 'C: Confusión o desorientación' },
                  { key: 'ureaElevada', label: 'U: Urea > 40 mg/dL o BUN > 19 mg/dL' },
                  { key: 'frecuenciaRespiratoriaAlta', label: 'R: Frecuencia Respiratoria >= 30 rpm' },
                  { key: 'presionBaja', label: 'B: Presión arterial PAS < 90 o PAD <= 60 mmHg' },
                  { key: 'edadMayor65', label: '65: Edad >= 65 años' },
                ].map((item) => (
                  <label key={item.key} className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                    <input
                      type="checkbox"
                      checked={curbParams[item.key as keyof typeof curbParams]}
                      onChange={(e) => setCurbParams({ ...curbParams, [item.key]: e.target.checked })}
                      className="rounded text-mdc-blue w-4 h-4"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-red-800 dark:text-red-300">Score CURB-65</span>
                  <span className="text-2xl font-black text-red-600 dark:text-red-400">{curbRes.score} / 5 pts</span>
                </div>
                <p className="text-xs font-bold text-red-900 dark:text-red-200">{curbRes.estrato} (Mortalidad: {curbRes.mortalidad})</p>
                <p className="text-xs text-red-700 dark:text-red-400">{curbRes.manejo}</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/60">
          <button type="button" onClick={onClose} className="his-btn-secondary text-xs px-4 py-2">
            Cerrar
          </button>
          <button
            type="button"
            onClick={handleCopyOrInsert}
            className="px-4 py-2 rounded-xl bg-mdc-blue hover:bg-mdc-blue-dark text-white font-bold text-xs shadow transition flex items-center gap-1.5"
          >
            {onInsertIntoNote ? <Stethoscope className="w-4 h-4" /> : copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{onInsertIntoNote ? 'Insertar en Nota Médica' : copied ? 'Copiado al portapapeles' : 'Copiar cálculo'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
