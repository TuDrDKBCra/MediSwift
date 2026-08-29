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
      const d = new Date(Number(parts[2].slice(0, 4)), Number(parts[1]) - 1, Number(parts[0]));
      return Number.isNaN(d.getTime()) ? null : d;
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

export function formatReceptionDateTime(fechaIngreso: string, horaRecepcion?: string) {
  try {
    const d = new Date(fechaIngreso);
    const fecha = d.toLocaleDateString('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const hora =
      horaRecepcion ||
      d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: true });
    return { fecha, hora, full: `${fecha} ${hora}` };
  } catch {
    return { fecha: fechaIngreso, hora: horaRecepcion ?? '—', full: fechaIngreso };
  }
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
  try {
    return new Date(`${isoDate}T12:00:00`).toLocaleDateString('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return isoDate;
  }
}

export function getReceptionTimeNow(): string {
  return new Date().toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}