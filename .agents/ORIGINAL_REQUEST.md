# Original User Request

## 2026-08-31T08:08:03Z

<USER_REQUEST>
Optimizar y garantizar la operatividad al 100% del sistema hospitalario MediSwift (MS) integrado con AcheSwift (AS), estandarizando formatos clínicos con membrete institucional idéntico a AS, reestructurando el menú  Seguros y Finanzas con recibo membretado y reorganizando las solicitudes clínicas.

Working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Integrity mode: development

## Requirements

### R1. Flujo de Autenticación, Administración y Creación de Usuarios
- Garantizar que el inicio de sesión con la cuenta de administrador funcione de inmediato (auto-bootstrap en caso de bases de datos nuevas) con persistencia local permanente.
- Asegurar que la creación, edición, asignación de roles y activación/desactivación de usuarios en el módulo de administración opere al 100% sin bloqueos ni errores de permisos de base de datos.
- Sincronizar el estado de sesión autenticada en tiempo real entre MediSwift y las ventanas/módulos de AcheSwift.

### R2. Integración y Paridad Completa de Formatos Clínicos AcheSwift en MediSwift
- Integrar y sincronizar la funcionalidad exacta de AcheSwift para Historias Clínicas (HC) con sus subtipos según el grupo de edad del paciente (pediátrico, adulto, etc.).
- Implementar la paridad de formatos para notas de evolución, notas de valoración, solicitudes de interconsulta y notas médicas.
- Incorporar en todos los formatos impresos y generadores de PDF el encabezado oficial con el logotipo de Médica de la Ciudad y el pie de página idéntico a los formatos de AcheSwift.

### R3. Reorganización de Módulos Clínicos y Solicitudes
- Reubicar los formatos de consentimiento informado para que se encuentren dentro de la sección Solicitudes, posicionándolo como la segunda opción en el selector.
- En la vista clínica del paciente, mantener exclusivamente los componentes médicos.

### R4. Módulo Seguros y Finanzas con Recibo/Nota Membretada
- Renombrar el módulo de seguros en el panel superior a Seguros y Finanzas.
- Consolidar las funciones de cobranza e informe de aseguradora dentro de esta sección.
- Añadir un panel lateral/vista a la derecha con el desglose y cálculo de precios renderizado como un recibo/nota oficial con membrete del hospital.

## Acceptance Criteria

### Autenticación y Usuarios
- [ ] El login con cuenta administradora entra sin fricción y mantiene la sesión tras recargar o reabrir el navegador.
- [ ] La creación de nuevos empleados desde el panel de usuarios registra el perfil de Firestore y permite login inmediato.

### Formatos Clínicos e Identidad Visual
- [ ] Las Historias Clínicas cargan los campos y subtipos por edad correspondientes a AcheSwift.
- [ ] Todos los formatos impresos/PDF (HC, evolución, valoración, interconsulta, consentimiento) exhiben el logo y membrete institucional de Médica de la Ciudad.

### Navegación y Seguros y Finanzas
- [ ] La pestaña de consentimiento aparece como segunda opción dentro de Solicitudes.
- [ ] La sección superior se titula Seguros y Finanzas y contiene el cálculo de precios con vista de recibo hospitalario membretado.
- [ ] La compilación de TypeScript y Vite (npm run build) pasa con 0 errores.

</USER_REQUEST>
