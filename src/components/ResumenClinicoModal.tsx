import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import type { Patient, Theme } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import type { UserProfile } from '../types/auth';
import {
  buildSoapNarrativeParagraphs,
  soapNarrativeToPlainText,
  plainTextToSoapParagraphs,
} from '../utils/resumenEngine';
import { physicianFromProfile, printResumenDerechohabiencia } from '../utils/clinicalPrint';
import {
  FileText,
  X,
  CheckCircle,
  ClipboardCheck,
  Undo,
  Printer,
} from '../constants/icons';
import { ageLabel } from '../utils/patientAge';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
  nota: NotaMedicaNom004;
  theme: Theme;
  profile?: UserProfile | null;
}

export function ResumenClinicoModal({
  isOpen,
  onClose,
  patient,
  nota,
  theme,
  profile,
}: Props) {
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);

  const generateFreshText = useCallback(() => {
    const paragraphs = buildSoapNarrativeParagraphs(patient, nota);
    return soapNarrativeToPlainText(paragraphs);
  }, [patient, nota]);

  const plainToHtml = (plain: string) =>
    plain
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')}</p>`)
      .join('');

  const readEditorPlain = () =>
    String(editorRef.current?.innerText || text || '').replace(/\u00a0/g, ' ').trim();

  const syncFromEditor = () => {
    const el = editorRef.current;
    if (!el) return;
    setText(String(el.innerText || '').replace(/\u00a0/g, ' '));
  };

  const fillEditor = (plain: string) => {
    setText(plain);
    requestAnimationFrame(() => {
      if (editorRef.current) editorRef.current.innerHTML = plainToHtml(plain);
    });
  };

  useEffect(() => {
    if (isOpen) {
      setCopied(false);
      fillEditor(generateFreshText());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, generateFreshText]);

  const stats = useMemo(() => {
    const trimmed = text.trim();
    if (!trimmed) return { words: 0, chars: 0, paragraphs: 0 };
    const words = trimmed.split(/\s+/).filter(Boolean).length;
    const paragraphs = plainTextToSoapParagraphs(trimmed).length;
    return { words, chars: text.length, paragraphs };
  }, [text]);

  if (!isOpen) return null;

  const applyFmt = (cmd: string, val?: string) => {
    editorRef.current?.focus();
    try {
      document.execCommand('styleWithCSS', false, 'true');
    } catch {
      /* ignore */
    }
    if (cmd === 'fontSizePt' && val) {
      document.execCommand('fontSize', false, '7');
      editorRef.current?.querySelectorAll('font[size="7"]').forEach((f) => {
        const span = document.createElement('span');
        span.style.fontSize = val;
        while (f.firstChild) span.appendChild(f.firstChild);
        f.parentNode?.replaceChild(span, f);
      });
    } else {
      document.execCommand(cmd, false, val);
    }
    syncFromEditor();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(readEditorPlain());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* fallback */
    }
  };

  const handleRegenerate = () => {
    if (
      readEditorPlain() !== generateFreshText().trim() &&
      !window.confirm('¿Desea regenerar el resumen con los datos actuales de la nota médica? Se perderán los cambios manuales.')
    ) {
      return;
    }
    fillEditor(generateFreshText());
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const html = editorRef.current?.innerHTML || '';
      printResumenDerechohabiencia(patient, undefined, physicianFromProfile(profile), html);
    } catch (e) {
      console.error(e);
      console.error('Error al generar el PDF del resumen médico.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="resumen_modal_title"
    >
      <div
        className={`w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${theme.panel} ${theme.border}`}
      >
        {/* Header */}
        <div
          className={`px-6 py-4 border-b flex items-center justify-between gap-4 ${theme.border} ${theme.panelAlt}`}
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-mdc-blue/10 text-mdc-blue dark:bg-mdc-teal/10 dark:text-mdc-teal">
              <FileText className="w-5 h-5" strokeWidth={2} />
            </div>
            <div>
              <h2 id="resumen_modal_title" className={`text-base font-bold ${theme.text}`}>
                Resumen médico de atención
              </h2>
              <p className={`text-xs ${theme.muted}`}>
                Prosa continua asistida por el motor de síntesis de Ache-Swift con negaciones clínicas inteligentes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition ${theme.muted}`}
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Patient Pill Header */}
        <div className={`px-6 py-2.5 border-b bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-xs ${theme.border}`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-slate-800 dark:text-slate-100">
              {patient.nombre || 'Paciente no identificado'}
            </span>
            <span className="text-slate-600 dark:text-slate-400">•</span>
            <span className={theme.muted}>
              {ageLabel(patient)} ({patient.sexo === 'F' ? 'Femenino' : patient.sexo === 'M' ? 'Masculino' : 'Sexo N/A'})
            </span>
            {patient.aseguradora && (
              <>
                <span className="text-slate-600 dark:text-slate-400">•</span>
                <span className="px-2 py-0.5 rounded-md bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300 font-medium">
                  {patient.aseguradora}
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400">
            <span>{stats.paragraphs} párrafos</span>
            <span>•</span>
            <span>{stats.words} palabras</span>
            <span>•</span>
            <span>{stats.chars} caracteres</span>
          </div>
        </div>

        <div className="flex-1 p-6 overflow-y-auto min-h-[300px]">
          <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${theme.text}`}>
            Texto narrativo editable (Times New Roman)
          </label>
          <div className="flex flex-wrap items-center gap-1 mb-0 p-1.5 rounded-t-xl border border-b-0 border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800">
            <button type="button" className="min-w-[30px] h-7 px-2 rounded-md border border-slate-300 bg-white text-sm" title="Negrita" onMouseDown={(e) => e.preventDefault()} onClick={() => applyFmt('bold')}><b>N</b></button>
            <button type="button" className="min-w-[30px] h-7 px-2 rounded-md border border-slate-300 bg-white text-sm" title="Cursiva" onMouseDown={(e) => e.preventDefault()} onClick={() => applyFmt('italic')}><i>K</i></button>
            <button type="button" className="min-w-[30px] h-7 px-2 rounded-md border border-slate-300 bg-white text-sm" title="Subrayado" onMouseDown={(e) => e.preventDefault()} onClick={() => applyFmt('underline')}><u>S</u></button>
            <span className="w-px h-5 bg-slate-300 mx-1" />
            <button type="button" className="h-7 px-2 rounded-md border border-slate-300 bg-white text-xs" title="Viñetas" onMouseDown={(e) => e.preventDefault()} onClick={() => applyFmt('insertUnorderedList')}>• Lista</button>
            <button type="button" className="h-7 px-2 rounded-md border border-slate-300 bg-white text-xs" title="Justificar" onMouseDown={(e) => e.preventDefault()} onClick={() => applyFmt('justifyFull')}>Justificar</button>
            <label className="ml-1 text-[11px] font-bold text-slate-600 flex items-center gap-1">
              Tamaño
              <select
                className="h-7 rounded-md border border-slate-300 bg-white text-xs px-1"
                defaultValue="12pt"
                onMouseDown={(e) => e.preventDefault()}
                onChange={(e) => applyFmt('fontSizePt', e.target.value)}
              >
                <option value="11pt">11</option>
                <option value="12pt">12</option>
                <option value="14pt">14</option>
                <option value="16pt">16</option>
                <option value="18pt">18</option>
              </select>
            </label>
          </div>
          <div
            ref={editorRef}
            contentEditable
            role="textbox"
            aria-multiline="true"
            suppressContentEditableWarning
            onInput={syncFromEditor}
            className={`w-full min-h-[280px] p-4 text-[12pt] leading-relaxed border rounded-b-xl shadow-inner overflow-y-auto transition focus:ring-2 focus:ring-mdc-blue dark:focus:ring-mdc-teal ${theme.input}`}
            style={{ fontFamily: '"Times New Roman", Times, serif', textAlign: 'justify' }}
          />
          <p className={`text-[11px] mt-2 ${theme.muted}`}>
            Use la barra para negrita, cursiva, subrayado, listas y tamaño. La vista impresa usa Times New Roman.
          </p>
        </div>

        {/* Footer Actions */}
        <div
          className={`px-6 py-4 border-t flex flex-wrap items-center justify-between gap-3 ${theme.border} ${theme.panelAlt}`}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRegenerate}
              className="his-btn-secondary text-xs min-h-[44px]"
              title="Restaura la redacción automática desde los datos clínicos"
            >
              <Undo className="w-3.5 h-3.5" />
              Regenerar síntesis
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className={`text-xs font-semibold px-3 py-2 rounded-lg border transition flex items-center gap-1.5 min-h-[44px] ${
                copied
                  ? 'bg-emerald-500 text-white border-emerald-600'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {copied ? (
                <>
                  <CheckCircle className="w-3.5 h-3.5" />
                  ¡Copiado al portapapeles!
                </>
              ) : (
                <>
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  Copiar texto
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="his-btn-secondary text-xs min-h-[44px]"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="his-btn-primary text-xs min-h-[44px] flex items-center gap-1.5"
            >
              {downloading ? (
                <>Generando PDF...</>
              ) : (
                <>
                  <Printer className="w-3.5 h-3.5" />
                  Descargar / Imprimir PDF
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
