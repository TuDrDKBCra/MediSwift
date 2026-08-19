import { useState } from 'react';
import type { ShortcutConfig } from '../hooks/useCustomShortcuts';
import type { Theme } from '../types';
import { Keyboard, RotateCcw, X, Check, Edit3 } from '../constants/icons';

interface Props {
  isOpen: boolean;
  theme: Theme;
  shortcuts: ShortcutConfig[];
  onSaveShortcut: (id: string, newKey: string) => void;
  onResetDefaults: () => void;
  onClose: () => void;
  onNotify?: (msg: string, type?: 'success' | 'warning' | 'error') => void;
}

export function ShortcutsConfigModal({
  isOpen,
  theme,
  shortcuts,
  onSaveShortcut,
  onResetDefaults,
  onClose,
  onNotify,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [recordedKey, setRecordedKey] = useState('');

  if (!isOpen) return null;

  const startRecording = (id: string, current: string) => {
    setEditingId(id);
    setRecordedKey(current);
  };

  const handleKeyDownRecording = (e: React.KeyboardEvent) => {
    e.preventDefault();
    if (e.key === 'Escape') {
      setEditingId(null);
      return;
    }
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return;

    const parts: string[] = [];
    if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    parts.push(e.key.length === 1 ? e.key.toUpperCase() : e.key);

    const combo = parts.join('+');
    setRecordedKey(combo);
  };

  const saveRecorded = (id: string) => {
    if (!recordedKey) return;
    onSaveShortcut(id, recordedKey);
    setEditingId(null);
    onNotify?.(`Atajo actualizado a "${recordedKey}"`, 'success');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div
        className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl space-y-5 ${theme.panel} animate-in zoom-in-95 duration-150 relative`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-config-title"
      >
        <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-mdc-blue/10 text-mdc-blue dark:text-mdc-teal">
              <Keyboard className="w-5 h-5" />
            </div>
            <div>
              <h2 id="shortcuts-config-title" className={`text-base font-black ${theme.text}`}>
                Atajos de Teclado Personalizables
              </h2>
              <p className={`text-xs ${theme.muted}`}>
                Personalice y guarde las teclas rápidas para su flujo de trabajo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
          {shortcuts.map((s) => {
            const isEditing = editingId === s.id;
            return (
              <div
                key={s.id}
                className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition ${
                  isEditing
                    ? 'border-mdc-teal bg-teal-500/10 ring-2 ring-mdc-teal/30'
                    : `${theme.panelAlt} ${theme.border}`
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold truncate">{s.label}</p>
                  <p className={`text-[11px] truncate ${theme.muted}`}>{s.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isEditing ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        autoFocus
                        type="text"
                        value={recordedKey || 'Presione combinación…'}
                        onKeyDown={handleKeyDownRecording}
                        readOnly
                        className="px-2.5 py-1 text-xs font-mono font-bold text-center border rounded-lg bg-white dark:bg-slate-900 border-mdc-teal w-36 shadow-inner"
                      />
                      <button
                        type="button"
                        onClick={() => saveRecorded(s.id)}
                        className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm"
                        title="Guardar nuevo atajo"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="p-1.5 rounded-lg bg-slate-600 hover:bg-slate-500 text-white"
                        title="Cancelar"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <kbd className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 font-mono text-xs font-black text-mdc-blue dark:text-mdc-teal shadow-xs">
                        {s.currentKey}
                      </kbd>
                      <button
                        type="button"
                        onClick={() => startRecording(s.id, s.currentKey)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-mdc-blue dark:hover:text-mdc-teal hover:bg-slate-200 dark:hover:bg-slate-800 transition"
                        title="Modificar atajo"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => {
              onResetDefaults();
              onNotify?.('Atajos restaurados a los valores de fábrica', 'warning');
            }}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition font-bold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar por defecto</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="his-btn-primary px-5 py-2 text-xs font-bold rounded-xl"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
