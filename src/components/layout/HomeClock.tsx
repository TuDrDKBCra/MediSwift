import { useEffect, useState } from 'react';
import type { Theme } from '../../types';

interface Props {
  theme?: Theme;
  /** Compacto para la cinta de cabecera (fondo navy). */
  variant?: 'dashboard' | 'header';
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

export function HomeClock({ theme, variant = 'dashboard' }: Props) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const timeFull = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  const timeShort = `${pad(hours)}:${pad(minutes)}`;
  const dateRaw = now.toLocaleDateString('es-MX', {
    weekday: variant === 'header' ? 'short' : 'long',
    day: 'numeric',
    month: variant === 'header' ? 'short' : 'long',
  });
  const dateLabel = dateRaw.charAt(0).toUpperCase() + dateRaw.slice(1);

  if (variant === 'header') {
    return (
      <time
        dateTime={now.toISOString()}
        className="shrink-0 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-right leading-none flex items-center gap-1.5 transition select-none"
        title={`${dateLabel} · Hora del sistema`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" aria-hidden />
        <div className="flex flex-col items-end">
          <span className="font-mono text-xs sm:text-sm font-bold tabular-nums tracking-tight text-white">
            <span className="sm:hidden">{timeShort}</span>
            <span className="hidden sm:inline">{timeFull}</span>
          </span>
          <span className="hidden md:block text-[9px] font-medium text-slate-300 truncate max-w-[8rem] mt-0.5">
            {dateLabel}
          </span>
        </div>
      </time>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1 text-right select-none ${theme?.panel ?? 'bg-white dark:bg-slate-800'}`}>
      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" aria-hidden />
      <time dateTime={now.toISOString()} className="min-w-0">
        <span className={`block font-mono text-sm sm:text-base font-bold tabular-nums leading-none tracking-tight ${theme?.text ?? ''}`}>
          {timeFull}
        </span>
        <span className={`block text-[10px] font-medium truncate mt-0.5 ${theme?.muted ?? 'text-slate-500'}`}>
          {dateLabel}
        </span>
      </time>
    </div>
  );
}
