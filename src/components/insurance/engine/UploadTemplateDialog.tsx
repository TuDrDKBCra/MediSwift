import { FOCUS_RING } from './focus';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Theme } from '../../../types';
import { describeAcroFormFields, stripAcroFormValues } from '../../../engine/insurance/fill/acroform';
import {
  aiAvailability, buildAiRequest, suggestMapping, summarizeAiRequest, type MappingMode, type SuggestionSet,
} from '../../../engine/insurance/ai';
import type { FormatField } from '../../../engine/insurance/schema';
import { AI_MAPPING_ENABLED, getMappingAiAdapter } from '../../../insurance/aiAdapter';
import { useFocusTrap } from '../../../hooks/useFocusTrap';

interface Props {
  theme: Theme;
  insurerName: string;
  role: string | undefined;
  isSuperAdmin?: boolean;
  file: File;
  onCancel: () => void;
  /** Campos sin asignar + sugerencias PENDIENTES (nada aplicado). */
  onReady: (r: { fields: FormatField[]; suggestions: SuggestionSet; bytes: Uint8Array; name: string }) => void;
}

/** Diálogo obligatorio al subir una plantilla nueva: «¿Cómo quieres mapear los campos?». */
export function UploadTemplateDialog({ theme, insurerName, role, isSuperAdmin, file, onCancel, onReady }: Props) {
  const [mode, setMode] = useState<MappingMode>('manual');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stripValues, setStripValues] = useState(true);
  const [prefilled, setPrefilled] = useState<number | null>(null);
  const ai = getMappingAiAdapter();
  const dialogRef = useRef<HTMLDivElement>(null);
  const selectedRadioRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const aiDescId = useId();
  const aiStateId = useId();
  const manualDescId = useId();
  // Escape cierra, salvo mientras analiza. Callback estable para no reiniciar la trampa de foco.
  const live = useRef({ busy, onCancel });
  useEffect(() => { live.current = { busy, onCancel }; }, [busy, onCancel]);
  const onEscape = useCallback(() => { if (!live.current.busy) live.current.onCancel(); }, []);
  useFocusTrap(true, dialogRef, { onEscape, initialFocusRef: selectedRadioRef });
  // Al empezar a analizar, el botón/radio enfocado queda deshabilitado: el foco pasa al diálogo para no perderlo.
  useEffect(() => { if (busy) dialogRef.current?.focus({ preventScroll: true }); }, [busy]);
  useEffect(() => {
    let alive = true;
    void file.arrayBuffer().then((b) => describeAcroFormFields(new Uint8Array(b))).then((d) => { if (alive) setPrefilled(d.filter((x) => x.hasValue).length); }).catch(() => undefined);
    return () => { alive = false; };
  }, [file]);
  const avail = aiAvailability({ enabled: AI_MAPPING_ENABLED, hasProvider: Boolean(ai), role, isSuperAdmin });
  const preview = useMemo(
    () => (mode === 'ai' ? summarizeAiRequest(buildAiRequest({ insurerName, formatName: file.name, fields: [] })) : ''),
    [mode, insurerName, file.name],
  );

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      let bytes = new Uint8Array(await file.arrayBuffer());
      const all = await describeAcroFormFields(bytes);
      const withData = all.filter((d) => d.hasValue).length;
      setPrefilled(withData);
      // La plantilla puede traer datos reales o de muestra: se vacía ANTES de guardarla. A la IA nunca viajan
      // valores (solo nombres, etiquetas, tipo y longitud) aunque esta opción se desmarque.
      if (withData && stripValues) bytes = new Uint8Array((await stripAcroFormValues(bytes)).bytes);
      const desc = all.filter((d) => d.kind !== 'other');
      let fields: FormatField[] = [];
      let suggestions: SuggestionSet;
      if (desc.length > 0) {
        const inputs = desc.map((d) => ({ id: d.name, pdfField: d.name, label: d.name, kind: d.kind, maxLen: d.maxLen }));
        // Las reglas locales corren SIEMPRE primero (dentro de suggestMapping), también en modo manual.
        suggestions = await suggestMapping({ mode, fields: inputs, insurerName, formatName: file.name.replace(/\.pdf$/i, ''), ai });
        fields = desc.map((d) => ({
          id: d.name, pdfField: d.name, kind: d.kind === 'checkbox' ? 'mark' : d.multiline ? 'multiline' : 'text',
          source: { type: 'canonical', key: '' }, maxLen: d.maxLen, origin: 'manual',
        }));
      } else {
        // Soporte universal para PDF plano (sin campos AcroForm): inicializamos los campos clínicos estándar
        fields = [
          { id: 'paciente_nombre', pdfField: 'paciente_nombre', kind: 'text', source: { type: 'canonical', key: 'paciente.nombre' }, origin: 'rule' },
          { id: 'paciente_edad', pdfField: 'paciente_edad', kind: 'text', source: { type: 'canonical', key: 'paciente.edad' }, origin: 'rule' },
          { id: 'paciente_fecha', pdfField: 'paciente_fecha', kind: 'text', source: { type: 'canonical', key: 'clinica.fecha' }, origin: 'rule' },
          { id: 'diagnostico_principal', pdfField: 'diagnostico_principal', kind: 'multiline', source: { type: 'canonical', key: 'clinica.diagnostico' }, origin: 'rule' },
          { id: 'resumen_clinico', pdfField: 'resumen_clinico', kind: 'multiline', source: { type: 'canonical', key: 'clinica.padecimiento' }, origin: 'rule' },
          { id: 'medico_nombre', pdfField: 'medico_nombre', kind: 'text', source: { type: 'canonical', key: 'medico.nombre' }, origin: 'rule' },
          { id: 'medico_cedula', pdfField: 'medico_cedula', kind: 'text', source: { type: 'canonical', key: 'medico.cedula' }, origin: 'rule' },
        ];
        suggestions = { mode, aiUsed: false, aiSentFields: 0, items: [] };
      }
      onReady({ fields, suggestions, bytes, name: file.name.replace(/\.pdf$/i, '') });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo leer el PDF');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={busy}
        tabIndex={-1}
        className={`w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border p-5 space-y-4 ${theme.panel}`}
      >
        <h3 id={titleId} className={`font-bold ${theme.text}`}>¿Cómo quieres mapear los campos?</h3>
        <p className={`text-xs ${theme.muted}`}>Formato: <b>{file.name}</b> · Aseguradora: <b>{insurerName}</b></p>
        <fieldset className="space-y-3" disabled={busy}>
          <legend className={`text-xs font-bold mb-2 ${theme.text}`}>Método de mapeo</legend>
          <label className={`flex items-start gap-3 p-3 rounded-xl border-2 ${mode === 'ai' ? 'border-mdc-blue' : 'border-slate-300 dark:border-slate-600'} ${avail.available ? 'cursor-pointer' : 'cursor-not-allowed border-dashed bg-slate-100 dark:bg-slate-800'}`}>
            <input
              ref={mode === 'ai' ? selectedRadioRef : undefined}
              type="radio" name="mapmode" className={`mt-0.5 w-5 h-5 shrink-0 self-start ${FOCUS_RING} focus-visible:shadow-none`}
              disabled={!avail.available} checked={mode === 'ai'} onChange={() => setMode('ai')}
              aria-describedby={`${aiDescId}${avail.available ? '' : ` ${aiStateId}`}`}
            />
            <span>
              <b className="text-sm">Con IA (recomendado){avail.available ? '' : ' — no disponible'}</b>
              <span id={aiDescId} className={`block text-xs ${theme.muted}`}>Se enviarán solo los nombres de casillas, etiquetas y texto del formato; nunca datos de pacientes. Las reglas locales corren primero y la IA solo ve lo dudoso.</span>
              {!avail.available ? <span id={aiStateId} className="block text-xs font-semibold text-amber-800 dark:text-amber-300 mt-1">No disponible: {avail.reason}</span> : null}
              {mode === 'ai' ? <span className="block text-xs mt-1">{preview}</span> : null}
            </span>
          </label>
          <label className={`flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer ${mode === 'manual' ? 'border-mdc-blue' : 'border-slate-300 dark:border-slate-600'}`}>
            <input
              ref={mode === 'manual' ? selectedRadioRef : undefined}
              type="radio" name="mapmode" className={`mt-0.5 w-5 h-5 shrink-0 self-start ${FOCUS_RING} focus-visible:shadow-none`}
              checked={mode === 'manual'} onChange={() => setMode('manual')} aria-describedby={manualDescId}
            />
            <span>
              <b className="text-sm">Manualmente</b>
              <span id={manualDescId} className={`block text-xs ${theme.muted}`}>Tú asignas cada casilla. Las reglas locales te muestran sugerencias; nada se aplica sin que lo aceptes.</span>
            </span>
          </label>
        </fieldset>
        <label className={`flex gap-2 text-xs min-h-[44px] items-start ${theme.text}`}>
          <input type="checkbox" className={`mt-0.5 w-5 h-5 shrink-0 self-start ${FOCUS_RING} focus-visible:shadow-none`} checked={stripValues} disabled={busy} onChange={(e) => setStripValues(e.target.checked)} />
          <span>
            Vaciar los valores que traiga la plantilla antes de guardarla (recomendado).
            <span className={`block ${theme.muted}`}>Puedes subir un formato con datos reales: <b>nunca se envían a la IA</b>, solo se leen los nombres de las casillas.</span>
            {prefilled ? <span className="block font-semibold text-amber-800 dark:text-amber-300">Este PDF traía {prefilled} casilla(s) con datos{stripValues ? ': se vaciaron.' : ': se conservarán en el archivo guardado.'}</span> : null}
          </span>
        </label>
        {busy ? <p role="status" className={`text-xs font-semibold ${theme.text}`}>Analizando el formato…</p> : null}
        {error ? <p role="alert" className="text-xs text-rose-600 dark:text-rose-300">{error}</p> : null}
        <div className={`flex justify-end gap-2 sticky bottom-0 py-2 bg-white dark:bg-[#131D33]`}>
          <button type="button" className="his-btn-secondary" onClick={onCancel} disabled={busy}>Cancelar</button>
          <button type="button" className="his-btn-primary" onClick={() => void run()} disabled={busy}>{busy ? 'Analizando…' : 'Continuar'}</button>
        </div>
      </div>
    </div>
  );
}
