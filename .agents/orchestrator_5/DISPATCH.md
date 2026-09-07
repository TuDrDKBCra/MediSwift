# Dispatch Log - Orchestrator 5

## 2026-09-04T19:33:21Z

Mission:
Rediseño integral de la experiencia de llenado de la Historia Clínica (HC) en MediSwift para adoptar el flujo ágil e intuitivo de Ache-Swift sobre una hoja de documento continuo en fondo blanco con herramientas de edición enriquecida contextuales, acompañado de la eliminación exhaustiva de menciones a "NOM 004, 024" en toda la plataforma.

Requirements:
R1. Interfaz de Historia Clínica en Hoja Continua sobre Fondo Blanco (Estilo Ache-Swift):
Reemplazar la interfaz fragmentada y confusa actual de Historia Clínica por un lienzo de documento médico continuo (estilo Google Docs / hoja clínica médica limpia) sobre fondo blanco con márgenes confortables y lectura descansada. La navegación entre los apartados médicos (Ficha de identificación, Antecedentes heredo-familiares y no patológicos, Padecimiento actual, Interrogatorio por aparatos y sistemas, Exploración física / Signos vitales, Diagnóstico CIE-10 y Plan de tratamiento) debe fluir de forma natural e ininterrumpida sin sobrecargar la pantalla con controles innecesarios.

R2. Barra de Herramientas de Edición Médica Contextual:
Implementar una barra de herramientas de redacción limpia y ágil (formato de texto: negrita, cursiva, viñetas/listas numéricas, títulos de sección, deshacer/rehacer) y botones de inserción rápida para elementos clínicos clave (atajo de signos vitales, buscador/selector de CIE-10, plantillas de exploración física normal y tabla de medicamentos recetados).

R3. Eliminación Global de Siglas y Menciones "NOM 004, 024":
Realizar una auditoría completa en todo el código (`src/`) y eliminar cualquier texto, badge, subtítulo, tooltip o pie de página que justifique o mencione explícitamente "NOM 004", "NOM 024", "apego a la NOM" o variantes similares (incluyendo la pantalla de inicio de sesión, modales de expediente, encabezados de pestañas y pie de página general). La aplicación debe conservar su rigor médico y estructura de datos sin exponer estas etiquetas normativas redundantes al usuario.

R4. Calidad, Estabilidad y Persistencia de Datos:
Garantizar la máxima robustez en la sección de HC:
- Guardado automático y manual con retroalimentación visual clara.
- Compatibilidad absoluta con el modelo de datos de Firebase/Firestore de MediSwift.
- Integración fluida con el visor/impresión de documentos médicos y sincronización con el historial del paciente.

Acceptance Criteria:
- La Historia Clínica se visualiza como una hoja clínica blanca continua, limpia y centrada, con tipografía y jerarquía médica legibles.
- La barra de herramientas contextual permite formatear texto e insertar bloques clínicos sin trabas ni saltos bruscos en el scroll.
- El llenado de la consulta resulta rápido, fluido y agradable, idéntico a la simplicidad de Ache-Swift.
- Cero apariciones visibles de "NOM 004", "NOM 024" o leyendas afines en el código de vistas y componentes de usuario (`src/`).
- La pantalla de Login (`LoginScreen`), el Header, el Footer general y los modales de pacientes lucen limpios y profesionales sin dichas menciones.
- `npm run build` compila con 0 errores de TypeScript y empaqueta exitosamente con Vite.
- Las notas de Historia Clínica se crean, editan, guardan y recargan desde la base de datos sin pérdida de información ni advertencias en consola.
