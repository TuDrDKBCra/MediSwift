export function localDateISO(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function calendarDateParts(
  raw?: string | Date | null,
  fallbackNow = true,
): { dd: string; mm: string; yyyy: string; yy: string } | null {
  const fromLocal = (d: Date) => ({
    dd: String(d.getDate()).padStart(2, '0'),
    mm: String(d.getMonth() + 1).padStart(2, '0'),
    yyyy: String(d.getFullYear()),
    yy: String(d.getFullYear()).slice(-2),
  });
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) return fromLocal(raw);
  const value = String(raw || '').trim();
  if (!value) return fallbackNow ? fromLocal(new Date()) : null;
  const dmy = value.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})/);
  if (dmy) {
    const yyyy = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return { dd: dmy[1].padStart(2, '0'), mm: dmy[2].padStart(2, '0'), yyyy, yy: yyyy.slice(-2) };
  }
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    const rest = value.slice(10);
    if (!rest || /^T00:00:00(\.0+)?Z?$/.test(rest)) {
      return { yyyy: iso[1], mm: iso[2], dd: iso[3], yy: iso[1].slice(-2) };
    }
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return fromLocal(parsed);
    return { yyyy: iso[1], mm: iso[2], dd: iso[3], yy: iso[1].slice(-2) };
  }
  const parsed = parseFlexibleDate(value);
  if (parsed) return fromLocal(parsed);
  return fallbackNow ? fromLocal(new Date()) : null;
}

export function parseFlexibleDate(raw?: string): Date | null {
  if (!raw) return null;
  const value = String(raw).trim();
  if (!value) return null;
  const isoDay = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDay) {
    const d = new Date(Number(isoDay[1]), Number(isoDay[2]) - 1, Number(isoDay[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (value.includes('/')) {
    const parts = value.split('/');
    if (parts.length >= 3) {
      // Año de 2 dígitos («3/10/26») = 2000+yy; new Date(26, …) lo interpretaría como 1926.
      const yearRaw = (parts[2].trim().match(/^\d+/)?.[0] ?? '').slice(0, 4);
      let y = Number(yearRaw);
      if (!yearRaw) return null;
      if (yearRaw.length <= 2) y += 2000;
      const m = Number(parts[1]), day = Number(parts[0]);
      const d = new Date(y, m - 1, day);
      // 31/31/2026 no debe «rodar» a otra fecha: se descarta.
      if (Number.isNaN(d.getTime()) || d.getMonth() !== m - 1 || d.getDate() !== day) return null;
      return d;
    }
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function isSameLocalDay(a: Date, b = new Date()): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Fecha de ingreso (ISO o d/m/a) más hora de recepción, incluida «06:15 p.m.». */
export function parseReceptionInstant(fechaIngreso?: string, horaRecepcion?: string): Date | null {
  const rawDay = String(fechaIngreso || '').trim();
  if (!rawDay) return null;
  const dayToken = rawDay.match(/^(\d{4}-\d{2}-\d{2}|\d{1,2}[/.]\d{1,2}[/.]\d{2,4})/);
  const day = parseFlexibleDate(dayToken?.[1] || rawDay);
  if (!day) return null;

  const hora = String(horaRecepcion || '').trim();
  if (!hora) {
    if (/T\d{2}:\d{2}/.test(rawDay)) {
      const stamped = new Date(rawDay);
      if (!Number.isNaN(stamped.getTime())) return stamped;
    }
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0, 0);
  }

  const clock = hora.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap])\.?\s*m\.?$/i)
    || hora.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!clock) return null;
  let hours = Number(clock[1]);
  const minutes = Number(clock[2]);
  const seconds = Number(clock[3] || 0);
  if (hours > 23 || minutes > 59 || seconds > 59) return null;
  const meridiem = (clock[4] || '').toLowerCase();
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === 'p' && hours < 12) hours += 12;
    if (meridiem === 'a' && hours === 12) hours = 0;
  }
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes, seconds, 0);
}

/** Minutos de espera. null si la hora no se puede leer (no devolver NaN). */
export function waitMinutesSince(fechaIngreso?: string, horaRecepcion?: string, now = Date.now()): number | null {
  const start = parseReceptionInstant(fechaIngreso, horaRecepcion);
  if (!start) return null;
  const mins = Math.floor((now - start.getTime()) / 60000);
  if (!Number.isFinite(mins)) return null;
  return Math.max(0, mins);
}

/** Espera compacta para lista de triage (PHEDS: tiempos legibles, no 15911 min). */
export function formatWaitDuration(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes)) return '—';
  const mins = Math.max(0, Math.floor(minutes));
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const remMin = mins % 60;
  if (hours < 24) return remMin ? `${hours} h ${remMin} min` : `${hours} h`;
  const days = Math.floor(hours / 24);
  const remH = hours % 24;
  return remH ? `${days} d ${remH} h` : `${days} d`;
}

const FECHA_CORTA: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' };

/** Fecha legible es-MX; «—» si viene vacía o no es una fecha válida (nunca «Invalid Date»). */
export function formatDateOrDash(raw?: string | Date | null): string {
  const d = raw instanceof Date ? (Number.isNaN(raw.getTime()) ? null : raw) : parseFlexibleDate(raw ?? undefined);
  return d ? d.toLocaleDateString('es-MX', FECHA_CORTA) : '—';
}

export function formatReceptionDateTime(fechaIngreso?: string, horaRecepcion?: string) {
  const d = parseFlexibleDate(String(fechaIngreso || '').trim() || undefined);
  const fecha = d ? d.toLocaleDateString('es-MX', FECHA_CORTA) : '—';
  const horaTxt = String(horaRecepcion || '').trim();
  const hora =
    horaTxt ||
    (d && /T\d{2}:\d{2}/.test(String(fechaIngreso))
      ? d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: true })
      : '—');
  const full = fecha === '—' && hora === '—' ? '—' : `${fecha} ${hora}`;
  return { fecha, hora, full };
}

export function ageFromBirthDate(isoDate: string): number | null {
  if (!isoDate?.trim()) return null;
  const birth = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return Math.max(0, age);
}

export function formatBirthDate(isoDate?: string): string {
  if (!isoDate?.trim()) return '—';
  const iso = isoDate.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  const d = iso ? new Date(`${iso[1]}T12:00:00`) : parseFlexibleDate(isoDate);
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('es-MX', FECHA_CORTA) : '—';
}

export function getReceptionTimeNow(): string {
  return new Date().toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}