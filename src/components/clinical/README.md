# Componentes Clínicos y Hoja Oficial de Impresión (AcheSwift & MediSwift)

## Overview
El paquete `src/components/clinical/` contiene los componentes de interfaz de usuario responsables de la captura, visualización, edición post-llenado e impresión oficial de la historia clínica y formatos médicos bajo las normas NOM-004 y NOM-024.

## Interface
- **Orquestador Central (`HistoriaClinicaSuite.tsx`)**:
  - Integra la resolución dinámica de esquemas de 184 campos (`resolveSchema`), el hook reactivo `useHistoriaClinicaState`, el guardado automático de borradores y el bloqueo por ventana de 30 minutos.
- **Lienzo de Hoja Blanca (`LetterSheetCanvas.tsx`)**:
  - Simula una hoja de papel tamaño Carta proporcional (`.as-doc`).
  - Habilita edición inline post-llenado sobre nodos `[data-fk]` y `[data-block]`.
  - Soporta adición de notas intercaladas, saltos de página y presets de margen (`compacto`, `normal`, `amplio`).
  - Propaga la identidad del médico (`actor: ClinicalActor`) hacia `saveClinicalDocument`.
- **Campo Atómico (`AcheField.tsx`)**:
  - Enlaza cada campo clínico al pipeline `format-core`, expone atributos `data-fk` y `data-block`, y expande macros clínicas en vivo.
- **Hoja Clínica AcheSwift (`AcheSwiftHistoriaClinicaSheet.tsx`)**:
  - Renderiza las 14 secciones clínicas del expediente (adulto, pediátrico y recién nacido) manteniendo paridad visual 1:1 con AcheSwift independiente.

## Invariants
1. **Hoja Clínica Blanca Inviolable**: Todo documento oficial médico se renderiza simulando papel blanco (clases `.as-doc`, `.as-header`, `.as-sec`, `.as-grid`, `.as-field`, `.as-val`), independientemente del tema visual (oscuro o claro) de la barra exterior del sistema.
2. **Política Zero-Emoji en Botones**: Queda estrictamente prohibido usar emojis (caracteres Unicode como 📄, 💾, 🖨️) en botones o controles interactivos. Usar exclusivamente iconos vectoriales (Lucide React / SVG).
3. **Trazabilidad Obligatoria del Autor (`actor`)**: Todo guardado o edición final en `LetterSheetCanvas` DEBE recibir el objeto `actor` con `uid`, `name`, `role` y `cedula` del usuario autenticado; queda prohibido delegar la autoría a identificadores anónimos.
4. **Respeto a la Ventana NOM-004 de 30 Minutos**: Transcurridos 30 minutos desde la firma (`signedAt`), el formulario deshabilita la edición directa y solo permite adendas / notas intercaladas.

## Side Effects
- Mutación de borradores locales en almacenamiento particionado `swift_doc_draft:*`.
- Peticiones asíncronas de guardado en Firestore (`/patients/{id}/clinicalDocuments/{docId}`).
- Sincronización en tiempo real mediante `BroadcastChannel`.

## Verification
- Run: `npx tsc -b`
