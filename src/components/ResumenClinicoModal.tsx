import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Patient, Theme } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import type { UserProfile } from '../types/auth';
import {
  buildSoapNarrativeParagraphs,
  soapNarrativeToPlainText,
  plainTextToSoapParagraphs,
} from '../utils/resumenEngine';
import { generateInformeMedicoPdf } from '../utils/informeFill';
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

  // Inicializa el texto de resumen a partir de los datos actuales
  const generateFreshText = useCallback(() => {
    const paragraphs = buildSoapNarrativeParagraphs(patient, nota);
    return soapNarrativeToPlainText(paragraphs);
  }, [patient, nota]);

  useEffect(() => {
    if (isOpen) {
      setText(generateFreshText());
      setCopied(false);
    }
  }, [isOpen, generateFreshText]);

  const stats = useMemo(() => {
    const trimmed = text.trim();
    if (!trimmed) return { words: 0, chars: 0, paragraphs: 0 };
    const words = trimmed.split(/\s+/).filter(Boolean).length;
    const paragraphs = plainTextToSoapParagraphs(trimmed).length;
    return { words, chars: text.length, paragraphs };
  }, [text]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* fallback */
    }
  };

  const handleRegenerate = () => {
    if (
      text.trim() !== generateFreshText().trim() &&
      !window.confirm('¿Desea regenerar el resumen con los datos actuales de la nota médica? Se perderán los cambios manuales.')
    ) {
      return;
    }
    setText(generateFreshText());
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const paragraphs = plainTextToSoapParagraphs(text);
      await generateInformeMedicoPdf(patient, nota, profile, paragraphs);
    } catch (e) {
      console.error(e);
      alert('Error al generar el PDF del resumen médico.');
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
                Resumen Clínico / Derechohabiencia (SOAP)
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
            <span className="text-slate-400">•</span>
            <span className={theme.muted}>
              {ageLabel(patient)} ({patient.sexo === 'F' ? 'Femenino' : patient.sexo === 'M' ? 'Masculino' : 'Sexo N/A'})
            </span>
            {patient.aseguradora && (
              <>
                <span className="text-slate-400">•</span>
                <span className="px-2 py-0.5 rounded-md bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300 font-medium">
                  {patient.aseguradora}
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
            <span>{stats.paragraphs} párrafos</span>
            <span>•</span>
            <span>{stats.words} palabras</span>
            <span>•</span>
            <span>{stats.chars} caracteres</span>
          </div>
        </div>

        {/* Textarea Body */}
        <div className="flex-1 p-6 overflow-y-auto min-h-[300px]">
          <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${theme.text}`}>
            Texto narrativo editable (apto para imprimir y presentar ante aseguradoras):
          </label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={12}
            className={`w-full p-4 text-sm font-sans leading-relaxed border rounded-xl shadow-inner resize-y transition focus:ring-2 focus:ring-mdc-blue dark:focus:ring-mdc-teal ${theme.input}`}
            placeholder="Redactando síntesis narrativa clínica..."
          />
          <p className={`text-[11px] mt-2 ${theme.muted}`}>
            💡 <em>Tip:</em> Puede editar cualquier párrafo libremente. Si desea regenerar la redacción original con base en los datos de la nota médica, presione <strong>Regenerar síntesis</strong>.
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
              className="his-btn-secondary text-xs"
              title="Restaura la redacción automática desde los datos clínicos"
            >
              <Undo className="w-3.5 h-3.5" />
              Regenerar síntesis
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className={`text-xs font-semibold px-3 py-2 rounded-lg border transition flex items-center gap-1.5 min-h-[36px] ${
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
              className="his-btn-secondary text-xs"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="his-btn-primary text-xs flex items-center gap-1.5"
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
