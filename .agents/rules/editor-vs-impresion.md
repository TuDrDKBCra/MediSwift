# Editor Visual idéntico a Impresión

- **Paridad Editor/Impresión:** La pantalla donde el doctor captura la historia clínica DEBE ser visualmente casi idéntica al resultado final que se imprimirá.
- **Elementos de Impresión:** Al momento de generar la vista de impresión o el PDF:
  1. Oculta CERO elementos estructurales.
  2. Elimina visualmente todos los bordes de inputs (`border-none`), fondos de campos select, flechas de listas desplegables, placeholders y botones de acción.
  3. Desaparece textos o íconos de ayuda para el llenado.
  4. El documento impreso debe verse como puro texto estructurado en tablas clínicas nativas (estilo AcheSwift).
