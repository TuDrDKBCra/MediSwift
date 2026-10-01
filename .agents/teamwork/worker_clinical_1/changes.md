# Registro Detallado de Modificaciones (worker_clinical_1)

**Agente**: `worker_clinical_1`  
**Rol**: Implementador / QA Clínico y Operativo  
**Fecha**: 2026-10-01  
**Repositorio**: `MedicaCiudad`

---

## 1. Reparaciones Asignadas y Archivos Modificados

### 1. `src/components/layout/UrgenciasWorkspace.tsx`
- **Código Rojo (Pánico)**: Se corrigió el flujo de navegación de emergencia en `onCodeRed`. Dado que `onSavePatient(p)` devuelve `Promise<void>`, la condición previa `typeof res === 'string'` siempre evaluaba a `false`. Ahora se invoca directamente `onSelectPatient(newId)` inmediatamente tras guardar, garantizando que el expediente del paciente en código rojo se abra de inmediato en el entorno clínico.
- **Riel de Herramientas Rápidas (`PatientQuickToolsRail`)**: Se pasaron las propiedades `collapsed={isRailCollapsed}` y `onToggleCollapsed={handleToggleRail}` en la vista de escritorio (alrededor de la línea 340), permitiendo que el botón de chevron colapse y expanda el riel correctamente.

### 2. `src/components/census/HospitalBedMap.tsx`
- **Cálculo de Estancia (`computeHoursOfStay`)**: Se robusteció la función contra cadenas de fecha en formato ISO (`2026-10-01T...`) u otros formatos válidos usando `const directDate = new Date(fechaIngreso)`. Si es válida, se utiliza directamente; de lo contrario, se mantiene el fallback de división por `/` o `-`. Se agregaron salvaguardas para que nunca retorne `NaN` ni renderice `"NaNh estancia"`.

### 3. `src/components/ReceptionModal.tsx`
- **Cumplimiento GEMINI.md Mandamiento 2**: En la línea 829, se sustituyó la etiqueta `"Paciente hospitalizado"` por la redacción obligatoria canónica: `"Se quedará hospitalizado"`.

### 4. `src/components/layout/TriageDashboard.tsx`
- **Eliminación de Scrollbar Doble**: Se retiró la clase `overflow-y-auto` del contenedor raíz `div` de `TriageDashboard`, delegando el scroll unificado al `<main>` del `UrgenciasWorkspace`.
- **Clases Seguras de Tailwind**: En `TRIAGE_LEVELS`, se definió explícitamente la propiedad `border` (`border-red-200 dark:border-red-800`, etc.) y se reemplazó la concatenación dinámica `border-${config.color.split('-')[1]}-200` por `${config.border}`, evitando la purga en modo JIT de Tailwind.

### 5. `src/components/agenda/AgendaCalendar.tsx`
- **Responsividad en Móviles**: Se incorporó el estado `isMobile` con listener de redimensionamiento de ventana (< 640px) y se adaptó `headerToolbar` para desplegar una disposición compacta de botones (`left: 'prev,next'`, `center: 'title'`, `right: 'today,dayGridMonth,timeGridDay'`) en pantallas móviles, evitando desbordamientos horizontales y encimado de botones.
- **Estilos y Experiencia**: Se agregaron reglas CSS con flex-wrap para la barra de herramientas en anchos pequeños y bloqueo de scroll en `document.body` al activar el modo pantalla completa.

### 6. `src/components/agenda/AgendaEventModal.tsx`
- **Validación Cronológica**: En la función `submit`, se agregó una validación estricta que verifica que `draft.end` sea cronológicamente posterior a `draft.start` (`new Date(draft.end).getTime() <= new Date(draft.start).getTime()`), mostrando el mensaje: `"La fecha y hora de fin debe ser posterior a la de inicio."`.

### 7. `src/components/RecetaTab.tsx`
- **Alineación de Encabezado**: Se removió la propiedad `sticky={true}` de `SectionLockActions` cuando se renderiza dentro de `HisPanel.actions`, evitando distorsiones visuales y espacios vacíos en la cabecera superior.

### 8. `src/views/PharmacyView.tsx` y `src/services/pharmacy/inventoryAlertEngine.ts`
- **Traducción al Español Médico**:
  - En `PharmacyView.tsx`: se tradujeron todas las etiquetas en badges, tarjetas estadísticas y botones de filtro:
    - `"Near Expiration"` → `"Próximo a caducar"`
    - `"Expiring Soon"` → `"Por caducar"`
  - En `inventoryAlertEngine.ts`: se documentó la terminología en español y se exportó el diccionario `LOT_STATUS_ES` y la función auxiliar `getLotStatusLabelEs` para interoperabilidad sin alterar los tipos canónicos de `LotStatusLabel`.

### 9. `src/views/PatientsView.tsx`
- **Navegación desde Sidebar**: Se añadió el hook `useEffect` con listener del evento de ventana `'mediswift:open-bed-census'` que actualiza el estado `viewMode` a `'camas'`, habilitando el acceso directo al censo de camas desde el menú lateral.

### 10. `src/components/clinical/HistoriaClinicaSuite.tsx`
- **Claridad de Acción**: Se renombró el botón `"Descargar Word"` a `"Imprimir Documento"` en el menú de herramientas (`consultMenuOpen`), reflejando con exactitud la ejecución de `handlePrintCurrentDocument()`.
- **Cierre por Clic Externo (AUD-05)**: Se añadió un backdrop fijo transparente para cerrar el menú desplegable al hacer clic fuera.
- **Preservación Total**: El "Modo Enfoque Clínico" (`isFullScreen`, `LetterSheetCanvas`, clases `.as-*`) se mantuvo 100% íntegro e inalterado.

### 11. `src/utils/patientSearch.ts`
- **Deduplicación de Aseguradoras**: En `uniqueInsurers()`, se utiliza la función canónica `insurerDisplayName` para normalizar las variantes antes de indexar en un mapa único, eliminando opciones duplicadas en los filtros.
- **Búsqueda Canónica**: En `applyPatientFilters()`, se agregó la comparación normalizada por `insurerDisplayName`, permitiendo que la selección de una aseguradora canónica filtre adecuadamente pacientes con variaciones en el texto.

### 12. `src/components/census/BedModals.tsx`
- **Accesibilidad**: Se agregó el atributo `aria-label="Cerrar"` a todos los botones de cierre modal (X) en `BedFormModal`, `DeleteBedModal`, `AssignPatientModal`, `TransferBedModal` y `BedStatusModal`.
