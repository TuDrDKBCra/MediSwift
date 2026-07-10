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

export function getReceptionTimeNow(): string {
  return new Date().toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}