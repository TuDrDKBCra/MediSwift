import React, { useRef, useLayoutEffect, useState, useEffect, forwardRef, useImperativeHandle } from 'react';

const MEDICAL_TERMS: Record<string, string> = {
  'dolor de cabeza': 'cefalea',
  'dolor de pecho': 'dolor torácico',
  'falta de aire': 'disnea',
  'nauseas': 'náuseas',
  'vomito': 'vómito',
  'dificultad para respirar': 'disnea',
  'presion alta': 'hipertensión arterial',
  'azucar alta': 'hiperglucemia',
  'temperatura alta': 'hipertermia',
  'se ve mal': 'con afectación del estado general',
};

export interface AutoExpandTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  minRows?: number;
  maxRows?: number;
  enableMedicalSuggestions?: boolean;
}

export const AutoExpandTextarea = forwardRef<HTMLTextAreaElement, AutoExpandTextareaProps>(
  (
    {
      value,
      onChange,
      minRows = 1,
      maxRows,
      enableMedicalSuggestions = false,
      className = '',
      style,
      onKeyDown,
      ...props
    },
    forwardedRef
  ) => {
    const innerRef = useRef<HTMLTextAreaElement>(null);
    useImperativeHandle(forwardedRef, () => innerRef.current as HTMLTextAreaElement);

    const [suggestion, setSuggestion] = useState<{
      match: string;
      replacement: string;
      index: number;
    } | null>(null);

    // Ajuste reactivo de altura basado en scrollHeight
    const adjustHeight = () => {
      const textarea = innerRef.current;
      if (!textarea) return;

      // Restablecer altura temporalmente para medir scrollHeight real
      textarea.style.height = 'auto';

      const computed = window.getComputedStyle(textarea);
      const lineHeight = parseFloat(computed.lineHeight) || 18;
      const paddingTop = parseFloat(computed.paddingTop) || 0;
      const paddingBottom = parseFloat(computed.paddingBottom) || 0;
      const borderTop = parseFloat(computed.borderTopWidth) || 0;
      const borderBottom = parseFloat(computed.borderBottomWidth) || 0;
      const boxVertical = paddingTop + paddingBottom + borderTop + borderBottom;

      const effectiveMinRows = Math.max(1, minRows);
      const minHeight = effectiveMinRows * lineHeight + boxVertical;
      let targetHeight = Math.max(textarea.scrollHeight, minHeight);

      if (maxRows && maxRows > 0) {
        const maxHeight = maxRows * lineHeight + boxVertical;
        if (targetHeight > maxHeight) {
          targetHeight = maxHeight;
          textarea.style.overflowY = 'auto';
        } else {
          textarea.style.overflowY = 'hidden';
        }
      } else {
        textarea.style.overflowY = 'hidden';
      }

      textarea.style.height = `${targetHeight}px`;
    };

    useLayoutEffect(() => {
      adjustHeight();
    }, [value, minRows, maxRows]);

    // Recalcular en redimensionamiento de ventana
    useEffect(() => {
      const handleResize = () => adjustHeight();
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }, [minRows, maxRows]);

    // Asegurar expansión completa antes de imprimir
    useEffect(() => {
      const handleBeforePrint = () => {
        const textarea = innerRef.current;
        if (!textarea) return;
        textarea.style.height = 'auto';
        textarea.style.height = `${textarea.scrollHeight}px`;
        textarea.style.overflowY = 'visible';
      };
      const handleAfterPrint = () => {
        adjustHeight();
      };
      window.addEventListener('beforeprint', handleBeforePrint);
      window.addEventListener('afterprint', handleAfterPrint);
      return () => {
        window.removeEventListener('beforeprint', handleBeforePrint);
        window.removeEventListener('afterprint', handleAfterPrint);
      };
    }, []);

    // Escaneo de sugerencias médicas opcionales
    useEffect(() => {
      if (!enableMedicalSuggestions || !value) {
        setSuggestion(null);
        return;
      }
      const words = value.toLowerCase();
      let found = false;
      for (const [colloquial, term] of Object.entries(MEDICAL_TERMS)) {
        if (words.endsWith(colloquial)) {
          setSuggestion({
            match: colloquial,
            replacement: term,
            index: value.length - colloquial.length,
          });
          found = true;
          break;
        }
      }
      if (!found) setSuggestion(null);
    }, [value, enableMedicalSuggestions]);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      // Atajo Alt + D para iniciar/detener dictado por voz
      if (e.altKey && (e.key === 'd' || e.key === 'D')) {
        e.preventDefault();
        toggleDictation();
        return;
      }

      if (enableMedicalSuggestions && e.key === 'Tab' && suggestion) {
        e.preventDefault();
        const before = value.substring(0, suggestion.index);
        const after = value.substring(suggestion.index + suggestion.match.length);
        const newValue = before + suggestion.replacement + after;

        const fakeEvent = {
          target: { value: newValue },
        } as React.ChangeEvent<HTMLTextAreaElement>;
        onChange(fakeEvent);
        setSuggestion(null);
        return;
      }
      if (onKeyDown) {
        onKeyDown(e);
      }
    };

    const [isListening, setIsListening] = useState(false);
    const recognitionRef = useRef<any>(null);
    const valueRef = useRef(value);
    valueRef.current = value;

    const hasSpeechSupport =
      typeof window !== 'undefined' &&
      Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

    useEffect(() => {
      return () => {
        if (recognitionRef.current) {
          try {
            recognitionRef.current.stop();
          } catch {}
        }
      };
    }, []);

    const toggleDictation = () => {
      if (props.readOnly || props.disabled) return;
      if (isListening && recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
        setIsListening(false);
        return;
      }

      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRec) return;

      try {
        const rec = new SpeechRec();
        rec.lang = 'es-MX';
        rec.continuous = true;
        rec.interimResults = false;

        rec.onresult = (event: any) => {
          let transcript = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            if (event.results[i].isFinal) {
              transcript += event.results[i][0].transcript;
            }
          }
          if (transcript.trim()) {
            const current = valueRef.current || '';
            const sep = current.trim().length > 0 && !current.endsWith(' ') ? ' ' : '';
            const nextVal = `${current}${sep}${transcript.trim()}`;
            onChange({ target: { value: nextVal } } as React.ChangeEvent<HTMLTextAreaElement>);
          }
        };

        rec.onerror = () => setIsListening(false);
        rec.onend = () => setIsListening(false);

        recognitionRef.current = rec;
        rec.start();
        setIsListening(true);
      } catch {
        setIsListening(false);
      }
    };

    return (
      <div className="relative w-full group/dictation">
        <textarea
          ref={innerRef}
          value={value}
          onChange={(e) => {
            onChange(e);
            if (
              suggestion &&
              !e.target.value.toLowerCase().endsWith(suggestion.match)
            ) {
              setSuggestion(null);
            }
          }}
          onKeyDown={handleKeyDown}
          rows={minRows}
          style={{
            resize: 'none',
            overflowY: 'hidden',
            boxSizing: 'border-box',
            fieldSizing: 'content' as any,
            ...style,
          }}
          className={`w-full ${hasSpeechSupport && !props.readOnly ? 'pr-7' : ''} ${className}`}
          {...props}
        />

        {/* Botón opcional de dictado por voz (Web Speech API) */}
        {hasSpeechSupport && !props.readOnly && !props.disabled && (
          <button
            type="button"
            onClick={toggleDictation}
            title={isListening ? 'Detener dictado por voz (Alt + D)' : 'Dictar por voz (Alt + D)'}
            aria-label={isListening ? 'Detener dictado por voz (Alt + D)' : 'Dictar por voz (Alt + D)'}
            className={`print:hidden absolute right-1 top-1 p-1 rounded transition z-10 ${
              isListening
                ? 'bg-red-600 text-white animate-pulse shadow-xs'
                : 'text-slate-400 hover:text-blue-700 hover:bg-slate-100 opacity-70 group-hover/dictation:opacity-100 focus:opacity-100'
            }`}
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" x2="12" y1="19" y2="22" />
            </svg>
          </button>
        )}

        {/* Píldora de sugerencia médica con Tab */}
        {suggestion && (
          <div className="absolute right-2 bottom-2 bg-slate-800 text-white text-[10px] px-2 py-1 rounded-md shadow-lg font-mono flex items-center gap-2 pointer-events-none z-10 animate-in fade-in zoom-in duration-200 print:hidden">
            <span className="opacity-60 line-through">{suggestion.match}</span>
            <span className="text-slate-400">&gt;</span>
            <span className="font-bold text-teal-300">{suggestion.replacement}</span>
            <span className="bg-slate-700 px-1 rounded text-[9px] ml-1">Tab</span>
          </div>
        )}
      </div>
    );
  }
);

AutoExpandTextarea.displayName = 'AutoExpandTextarea';
