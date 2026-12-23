/** Alergia de seguridad para el cintillo HIS (ECE/PHEDS): rojo solo si hay alergia real. */

function firstText(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

export function allergyAlertText(source: {
  alergias?: unknown;
  historiaClinicaNom004?: { alergias?: unknown } | null;
  acheSwift?: { data?: { alergias_lista?: unknown } | null } | null;
} | null | undefined): { text: string; isAlert: boolean } {
  const text = firstText(
    source?.historiaClinicaNom004?.alergias,
    source?.alergias,
    source?.acheSwift?.data?.alergias_lista,
  );
  const lower = text.toLowerCase().trim();
  const isDenied =
    lower === 'no' ||
    lower === 'n/a' ||
    lower === 'na' ||
    lower === 'nkda' ||
    lower === 'ninguna' ||
    lower === 'ninguno' ||
    lower === '-' ||
    lower === '—' ||
    lower.includes('niega') ||
    lower.includes('negad') ||
    lower.includes('ningun') ||
    lower.includes('no refiere') ||
    lower.includes('sin alergias');
  return { text, isAlert: Boolean(text) && !isDenied };
}
