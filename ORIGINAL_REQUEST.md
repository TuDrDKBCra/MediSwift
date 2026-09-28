# Original User Request

## 2026-08-23T23:39:51-07:00

# Teamwork Project Prompt — Final

> Status: Launched
> Goal: Craft prompt → get user approval → delegate to teamwork_preview
> Requested team: Full team

Build an interactive, multi-device UI/UX overhaul and create a standalone, highly customizable, responsive design system showcase HTML app (`public/ui-design-studio.html`) featuring all curated open-source healthcare & enterprise UI templates (Google Material 3, Shadcn/Radix, Apple Health HIG, High-Contrast Clinical Dark, Nordic Slate), an interactive device simulator (Desktop, Tablet, Mobile), live clickable target accessibility audits, and an in-browser theme customizer with one-click export for Medi-Swift.

Working directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Integrity mode: demo

## Requirements

### R1. Responsive Optimization & Clickable Target Sizing (Desktop, Tablet, Mobile)
- Adapt clickable controls, buttons, toolbars, modal action footers, triage priority badges, and clinical input fields across the entire Medi-Swift ecosystem.
- Enforce WCAG 2.2 touch-target compliance (minimum 44×44px hit areas on mobile and tablet touchscreens, with streamlined density on desktop).
- Prevent horizontal overflows, text wrapping glitches, and crowded navigation drawers on smaller screens.

### R2. Standalone Interactive UI Design Studio (`public/ui-design-studio.html`)
Create an independent, responsive single-page web app with:
- **Interactive Multi-Device Simulator:** Real-time viewport switching (Desktop 1920/1440px, Tablet iPad Pro/Air 1024/768px, Mobile iPhone 15/Android 390/412px, plus free custom drag-resizing).
- **All Curated Open-Source UI Templates:**
  1. *Google Material Design 3 (Clinical Flow):* Elevated cards, dynamic tonal palettes, expressive FABs, accessible pill chips.
  2. *Shadcn UI / Radix Clean:* High-precision minimalist slate borders, elegant mono/sans typography, sleek badges, crisp contrast.
  3. *Apple Health HIG (Cupertino Clean):* Smooth glassmorphism, rounded corners, soft vibrant status cards, iconic SF-style iconography.
  4. *High-Contrast Dark Mode (Nocturnal Guard Shift):* Pure deep backgrounds, high-lumen neon accents, glare-free readability for emergency shifts.
  5. *Nordic Slate & Tailwind Medical:* Balanced modern enterprise aesthetics, neutral cool grays, clear tabular data density.
- **Deep Live Customizer Controls:**
  - Color palette switcher (Teal Medical, Ocean Blue, Emerald Health, Amethyst, Crimson Urgent, Amber Warm).
  - Corner radius slider (Sharp 0px, Clean 6px, Rounded 12px, Organic 20px, Pill).
  - Density mode toggle (Compact for fast clinical data vs. Comfortable for touch tablets).
  - Typography options (Inter, System UI, Outfit, Montserrat, JetBrains Mono for clinical numbers).
- **Live Interactive Component Sandbox:**
  - Real clickable hospital components (Triage emergency banner, Patient header, Vital signs recorder, Prescription drug selector, Insurance pre-flight check, Action modals).
- **One-Click Theme Exporter:** Generates ready-to-use CSS/Tailwind configuration code that can be copied or downloaded to apply the selected design directly into Medi-Swift.

### R3. Deployment & Self-Contained Integrity
- Deploy the standalone HTML app to Firebase Hosting at `https://mediswift-hospital.web.app/ui-design-studio.html`.
- Ensure it runs standalone with zero external build breakages, self-contained styles, and responsive layout across any modern browser.

## Acceptance Criteria

### Standalone Showcase Deliverable
- [ ] File `public/ui-design-studio.html` exists, is fully functional, and is deployed to Firebase Hosting.
- [ ] Includes all 5 open-source visual styles with instant 1-click theme switching.
- [ ] Features a functional multi-device preview frame with Desktop, Tablet, and Mobile presets.
- [ ] Features real-time sliders and selectors for colors, corner radius, density, and typography.
- [ ] Includes clickable mock components simulating key Medi-Swift workflows.
- [ ] Generates an exportable Theme Config JSON/CSS snippet.
- [ ] Clean build: `npm run build` and `node scripts/test-e2e-suite.mjs` (52/52 passing).

## Follow-up — 2026-08-24T15:46:20Z

<USER_REQUEST>
Optimizar y depurar la aplicación Ache-Swift eliminando archivos obsoletos/redundantes para acelerar su fluidez, e integrar una sincronización directa en tiempo real de expedientes e historias clínicas con la infraestructura Firestore/Cloud Storage de MediSwift.

Working directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Integrity mode: development

## Requirements

### R1. Depuración y Optimización de Rendimiento de Ache-Swift
Limpiar archivos innecesarios o duplicados, optimizar el empaquetado y la ejecución en memoria, eliminando cuellos de botella para que la aplicación responda de manera instantánea y fluida.

