# Original User Request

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

## 2026-09-28T08:17:00Z

# Teamwork Project Prompt

> Requested team: Un equipo completo

Reconstrucción nativa desde cero del módulo de Historia Clínica (basado en el diseño original de AcheSwift) dentro del entorno React de MediSwift, eliminando por completo la dependencia del iframe actual. Además, se construirá un motor de mapeo de formatos para aseguradoras.

Working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Integrity mode: development

## Requirements

### R1. Reconstrucción Nativa y Fidelidad Visual (Adiós Iframe)
Eliminar el uso de iframe (`AcheSwiftIframe.tsx`) y reconstruir la vista del Expediente / Historia Clínica de forma 100% nativa en React. La interfaz debe simular fielmente una hoja de papel blanco (LetterSheetCanvas) con la misma tipografía, distribución y orden visual de los campos que existían en la app original independiente de AcheSwift.

### R2. Experiencia de Usuario y Comodidad (Textareas y Autollenado)
Los cuadros de captura de texto deben ser auto-expandibles (crecer verticalmente conforme se escribe) para evitar dobles barras de desplazamiento internas. Implementar un botón discreto de "Autollenado Negativo" que rellene automáticamente los campos vacíos con texto predeterminado ("negado", "sin alteraciones", "no aplica") sin sobrescribir los campos que el usuario ya haya llenado manualmente. Incluir una vista de previsualización antes de impresión.

### R3. Motor de Mapeo Dinámico para Aseguradoras (Configurable)
Desarrollar un pequeño editor o interfaz administrativa donde el usuario pueda configurar nuevos "Formatos de Informes Médicos de Aseguradoras". El sistema debe permitir mapear (vincular) qué campos de la Historia Clínica llenarán qué campos del informe de la aseguradora. Esta configuración debe guardarse en Firebase (Firestore) para no requerir cambios en el código al añadir nuevos formatos. El sistema debe sugerir mapeos inteligentemente.

## Acceptance Criteria

### Fidelidad Visual y Funcional
- [ ] No existen referencias a etiquetas `<iframe>` cargando el sistema `ache-swift-his` en las vistas principales del expediente clínico.
- [ ] Al llenar un campo largo de texto, la caja de texto se expande automáticamente hacia abajo en lugar de crear un scroll interno.
- [ ] Al presionar el botón de "autollenado", todos los inputs/textareas vacíos se llenan con la información por defecto, y los llenos se mantienen intactos.

### Mapeo de Aseguradoras
- [ ] Existe una interfaz que permite crear, editar y guardar en Firebase la configuración de un nuevo formato de informe médico.
- [ ] La interfaz permite asociar un campo destino del formato con un campo origen de la Historia Clínica.

### Estabilidad
- [ ] El código debe compilar correctamente usando `npm run build` sin emitir errores de TypeScript (`tsc -b`).

## 2026-10-01T22:53:15Z

<USER_REQUEST>
Realizar una auditoría completa (QA visual y funcional) de todos los módulos de la aplicación médica Médica Ciudad (Farmacia, Hospitalización, Agenda, Reportes, etc.) usando agentes de navegación web, identificar errores de UI/UX, repararlos en el código fuente y hacer el despliegue a producción. Utilizar un equipo muy grande de agentes para dividir el trabajo por módulos.

Working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Integrity mode: development

## Requirements

### R1. Auditoría Visual y Funcional Exhaustiva
El equipo debe usar el subagente `browser` para navegar por la versión en vivo (`https://mediswift-hospital.web.app`) como si fuera personal médico en un turno normal. Dividir la exploración por módulos (Urgencias, Farmacia, Hospitalización, Configuraciones, etc.). Identificar problemas de contraste, iconos mal colocados, superposiciones de UI, botones muertos y fallas de UX.

### R2. Reparación de Código (Bug fixing) en Local
Una vez consolidados los hallazgos, el equipo debe editar el código fuente local (React/Tailwind) para solucionar los errores visuales y lógicos encontrados. Se debe mantener el diseño minimalista, ordenado e intuitivo propio de AcheSwift.

### R3. Validación y Despliegue Seguro
Tras reparar el código, el equipo debe verificar la compilación estricta usando `npx tsc -b`. Si todo es correcto, crear los commits correspondientes y ejecutar el comando final de despliegue a Firebase Hosting (`npm run build && firebase deploy --only hosting`).

## Acceptance Criteria

### Verificación de Auditoría
- [ ] Se genera un reporte centralizado enumerando cada módulo visitado, las observaciones precisas encontradas y enlaces a capturas de pantalla si es posible.

### Verificación de Reparación
- [ ] El código TypeScript compila 100% sin errores ni advertencias de tipado después de aplicar las correcciones.
- [ ] Ningún cambio de diseño rompe el "Modo Enfoque Clínico" implementado recientemente en el expediente.
</USER_REQUEST>
