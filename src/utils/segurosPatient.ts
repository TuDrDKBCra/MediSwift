/**
 * Paciente que usa Seguros (Informes / Cobranza): el elegido en el selector; si no hay, el paciente activo de la app;
 * si tampoco, NINGUNO. Nunca se adivina «el primero de la lista» (generaría informes de alguien que no se eligió).
 */
export function resolveSegurosPatient<T extends { id: string }>(
  patients: readonly T[],
  selectedId: string | null | undefined,
  activePatient: T | null | undefined,
): T | null {
  if (selectedId) {
    const found = patients.find((p) => p.id === selectedId);
    if (found) return found;
  }
  return activePatient ?? null;
}
