import { useEffect, useState } from 'react';
import type { Theme } from '../../types';

interface Props {
  theme: Theme;
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

export function HomeClock({ theme }: Props) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const hourDeg = (hours % 12) * 30 + minutes * 0.5;
  const minuteDeg = minutes * 6 + seconds * 0.1;
  const secondDeg = seconds * 6;
  const time = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  const dateRaw = now.toLocaleDateString('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const dateLabel = dateRaw.charAt(0).toUpperCase() + dateRaw.slice(1);

  return (
    <div className={`flex items-center gap-3 rounded-2xl border px-3 py-2 ${theme.panel}`}>
      <div
        className="relative w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-full border-2 border-mdc-teal bg-slate-50 dark:bg-slate-800 shadow-inner hidden sm:block"
        aria-hidden
      >
        <span className="absolute left-1/2 top-1 w-0.5 h-1.5 -translate-x-1/2 rounded-full bg-mdc-teal" />
        <span className="absolute left-1/2 bottom-1 w-0.5 h-1.5 -translate-x-1/2 rounded-full bg-slate-400" />
        <span className="absolute top-1/2 left-1 h-0.5 w-1.5 -translate-y-1/2 rounded-full bg-slate-400" />
        <span className="absolute top-1/2 right-1 h-0.5 w-1.5 -translate-y-1/2 rounded-full bg-slate-400" />
        <span
          className="absolute left-1/2 top-1/2 w-[3px] h-[14px] -ml-[1.5px] -mt-[14px] rounded-full bg-slate-800 dark:bg-slate-100"
          style={{ transform: `rotate(${hourDeg}deg)`, transformOrigin: '50% 100%' }}
        />
        <span
          className="absolute left-1/2 top-1/2 w-[2px] h-[18px] -ml-px -mt-[18px] rounded-full bg-slate-600 dark:bg-slate-200"
          style={{ transform: `rotate(${minuteDeg}deg)`, transformOrigin: '50% 100%' }}
        />
        <span
          className="absolute left-1/2 top-1/2 w-px h-[20px] -mt-[20px] bg-mdc-teal"
          style={{ transform: `rotate(${secondDeg}deg)`, transformOrigin: '50% 100%' }}
        />
        <span className="absolute left-1/2 top-1/2 z-10 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-mdc-teal" />
      </div>
      <time dateTime={now.toISOString()} className="min-w-0">
        <span className={`block font-mono text-2xl sm:text-3xl font-black tabular-nums leading-none tracking-tight ${theme.text}`}>
          {time}
        </span>
        <span className={`block text-[11px] font-semibold truncate mt-1 ${theme.muted}`}>
          {dateLabel}
        </span>
      </time>
    </div>
  );
}
