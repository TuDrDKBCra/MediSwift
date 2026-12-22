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
        className={`p-2 rounded-xl hover:bg-[var(--ms-surface-alt)] focus-visible:ring-2 focus-visible:ring-[var(--ms-primary-ink)] min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--ms-text)] border border-[var(--ms-border)] transition-colors duration-150 ${className}`}
        title={`Tema: ${current.label}. Clic para ${nextLabel}.`}
        aria-label={`Tema actual: ${current.label}. Cambiar a ${nextLabel}.`}
      >
        <Icon
          className={`w-4 h-4 ${mode === 'light' ? 'text-amber-600 dark:text-amber-300' : mode === 'dark' ? 'text-sky-700 dark:text-sky-300' : 'text-[var(--ms-text)]'}`}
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
            className={`flex items-center justify-center gap-2 p-3 rounded-xl border-2 font-bold text-sm transition-colors duration-150 min-h-[48px] ${
              active
                ? 'border-[var(--ms-primary-ink)] bg-[var(--ms-brand-soft)] text-[var(--ms-primary-ink)] shadow-sm ring-2 ring-[var(--ms-primary-ink)]/20'
                : 'border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] hover:border-[var(--ms-border-strong)]'
            }`}
          >
            <Icon
              className={`w-4 h-4 ${
                id === 'light' ? 'text-amber-600 dark:text-amber-300' : id === 'dark' ? 'text-sky-700 dark:text-sky-300' : 'text-[var(--ms-muted)]'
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
