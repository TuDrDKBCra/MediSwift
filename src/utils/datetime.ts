export function parseFlexibleDate(raw?: string): Date | null {
  if (!raw) return null;
  const value = String(raw).trim();
  if (!value) return null;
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