import type { ThemeMode } from '../hooks/useThemeMode';
import { Sun, Moon, Monitor } from '../constants/icons';

interface Props {
  mode: ThemeMode;
  onChange: (mode: ThemeMode) => void;
  /** Compacto para el header (junto al menú de cuenta). */
  compact?: boolean;
  className?: string;
}

const OPTIONS: { id: ThemeMode; label: string; short: string; Icon: typeof Sun }[] = [
  { id: 'light', label: 'Claro', short: 'Claro', Icon: Sun },
  { id: 'dark', label: 'Oscuro', short: 'Oscuro', Icon: Moon },
  { id: 'system', label: 'Sistema', short: 'Auto', Icon: Monitor },
];

export function ThemeToggle({ mode, onChange, compact = false, className = '' }: Props) {
  if (compact) {
    const current = OPTIONS.find((o) => o.id === mode) ?? OPTIONS[2];
    const Icon = current.Icon;
    const next: ThemeMode = mode === 'light' ? 'dark' : mode === 'dark' ? 'system' : 'light';
    const nextLabel = OPTIONS.find((o) => o.id === next)?.label ?? next;
    return (
      <button
        type="button"
        onClick={() => onChange(next)}
        className={`p-2 rounded-xl hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-cyan-300/60 min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-200 hover:text-white border border-white/10 transition-all duration-150 ${className}`}
        title={`Tema: ${current.label}. Clic para ${nextLabel}.`}
        aria-label={`Tema actual: ${current.label}. Cambiar a ${nextLabel}.`}
      >
        <Icon
          className={`w-4 h-4 ${mode === 'light' ? 'text-amber-300' : mode === 'dark' ? 'text-sky-300' : 'text-slate-200'}`}
          strokeWidth={1.9}
          aria-hidden
        />
      </button>
    );
  }

  return (
    <div
      className={`grid grid-cols-3 gap-2 ${className}`}
      role="radiogroup"
      aria-label="Tema de color"
    >
      {OPTIONS.map(({ id, label, Icon }) => {
        const active = mode === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(id)}
            className={`flex items-center justify-center gap-2 p-3 rounded-xl border-2 font-bold text-sm transition-all duration-150 min-h-[48px] ${
              active
                ? id === 'dark'
                  ? 'border-sky-400 bg-slate-800 text-white shadow-sm ring-2 ring-sky-400/20'
                  : id === 'system'
                    ? 'border-mdc-blue bg-slate-100 dark:bg-slate-800 text-mdc-navy dark:text-sky-200 shadow-sm ring-2 ring-mdc-blue/20'
                    : 'border-mdc-blue bg-blue-50/80 text-mdc-navy shadow-sm ring-2 ring-mdc-blue/20'
                : 'border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-slate-400'
            }`}
          >
            <Icon
              className={`w-4 h-4 ${
                id === 'light' ? 'text-amber-500' : id === 'dark' ? 'text-sky-400' : 'text-slate-500 dark:text-slate-300'
              }`}
              strokeWidth={2}
              aria-hidden
            />
            {label}
          </button>
        );
      })}
    </div>
  );
}
