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

## 2026-09-18T09:22:00Z

# Teamwork Project Prompt — Final

Implement a comprehensive administrative and operational expansion for the MediSwift HIS. This involves four major pillars: 1) Billing and Insurance management, 2) A real-time public Patient Kiosk/Queue system, 3) An executive Analytics Dashboard, and 4) Advanced Pharmacy inventory with lot and expiration date tracking.

Working directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Integrity mode: benchmark

## Requirements

### R1. Billing & Insurance Management
Build an accounts receivable system for insurance claims. It must support both internal administrative tracking of pending/paid claims by insurer, and integration logic for generating real fiscal invoices (CFDI/PDF). 

### R2. Patient Kiosk & Real-time Traceability
Create a public, unauthenticated route (e.g., `/kiosco/:id`) designed for waiting room displays or mobile phones. It should allow a patient to see their current status in the queue or their room assignment without requiring a login, while ensuring no sensitive clinical data is leaked.

### R3. Executive Analytics Dashboard
Develop an administrative dashboard using a pre-built charting library (e.g., Recharts or Chart.js). It should aggregate and visualize key hospital metrics such as average wait times in Urgencias, admission rates, and medication consumption.

### R4. Pharmacy Lots & Expiration Tracking
Upgrade the pharmacy and inventory module to track specific lot numbers and expiration dates for medications. It must include an automated alert mechanism that flags items when stock drops below a minimum threshold or when a batch is within 3 months of expiration.

### R5. Controlled External APIs
For the fiscal invoice generation in R1, you must build the integration logic but route the final execution through a mock API or sandbox environment to prevent issuing real fiscal documents during development.

## Acceptance Criteria

### Verification & Testing
- [ ] Programmatic Verification (R1): A script or test function successfully simulates generating a fiscal invoice (CFDI) and updates the internal accounts receivable state to "Billed".
- [ ] Programmatic Verification (R2): The public kiosk route loads successfully in a test environment without triggering the global authentication redirect.
- [ ] Programmatic Verification (R3): Data aggregation functions successfully compute metrics from a seeded set of mock Firestore patients.
- [ ] Programmatic Verification (R4): A script creates a medication lot expiring in 15 days and verifies that the system's alert query correctly flags it as "Near Expiration".

### Quality & Constraints
- [ ] The Kiosk route must only expose public tracing data (status, queue number, room) and explicitly strip/omit all clinical notes or diagnoses.
- [ ] The Analytics Dashboard must render without crashing when provided with empty or partial datasets.
- [ ] The Pharmacy module must prevent dispatching medications from lots that are already strictly expired, unless overridden by an admin.

## 2026-09-27T23:10:04Z

# Teamwork Project Prompt

> Requested team: Un equipo completo

Mejorar y optimizar la integración de la Historia Clínica (el iframe de AcheSwift) dentro de MediSwift para lograr una interfaz de uso diario fluida, estética y profesional.

Working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Integrity mode: development

## Requirements

### R1. Integración fluida del Iframe y el UI de React
Modificar tanto la vista de React (`HistoriaClinicaSuite.tsx`, `AcheSwiftIframe.tsx`) como inyectar estilos o ajustes necesarios dentro del iframe legado (`ache-swift-his`) para que visualmente parezcan una sola aplicación. 

### R2. Limpieza Visual y Responsividad
Eliminar elementos redundantes entre el iframe y la app de React (por ejemplo: menús dobles o cabeceras duplicadas). Eliminar completamente la presencia de dobles barras de desplazamiento (scrollbars). Mejorar la responsividad para que el iframe se adapte correctamente sin desbordarse en diferentes resoluciones de pantalla.

## Acceptance Criteria

### Integración Visual y CSS
- [ ] El contenedor de React que envuelve al iframe debe manejar un único scrollbar general (o delegarlo al iframe), de modo que nunca aparezcan dos barras de desplazamiento verticales simultáneas.
- [ ] No deben existir cabeceras ni barras de navegación redundantes dentro de la vista del iframe si la interfaz de React ya las provee.
- [ ] Los estilos inyectados al iframe o los estilos en React deben asegurar que el contenido se extienda al 100% del ancho y alto disponible, comportándose de forma responsiva.

### Estabilidad del Proyecto
- [ ] El código debe compilar correctamente usando `npm run build` sin emitir errores de TypeScript (`tsc -b`).
