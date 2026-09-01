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
- [ ] La compilación con 
pm run build y 	sc -b finaliza con 0 errores.