### R2. Sincronización Directa en Tiempo Real con MediSwift
Implementar la vinculación y persistencia directa de expedientes, notas e historias clínicas de Ache-Swift hacia el almacenamiento centralizado de MediSwift (colecciones Firestore `/patients` y Cloud Storage), asegurando coherencia de esquemas y actualización inmediata.

### R3. Integridad y Trazabilidad de Datos Clínicos
Garantizar que la sincronización no genere pérdidas de datos, conflictos de versiones ni duplicaciones, preservando la estructura clínica (signos vitales, antecedentes, diagnósticos CIE-10 y notas médicas).

## Acceptance Criteria

### Optimización y Fluidez
- [ ] Eliminación de archivos temporales/obsoletos y reducción del tiempo de respuesta en Ache-Swift.
- [ ] Cero bloqueos de interfaz durante la carga o navegación de historias clínicas.

### Sincronización y Persistencia
- [ ] Las historias clínicas y expedientes creados o editados en Ache-Swift se reflejan y persisten correctamente en la base de datos de MediSwift.
- [ ] Verificación programática de lectura y escritura correcta en Firestore sin errores de formato ni permisos.
- [ ] Conservación íntegra de todos los campos clínicos clave y compatibilidad con el visor de pacientes de MediSwift.

</USER_REQUEST>

## Follow-up — 2026-08-25T06:57:35Z

<USER_REQUEST>
# Teamwork Project Prompt — Final

> Status: Launched
> Goal: Craft prompt → get user approval → delegate to teamwork_preview
> Requested team: Full team

Implement dynamic multi-role Hospital Bed Management, Staff Subaccount Administration (CRUD) in Account Settings, and an advanced physician-centered clinical UI/UX overhaul following international EMR standards (NHS/Epic/Cerner inspired layout with Google Material 3 design).

Working directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Integrity mode: development

## Requirements

### R1. Dynamic Hospital Bed Management (All-Role Access)
- Transform static hospital areas and beds (`HospitalBedMap.tsx`) into a fully dynamic, reactive Bed Management system backed by persistent storage (`BedContext` / Firestore + local sync).
- Allow reception, nursing, medical doctors, coordinators, and directors to:
  - Add, edit, rename, move, and remove hospital beds and stretchers across all clinical areas (Urgencias, Choque, Observación Adultos/Pediatría, Hospitalización, Terapia Intensiva).
  - Assign and reassign patients to beds dynamically with visual occupancy badges, timers, and triage severity indicators.
  - Modify room, bed number, equipment status (e.g. oxygen, monitor, ventilator), and maintenance state.

### R2. Staff & Subaccount Management in Account Settings
- Provide a dedicated "Gestión de Personal y Subcuentas" panel inside `AccountSettingsModal.tsx` and user configuration.
- Enable full customization to add, edit, deactivate, and delete staff subaccounts (e.g. Betzabé, medical staff, receptionists, nursing team).
- Allow configuring full names, roles, professional licenses (Cédula Profesional), specialty, assigned clinical areas/shifts, and custom quick-switch identities.
- Sync changes instantly with identity selectors, digital signature footers on clinical notes/prescriptions, and role access permissions.

### R3. Physician Workspace & Clinical Interface Overhaul (International Standards)
- Redesign the doctor's interface (`NotaMedicaTab`, `SignosVitalesTab`, `SolicitudesTab`, `RecetaTab`, `Nom004Tab`, and patient clinical hub) based on international clinical ergonomics (Epic Systems, Cerner, NHS digital standards):
  - **Clinical Command Center:** Sticky quick-action bar with one-click SOAP note macros, emergency order triggers, and prescription templates.
  - **Ergonomic Button Layout:** Grouped primary/secondary actions with progressive disclosure to minimize cognitive load and eliminate click fatigue.
  - **Clinical Decision & Evidence Assist:** Fast CIE-10 diagnosis search, drug interaction indicators, and smart reference cards.
  - **Multi-Device Adaptability:** Optimized touch target sizes (WCAG 2.2 compliant) for tablet ward rounds and streamlined dense layouts for desktop workstations.
  - **Google Material 3 Clinical Styling:** Tonal color surfaces, clear typography hierarchy, and elevated status badges for critical patient telemetry.

## Acceptance Criteria

### Build & Integrity
- [ ] TypeScript compiles cleanly with zero errors (`npm run build`).
- [ ] All automated tests pass (`node scripts/test-e2e-suite.mjs`).

### Dynamic Bed Management
- [ ] Users with any assigned clinical/administrative role can create, edit, delete, and reassign beds in the Bed Map UI.
- [ ] Bed states, room locations, and patient assignments persist across page refreshes and sync in real time.

### Staff & Subaccounts Management
- [ ] Staff management UI is accessible within Account Settings.
- [ ] Able to add new staff members, edit existing subaccounts (including Betzabé and custom staff), and remove/deactivate users with immediate state reflection.

### Physician Interface
- [ ] Medical tabs feature the revamped ergonomic layout with sticky quick actions, improved button grouping, and clear clinical data hierarchy.
- [ ] Medical note creation, prescription ordering, and diagnostic request workflows are streamlined with zero functional regressions.

</USER_REQUEST>

## 2026-09-04T19:32:13Z

<USER_REQUEST>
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
</USER_REQUEST>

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


