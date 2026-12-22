import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { TextareaHTMLAttributes } from 'react';
import { Mic, ArrowRight } from 'lucide-react';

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

interface Props extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  enableVoice?: boolean;
}

export function SmartTextarea({ value, onChange, className, enableVoice = true, ...props }: Props) {
  const [suggestion, setSuggestion] = useState<{ match: string; replacement: string; index: number } | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<any>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Comprobar soporte de Web Speech API en el navegador (instancia estable + cleanup)
  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    setSpeechSupported(true);
    const recognizer = new SpeechRecognition();
    recognizer.continuous = true;
    recognizer.interimResults = true;
    recognizer.lang = 'es-MX';

    recognizer.onresult = (event: any) => {
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        }
      }
      if (finalTranscript) {
        const currentVal = textareaRef.current?.value || '';
        const space = currentVal.length > 0 && !currentVal.endsWith(' ') && !currentVal.endsWith('\n') ? ' ' : '';
        const updated = currentVal + space + finalTranscript.trim();
        const fakeEvent = {
          target: { value: updated },
        } as React.ChangeEvent<HTMLTextAreaElement>;
        onChangeRef.current(fakeEvent);
      }
    };

    recognizer.onerror = () => {
      setIsListening(false);
    };

    recognizer.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognizer;

    return () => {
      try {
        recognizer.stop();
      } catch {
        /* ignore stop errors if not started */
      }
      recognitionRef.current = null;
    };
  }, []);

  const toggleListening = useCallback(() => {
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch {
        setIsListening(false);
      }
    }
  }, [isListening]);

  // Simple scan on typing
  useEffect(() => {
    if (!value) {
      setSuggestion(null);
      return;
    }
    
    // Solo checamos la última frase escrita (para no estorbar en todo el texto)
    const words = value.toLowerCase();
    let found = false;
    for (const [colloquial, term] of Object.entries(MEDICAL_TERMS)) {
      if (words.endsWith(colloquial)) {
        setSuggestion({ match: colloquial, replacement: term, index: value.length - colloquial.length });
        found = true;
        break;
      }
    }
    if (!found) setSuggestion(null);
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab' && suggestion) {
      e.preventDefault();
      const before = value.substring(0, suggestion.index);
      const after = value.substring(suggestion.index + suggestion.match.length);
      const newValue = before + suggestion.replacement + after;
      
      // Emit synthetic change event
      const fakeEvent = {
        target: { value: newValue }
      } as React.ChangeEvent<HTMLTextAreaElement>;
      onChange(fakeEvent);
      setSuggestion(null);
    }
    if (props.onKeyDown) props.onKeyDown(e);
  };

  return (
    <div className="relative w-full group">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => {
          onChange(e);
          if (suggestion && !e.target.value.toLowerCase().endsWith(suggestion.match)) {
             setSuggestion(null);
          }
        }}
        onKeyDown={handleKeyDown}
        className={`w-full ${className}`}
        {...props}
      />

      {/* Botón de Dictado por Voz (Web Speech API) */}
      {enableVoice && speechSupported && !props.readOnly && !props.disabled && (
        <button
          type="button"
          onClick={toggleListening}
          className={`absolute right-2 top-2 p-1.5 rounded-md transition-colors shadow-xs z-10 ${
            isListening
              ? 'bg-red-600 text-white animate-pulse motion-reduce:animate-none'
              : 'bg-slate-200/70 hover:bg-slate-300 dark:bg-slate-800/70 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 opacity-60 group-hover:opacity-100'
          }`}
          title={isListening ? 'Detener dictado por voz' : 'Dictar por voz (Español)'}
          aria-label={isListening ? 'Detener dictado' : 'Iniciar dictado'}
        >
          <Mic className="w-3.5 h-3.5" />
        </button>
      )}
      
      {/* Floating Suggestion Pill */}
      {suggestion && (
        <div className="absolute right-2 bottom-2 bg-slate-800 text-white text-[10px] px-2 py-1 rounded-md shadow-lg font-mono flex items-center gap-2 pointer-events-none z-10 animate-in fade-in zoom-in duration-200">
          <span className="opacity-60 line-through">{suggestion.match}</span>
          <ArrowRight className="w-3 h-3 text-slate-400" />
          <span className="font-bold text-teal-300">{suggestion.replacement}</span>
          <span className="bg-slate-700 px-1 rounded text-[9px] ml-1">Tab</span>
        </div>
      )}
    </div>
  );
}
