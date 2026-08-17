/** Firestore rechaza documentos con valores `undefined` (incluidos anidados). */
export function stripUndefined<T>(value: T): T {
  if (value === undefined) {
    return value;
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  // FieldValue / Timestamp / Date — no recorrer
  if (value instanceof Date) return value;
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as T;
  }
  // Objetos de Firebase (serverTimestamp, etc.) suelen tener constructor no-Object
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    return value;
  }

  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
    if (v === undefined) continue;
    out[key] = stripUndefined(v);
  }
  return out as T;
}

export function firestoreErrorMessage(err: unknown, fallback = 'Error al guardar en Firebase'): string {
  if (!err || typeof err !== 'object') {
    return err instanceof Error ? err.message : fallback;
  }
  const code = 'code' in err ? String((err as { code?: string }).code ?? '') : '';
  const message = 'message' in err ? String((err as { message?: string }).message ?? '') : '';

  if (code === 'permission-denied' || /permission/i.test(message)) {
    return 'Sin permiso para guardar. Verifique su rol o que las reglas de Firestore estén publicadas.';
  }
  if (code === 'unavailable' || /offline|network|Failed to get document/i.test(message)) {
    return 'Sin conexión con Firebase. Revise internet e intente de nuevo.';
  }
  if (/undefined/i.test(message)) {
    return 'Datos incompletos para guardar (campos vacíos inválidos). Intente de nuevo.';
  }
  return message || fallback;
}
