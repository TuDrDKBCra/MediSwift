/**
 * Texto de fecha/hora para pantalla. Cuando el dato es el marcador «—» (fecha vacía o inválida), el «—» se oculta al
 * lector de pantalla (que lo leería «guion» o lo omitiría) y se anuncia «sin fecha» con texto solo para lector.
 */
export const NO_DATE_DASH = '—';

export function DateValue({ value, empty = 'sin fecha' }: { value: string; empty?: string }) {
  if (value !== NO_DATE_DASH) return <>{value}</>;
  return (
    <>
      <span aria-hidden="true">{NO_DATE_DASH}</span>
      <span className="sr-only">{empty}</span>
    </>
  );
}
