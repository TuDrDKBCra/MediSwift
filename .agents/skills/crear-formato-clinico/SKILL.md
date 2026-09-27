---
name: crear-formato-clinico
description: Flujo de trabajo para añadir nuevos formatos médicos al expediente (cumpliendo con NOM-004 y NOM-024 y con estilo AcheSwift).
---

# Habilidad: Crear Formato Clínico (MediSwift)

Cuando el usuario pida añadir un nuevo tipo de formato médico (ej. "Consentimiento informado", "Nota Pediátrica", "Ficha de Urgencias"), debes seguir estrictamente esta arquitectura:

1. **Definición del Tipo de Evento**
   Abre src/constants/clinicalWorkflow.ts y añade el nuevo identificador en el type ClinicalEventType y en el registro visual CLINICAL_EVENT_LABELS.

2. **Componente Visual (El Lienzo Blanco)**
   Crea un nuevo componente en src/components/clinical/ (ej. AcheSwiftConsentimientoSheet.tsx).
   - El componente DEBE recibir la data y renderizar la estructura HTML idéntica a AcheSwift.
   - Usa .as-doc, .as-sec, .as-grid, .as-field, y .as-val.
   - Recuerda NUNCA usar Tailwind dentro de los componentes s-*.

3. **Integración en la Vista Principal**
   Abre src/components/clinical/HistoriaClinicaSuite.tsx.
   - Añade el formato al menú desplegable principal (<select value={activeTemplateDef?.id}>).
   - Importa tu nuevo componente y asegúrate de que se renderice condicionalmente dentro del <LetterSheetCanvas> cuando el usuario seleccione este tipo de documento.

4. **Lógica de Impresión / PDF**
   Abre src/utils/printOfficialClinical.ts o el manejador de PDFs correspondiente.
   - Añade un case para tu nuevo ClinicalEventType e implementa la función que extrae los datos y pinta el HTML para ser enviado a impresión, respetando el mismo formato visual.

5. **Cumplimiento Legal (Audit Trail)**
   Al programar el botón de "Guardar", asegúrate de que use las funciones de clinicalNotesService o saveEventPatch que incluyan:
   - El createdBy o autor actual.
   - Timestamp de creación y actualizaciones.
   - Recordar que una vez inyectado a Firebase, el componente visual del paciente solo permite su edición por tiempo limitado.
