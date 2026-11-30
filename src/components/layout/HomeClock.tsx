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

function AnalogClockFace({ hours, minutes, seconds }: { hours: number; minutes: number; seconds: number }) {
  const hrAngle = ((hours % 12) + minutes / 60) * 30;
  const minAngle = (minutes + seconds / 60) * 6;
  return (
    <svg className="w-10 h-10 shrink-0 text-slate-700 dark:text-slate-200" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.8" />
      <line x1="20" y1="4" x2="20" y2="7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="36" y1="20" x2="33" y2="20" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="20" y1="36" x2="20" y2="33" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="4" y1="20" x2="7" y2="20" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <line
        x1="20"
        y1="20"
        x2="20"
        y2="10"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        transform={`rotate(${hrAngle} 20 20)`}
      />
      <line
        x1="20"
        y1="20"
        x2="20"
        y2="6.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        transform={`rotate(${minAngle} 20 20)`}
      />
      <circle cx="20" cy="20" r="2" fill="currentColor" />
    </svg>
  );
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
    <div
      className={`inline-flex items-center gap-3.5 rounded-2xl border px-4 py-2.5 text-left select-none shadow-xs transition ${
        theme?.panel ?? 'bg-white dark:bg-slate-800'
      } ${theme?.border ?? 'border-slate-200 dark:border-slate-700'}`}
      role="timer"
      aria-label={`Hora actual: ${timeFull}, ${dateLabel}`}
    >
      <AnalogClockFace hours={hours} minutes={minutes} seconds={seconds} />
      <time dateTime={now.toISOString()} className="min-w-0 flex flex-col justify-center">
        <span
          className={`block font-mono text-2xl sm:text-3xl font-black tabular-nums leading-none tracking-tight ${
            theme?.text ?? 'text-slate-900 dark:text-white'
          }`}
        >
          {timeFull}
        </span>
        <span
          className={`block text-xs font-semibold truncate mt-1 text-slate-500 dark:text-slate-400`}
        >
          {dateLabel}
        </span>
      </time>
    </div>
  );
}
