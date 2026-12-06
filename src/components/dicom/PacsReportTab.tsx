import {
  BookOpen,
  Columns,
  Check,
  Copy,
  ExternalLink,
  Key,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react';

export interface PacsAtlasInfo {
  key: string;
  title: string;
  license: string;
  author: string;
  imgUrl: string;
  sourcePage: string;
  criteria: string[];
  pubmed: string;
  radiopaedia: string;
}

interface PacsReportTabProps {
  selectedPattern: string;
  currentAtlas: PacsAtlasInfo;
  patternOptions: { key: string; title: string }[];
  onSelectPattern: (key: string) => void;
  onOpenDualInVisor: () => void;
  apiKey: string;
  onChangeApiKey: (val: string) => void;
  aiError: string | null;
  isAnalyzingAi: boolean;
  onAnalyzeWithGemini: () => void;
  obsA: string;
  obsB: string;
  obsC: string;
  obsD: string;
  obsE: string;
  conclusion: string;
  onChangeObsA: (val: string) => void;
  onChangeObsB: (val: string) => void;
  onChangeObsC: (val: string) => void;
  onChangeObsD: (val: string) => void;
  onChangeObsE: (val: string) => void;
  onChangeConclusion: (val: string) => void;
  onClearReport: () => void;
  isCopied: boolean;
  onCopyReport: () => void;
  canTransfer: boolean;
  onTransferReport: () => void;
}

const FOCUS_BTN =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-50 disabled:cursor-not-allowed';

/** Pestaña de Reporte Sistemático ABCDE, Atlas de Referencia y Cotejo Gemini Vision. */
export function PacsReportTab({
  selectedPattern,
  currentAtlas,
  patternOptions,
  onSelectPattern,
  onOpenDualInVisor,
  apiKey,
  onChangeApiKey,
  aiError,
  isAnalyzingAi,
  onAnalyzeWithGemini,
  obsA,
  obsB,
  obsC,
  obsD,
  obsE,
  conclusion,
  onChangeObsA,
  onChangeObsB,
  onChangeObsC,
  onChangeObsD,
  onChangeObsE,
  onChangeConclusion,
  onClearReport,
  isCopied,
  onCopyReport,
  canTransfer,
  onTransferReport,
}: PacsReportTabProps) {
  const abcdeFields: {
    letter: string;
    label: string;
    value: string;
    onChange: (v: string) => void;
    placeholder: string;
  }[] = [
    {
      letter: 'A',
      label: 'Vía aérea, tráquea y mediastino',
      value: obsA,
      onChange: onChangeObsA,
      placeholder: 'Tráquea central, carina, botón aórtico y mediastino...',
    },
    {
      letter: 'B',
      label: 'Pulmones y pleura',
      value: obsB,
      onChange: onChangeObsB,
      placeholder: 'Parénquima pulmonar, trama vascular y senos costofrénicos...',
    },
    {
      letter: 'C',
      label: 'Silueta cardíaca e ICT',
      value: obsC,
      onChange: onChangeObsC,
      placeholder: 'Contorno cardiopericárdico, ICT y grandes vasos...',
    },
    {
      letter: 'D',
      label: 'Marco óseo y partes blandas',
      value: obsD,
      onChange: onChangeObsD,
      placeholder: 'Arcos costales, clavículas, columna dorsal y partes blandas...',
    },
    {
      letter: 'E',
      label: 'Dispositivos y otros hallazgos',
      value: obsE,
      onChange: onChangeObsE,
      placeholder: 'Sondas, catéteres, tubos o artefactos técnicos...',
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-[#090D16] p-4 sm:p-6">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Columna Izquierda: Atlas de Referencia y Gemini Vision */}
        <div className="lg:col-span-5 space-y-4">
          {/* 1. Atlas de Referencia Abierto */}
          <section className="rounded-2xl bg-[#111827] border border-white/10 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">
                1. Atlas de Referencia Abierto
              </h2>
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                {currentAtlas.license}
              </span>
            </div>

            <div>
              <label
                htmlFor="pacs-atlas-pattern"
                className="block text-xs font-medium text-slate-400 mb-1"
              >
                Patrón radiológico de cotejo
              </label>
              <select
                id="pacs-atlas-pattern"
                value={selectedPattern}
                onChange={(e) => onSelectPattern(e.target.value)}
                className={`w-full min-h-[44px] bg-[#090D16] border border-white/15 text-slate-100 rounded-xl px-3 py-2 text-sm font-medium ${FOCUS_BTN}`}
              >
                {patternOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-xl bg-black border border-white/10 overflow-hidden flex items-center justify-center max-h-48">
              <img
                src={currentAtlas.imgUrl}
                alt={currentAtlas.title}
                className="max-h-48 w-auto object-contain"
              />
            </div>

            <ul className="list-disc pl-4 space-y-1.5 text-sm text-slate-300">
              {currentAtlas.criteria.map((c, idx) => (
                <li key={idx}>{c}</li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onOpenDualInVisor}
                className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/35 text-xs font-medium transition cursor-pointer ${FOCUS_BTN}`}
              >
                <Columns className="w-3.5 h-3.5 shrink-0" />
                <span>Comparar lado a lado en Visor</span>
              </button>

              <a
                href={currentAtlas.pubmed}
                target="_blank"
                rel="noreferrer"
                className={`inline-flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 text-xs font-medium transition ${FOCUS_BTN}`}
              >
                <BookOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>PubMed</span>
              </a>

              <a
                href={currentAtlas.radiopaedia}
                target="_blank"
                rel="noreferrer"
                className={`inline-flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 text-xs font-medium transition ${FOCUS_BTN}`}
              >
                <ExternalLink className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>Radiopaedia</span>
              </a>
            </div>
          </section>

          {/* 2. Asistente IA Gemini Vision */}
          <section className="rounded-2xl bg-[#111827] border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                <span>2. Cotejo con Gemini Vision</span>
              </h2>
              <span className="text-xs text-slate-400">gemini-2.5-flash</span>
            </div>

            <div className="flex items-center gap-2 bg-[#090D16] px-3 py-1.5 rounded-xl border border-white/15 min-h-[44px]">
              <Key className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="password"
                aria-label="Clave API de Gemini"
                value={apiKey}
                onChange={(e) => onChangeApiKey(e.target.value)}
                placeholder="Clave API de Gemini (opcional)"
                className="w-full bg-transparent border-none text-slate-100 text-sm outline-none placeholder:text-slate-500 font-mono"
              />
            </div>

            {aiError && (
              <div
                role="alert"
                className="text-xs text-rose-200 bg-rose-950/60 px-3 py-2 rounded-xl border border-rose-500/40"
              >
                {aiError}
              </div>
            )}

            <button
              type="button"
              onClick={onAnalyzeWithGemini}
              disabled={isAnalyzingAi}
              className={`w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer ${FOCUS_BTN}`}
            >
              {isAnalyzingAi ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>Cotejando placas con IA...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Cotejar con Placa de Referencia</span>
                </>
              )}
            </button>
          </section>
        </div>

        {/* Columna Derecha: Reporte Sistemático ABCDE */}
        <section className="lg:col-span-7 rounded-2xl bg-[#111827] border border-white/10 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div>
              <h2 className="text-base font-semibold text-white">
                3. Reporte Sistemático ABCDE
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Estructura los hallazgos para copiar al portapapeles o transferir a la interpretación oficial.
              </p>
            </div>

            <button
              type="button"
              onClick={onClearReport}
              className={`px-3 py-2 min-h-[40px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-300 hover:text-white transition cursor-pointer ${FOCUS_BTN}`}
              title="Limpiar campos del reporte"
            >
              Limpiar
            </button>
          </div>

          <div className="space-y-3">
            {abcdeFields.map((field) => (
              <div key={field.letter} className="space-y-1">
                <label
                  htmlFor={`abcde-${field.letter}`}
                  className="flex items-center gap-2 text-xs font-medium text-slate-300"
                >
                  <span className="w-5 h-5 rounded-md bg-sky-500/20 text-sky-300 border border-sky-400/30 font-semibold text-xs flex items-center justify-center shrink-0">
                    {field.letter}
                  </span>
                  <span>{field.label}</span>
                </label>
                <input
                  id={`abcde-${field.letter}`}
                  type="text"
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value)}
                  placeholder={field.placeholder}
                  className={`w-full min-h-[44px] bg-[#090D16] border border-white/15 text-slate-100 placeholder:text-slate-500 rounded-xl px-3 py-2 text-sm ${FOCUS_BTN}`}
                />
              </div>
            ))}

            <div className="space-y-1 pt-1">
              <label
                htmlFor="abcde-conclusion"
                className="block text-xs font-semibold text-slate-200"
              >
                Impresión Diagnóstica Concluyente
              </label>
              <textarea
                id="abcde-conclusion"
                rows={4}
                value={conclusion}
                onChange={(e) => onChangeConclusion(e.target.value)}
                placeholder="Resumen e impresión diagnóstica radiológica..."
                className={`w-full bg-[#090D16] border border-white/15 text-slate-100 placeholder:text-slate-500 rounded-xl p-3 text-sm leading-relaxed resize-y ${FOCUS_BTN}`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={onCopyReport}
              className={`min-h-[44px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-medium text-sm inline-flex items-center gap-2 transition cursor-pointer ${FOCUS_BTN}`}
            >
              {isCopied ? (
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <Copy className="w-4 h-4 text-slate-300 shrink-0" />
              )}
              <span>{isCopied ? 'Reporte Copiado' : 'Copiar Nota Estructurada'}</span>
            </button>

            {canTransfer && (
              <button
                type="button"
                onClick={onTransferReport}
                className={`min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm inline-flex items-center gap-2 transition cursor-pointer ${FOCUS_BTN}`}
              >
                <Send className="w-4 h-4 shrink-0" />
                <span>Transferir al Expediente</span>
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
