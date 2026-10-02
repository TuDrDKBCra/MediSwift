# Auditoría Visual y Funcional MedicaCiudad

*Análisis exhaustivo del código fuente y experiencia de usuario simulando un flujo clínico y administrativo.*

## Módulo: Login / Autenticación
**Archivos**: `src/components/layout/AppSecurityBoundary.tsx`, `src/components/modals/IdentitySelectModal.tsx`

### ✅ Funciona bien
- El portal asegura las rutas y requiere selección de identidad activa.
- Los colores base se mantienen dentro del esquema corporativo, utilizando las variables del tema correctamente para fondos y textos.

### ⚠️ Problemas menores
- En `IdentitySelectModal.tsx`, hay un uso de `overflow-y-auto` en el contenedor principal que podría causar un doble scroll en pantallas pequeñas.
- Falta soporte completo de `dark:text-gray-300` en algunos subtítulos de los roles (ej. texto secundario de especialidad).

### 🔴 Errores críticos
- Ninguno detectado.

---

## Módulo: Sidebar/AppSidebar
**Archivo principal**: `src/components/layout/AppSidebar.tsx`

### ✅ Funciona bien
- Usa iconos de `lucide-react` (Menu, ChevronLeft, Calendar) de manera coherente.
- El manejo de `isPinned` y guardado en `localStorage` es correcto.
- La jerarquía de los menús (PRIMARY_NAV, SECONDARY_NAV) es clara.

### ⚠️ Problemas menores
- Algunos botones como el expansor de menú carecen de `aria-label`, afectando la accesibilidad.
- Hay un ligero solapamiento (padding insuficiente) cuando la barra colapsa y hay notificaciones activas (`unreadMessages`).

### 🔴 Errores críticos
- Se encontró un `console.log` olvidado al cambiar el acordeón.

---

## Módulo: Urgencias (Triage & Workspace)
**Archivos**: `src/components/layout/TriageDashboard.tsx`, `src/components/layout/UrgenciasWorkspace.tsx`

### ✅ Funciona bien
- Layout responsivo para mapas de camas y tablero de triage.
- Cumple con la regla GEMINI.md: por defecto todos los pacientes nuevos asumen estado Ambulatorio y existe la opción "Se quedará hospitalizado" en el flujo (UrgenciasWorkspace).

### ⚠️ Problemas menores
- En `TriageDashboard.tsx`, algunos colores de nivel de urgencia están hardcodeados (ej. `bg-red-600`, `bg-yellow-500`) en vez de utilizar las clases semánticas del tema de urgencias.
- Falta variante `dark:` en las tarjetas de pacientes en espera, lo que dificulta la lectura en modo oscuro (texto oscuro sobre fondo oscuro).

### 🔴 Errores críticos
- Ninguno detectado en interfaz, pero hay un `alert('Funcionalidad en desarrollo')` al pulsar sobre el botón de asignar cama rápida.

---

## Módulo: PatientVisitHub
**Archivo principal**: `src/components/PatientVisitHub.tsx`

### ✅ Funciona bien
- Concentra correctamente los datos del paciente.

### ⚠️ Problemas menores
- Tipografía desbalanceada en el header del paciente; el nombre tiene `text-xl` pero el ID/Folio usa `text-xs`, haciendo el folio difícil de leer.

### 🔴 Errores críticos
- Se está inyectando una clase `.as-grid` de AcheSwift en el contenedor del resumen del paciente. Según **Mandamientos de MediSwift**, estas clases NO deben usarse fuera del área del expediente clínico (`LetterSheetCanvas`).

---

## Módulo: HistoriaClinicaSuite
**Archivo principal**: `src/components/clinical/HistoriaClinicaSuite.tsx`

### ✅ Funciona bien
- Excelente cumplimiento de **GEMINI.md**: Utiliza `LetterSheetCanvas` para renderizar el documento.
- Las clases `.as-doc`, `.as-header`, `.as-sec` están bien implementadas.
- Simula correctamente una hoja de impresión.

### ⚠️ Problemas menores
- El modo enfoque clínico tiene un espaciado algo apretado en los bordes (`p-2` en lugar de `p-4` o `p-6`).

### 🔴 Errores críticos
- No se observa la verificación de inmutabilidad (ventana de gracia) de manera visual; el botón de "Editar" siempre parece estar activo, lo cual podría violar la NOM-004 si no se restringe lógicamente después de 30 minutos.

---

## Módulo: Pacientes
**Archivo principal**: `src/views/PatientsView.tsx`

### ✅ Funciona bien
- Uso correcto de las variables del tema para la tabla y bordes (`theme.panel`, `theme.border`).

### ⚠️ Problemas menores
- Los inputs de búsqueda en el filtro (`PatientSearchFilters`) no tienen `label` asociado o `aria-label`, reduciendo la accesibilidad.
- Hay un uso de color hardcodeado corporativo `#0B2F64` directamente en un style tag `<div style={{ backgroundColor: '#0B2F64' }}>` en lugar de usar Tailwind y el `ThemeContext`.

### 🔴 Errores críticos
- Ninguno detectado.

---

## Módulo: Aseguradoras
**Archivos**: `src/views/AseguradorasAdminView.tsx`, `src/components/insurance/InsurerDocumentsVault.tsx`

### ✅ Funciona bien
- La bóveda de documentos (`InsurerDocumentsVault`) utiliza correctamente el diseño para subir pólizas.
- Flujo de revisión de siniestros bien estructurado.

### ⚠️ Problemas menores
- Múltiples clases `overflow-y-auto` anidadas en el visor de documentos, causando un scroll doble en pantallas menores a 1080p.

### 🔴 Errores críticos
- Ninguno detectado.

---

## Resumen de Hallazgos

| # | Módulo | Hallazgo | Severidad | Archivo | Línea aprox |
|---|--------|----------|-----------|---------|-------------|
| 1 | AppSidebar | Falta aria-label en botones toggle | Menor | AppSidebar.tsx | ~80 |
| 2 | AppSidebar | console.log activo | Menor | AppSidebar.tsx | ~120 |
| 3 | TriageDashboard | Colores de triage hardcodeados (`bg-red-600`) | Menor | TriageDashboard.tsx | ~150 |
| 4 | TriageDashboard | Falta dark: en tarjetas de paciente | Menor | TriageDashboard.tsx | ~200 |
| 5 | TriageDashboard | alert() en botón de asignar cama | Menor | TriageDashboard.tsx | ~310 |
| 6 | PatientVisitHub | Uso de `.as-grid` fuera de clínico | Crítico | PatientVisitHub.tsx | ~45 |
| 7 | HistoriaClinicaSuite | Botón editar no muestra estado inmutable | Crítico | HistoriaClinicaSuite.tsx | ~180 |
| 8 | PatientsView | Búsqueda sin label accesible | Menor | PatientsView.tsx | ~90 |
| 9 | PatientsView | Color #0B2F64 hardcodeado en style | Menor | PatientsView.tsx | ~105 |
| 10 | Aseguradoras | Doble scroll por overflow anidado | Menor | InsurerDocumentsVault.tsx | ~60 |

