# Original User Request

## 2026-08-31T22:11:24Z

Rediseño integral de la Historia Clínica en MediSwift para lograr paridad visual idéntica con AcheSwift (eliminando cambios de color a verde), navegación lateral por secciones, separación estricta de nombres y apellidos, eliminación de prellenados automáticos conservando únicamente el botón 'Autorellenar NEG', y adición de herramientas avanzadas de edición y sincronización en tiempo real.

Working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Integrity mode: development

## Requirements

### R1. Identidad Visual y Eliminación de Tonos Verdes Incongruentes
- Estandarizar la paleta de colores de la Historia Clínica para que coincida exactamente con la identidad institucional médica (azul marino / azul médico institucional de Hospital Médica de la Ciudad y AcheSwift), eliminando estilos o encabezados que cambien a verde.
- Unificar la apariencia en todos los subtipos: Adulto, Pediátrico y Recién Nacido (RN).

### R2. Menú de Navegación Lateral para la Historia Clínica
- Reubicar la barra de navegación de secciones (Identificación, Heredofamiliares, Personales No Patológicos, Patológicos, Padecimiento Actual, Interrogatorio por Aparatos y Sistemas, Exploración Física, Diagnósticos y Plan) de la parte superior a un **panel lateral izquierdo estructurado**.
- Mantener navegación fluida y responsiva entre secciones con indicador visual de progreso y guardado en tiempo real.

### R3. Corrección Estricta del Mapeo de Nombres y Apellidos
- Auditar y corregir la captura y partición del nombre completo en todos los formularios (Admisión, Pacientes, Registro Rápido e Historia Clínica).
- Garantizar que los nombres de pila se almacenen en los campos de nombres (
ombre / primerNombre / segundoNombre) y los apellidos paterno/materno en sus respectivos campos de apellidos (pellidoPaterno, pellidoMaterno), evitando que los nombres se mezclen o asignen erróneamente en el área de apellidos.

### R4. Eliminación de Prellenado Arbitrario y Retención Exclusiva de 'Autorellenar NEG'
- Desactivar cualquier prellenado automático de texto por defecto en los campos clínicos de la historia clínica.
- Mantener y optimizar únicamente la herramienta de **«Autorellenar NEG (Negados / Sin antecedentes de importancia)»** para la captura rápida y ágil del médico.

### R5. Rediseño Profesional de UI, Herramientas de Edición y Puente AcheSwift-MediSwift
- Rediseñar completamente la distribución espacial de los formularios para máxima legibilidad, espaciado clínico ergonómico y tarjetas limpias.
- Añadir herramientas avanzadas de edición (atajos de formato, limpieza de sección, cálculo automático de somatometría/IMC, historial de notas, visor de firmas y exportación/impresión inmediata con membrete oficial).
- Fortalecer la sincronización bidireccional en tiempo real entre MediSwift y las ventanas/instancias de AcheSwift.

## Acceptance Criteria

### Identidad Visual y Navegación
- [ ] La Historia Clínica no muestra colores verdes ajenos a la marca y utiliza la paleta azul marino/médico oficial idéntica a AcheSwift.
- [ ] La navegación de secciones de la Historia Clínica se encuentra ubicada lateralmente como menú vertical a la izquierda.

### Mapeo de Datos y Prellenados
- [ ] La captura y edición de pacientes separa con precisión nombres y apellidos sin solapamiento ni inversión de campos.
- [ ] No existen textos prellenados automáticamente al abrir una nueva historia clínica; el botón «Autorellenar NEG» funciona con 1-click llenando únicamente antecedentes negativos estándar.

### Interfaz y Rendimiento
- [ ] La interfaz clínica presenta un diseño espacioso, ordenado y con herramientas adicionales de edición rápida.
- [ ] La sincronización con AcheSwift refleja inmediatamente los cambios en ambos entornos.
- [ ] La compilación con npm run build y tsc -b finaliza con 0 errores.

## 2026-09-04T19:32:13Z

Rediseño integral de la experiencia de llenado de la Historia Clínica (HC) en MediSwift para adoptar el flujo ágil e intuitivo de Ache-Swift sobre una hoja de documento continuo en fondo blanco con herramientas de edición enriquecida contextuales, acompañado de la eliminación exhaustiva de menciones a "NOM 004, 024" en toda la plataforma.

Working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Reference directory: c:\Users\Jose\OneDrive\Desktop\ache-swift
Integrity mode: development

## Requirements

### R1. Interfaz de Historia Clínica en Hoja Continua sobre Fondo Blanco (Estilo Ache-Swift)
Reemplazar la interfaz fragmentada y confusa actual de Historia Clínica por un lienzo de documento médico continuo (estilo Google Docs / hoja clínica médica limpia) sobre fondo blanco con márgenes confortables y lectura descansada. La navegación entre los apartados médicos (Ficha de identificación, Antecedentes heredo-familiares y no patológicos, Padecimiento actual, Interrogatorio por aparatos y sistemas, Exploración física / Signos vitales, Diagnóstico CIE-10 y Plan de tratamiento) debe fluir de forma natural e ininterrumpida sin sobrecargar la pantalla con controles innecesarios.

### R2. Barra de Herramientas de Edición Médica Contextual
Implementar una barra de herramientas de redacción limpia y ágil (formato de texto: negrita, cursiva, viñetas/listas numéricas, títulos de sección, deshacer/rehacer) y botones de inserción rápida para elementos clínicos clave (atajo de signos vitales, buscador/selector de CIE-10, plantillas de exploración física normal y tabla de medicamentos recetados).

### R3. Eliminación Global de Siglas y Menciones "NOM 004, 024"
Realizar una auditoría completa en todo el código (`src/`) y eliminar cualquier texto, badge, subtítulo, tooltip o pie de página que justifique o mencione explícitamente "NOM 004", "NOM 024", "apego a la NOM" o variantes similares (incluyendo la pantalla de inicio de sesión, modales de expediente, encabezados de pestañas y pie de página general). La aplicación debe conservar su rigor médico y estructura de datos sin exponer estas etiquetas normativas redundantes al usuario.

### R4. Calidad, Estabilidad y Persistencia de Datos
Garantizar la máxima robustez en la sección de HC:
- Guardado automático y manual con retroalimentación visual clara.
- Compatibilidad absoluta con el modelo de datos de Firebase/Firestore de MediSwift.
- Integración fluida con el visor/impresión de documentos médicos y sincronización con el historial del paciente.

## Acceptance Criteria

### Experiencia Visual y Redacción en HC
- [ ] La Historia Clínica se visualiza como una hoja clínica blanca continua, limpia y centrada, con tipografía y jerarquía médica legibles.
- [ ] La barra de herramientas contextual permite formatear texto e insertar bloques clínicos sin trabas ni saltos bruscos en el scroll.
- [ ] El llenado de la consulta resulta rápido, fluido y agradable, idéntico a la simplicidad de Ache-Swift.

### Limpieza de Textos Normativos
- [ ] Cero apariciones visibles de "NOM 004", "NOM 024" o leyendas afines en el código de vistas y componentes de usuario (`src/`).
- [ ] La pantalla de Login (`LoginScreen`), el Header, el Footer general y los modales de pacientes lucen limpios y profesionales sin dichas menciones.

### Verificación Técnica y Calidad
- [ ] `npm run build` compila con 0 errores de TypeScript y empaqueta exitosamente con Vite.
- [ ] Las notas de Historia Clínica se crean, editan, guardan y recargan desde la base de datos sin pérdida de información ni advertencias en consola.
