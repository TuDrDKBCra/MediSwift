# Reporte de Auditoría de QA Visual y Funcional
**Auditor**: `explorer_audit_2`  
**Fecha**: 2026-10-01  
**Módulos Evaluados**: Hospitalización (Mapa de camas, asignaciones, estados), Pacientes / Admisión (Censo, registro, búsqueda, GEMINI.md Regla 2), y Expediente Clínico (Historia Clínica nativa, Notas NOM-004/NOM-024, LetterSheetCanvas, clases `.as-*`, Modo Enfoque Clínico).  
**Entorno de Pruebas**: Live Web App (`https://mediswift-hospital.web.app`), DevTools UI Testing, Inspección de código fuente y TypeScript (`tsc -b`).

---

## 1. Resumen Ejecutivo

Se completó una auditoría exhaustiva, funcional y visual de los módulos asignados. La compilación estricta de TypeScript (`npx tsc -b`) pasa sin ningún error (0 errores). El flujo general de la aplicación es fluido, la presentación de documentos clínicos respeta los estándares visuales de impresión AcheSwift y el Modo Enfoque Clínico opera de forma robusta.

No obstante, se identificaron **8 hallazgos específicos** (2 de severidad Alta, 3 de severidad Media, 3 de severidad Baja), destacando una infracción directa al Mandamiento 2 de `GEMINI.md` en la redacción de la opción de hospitalización en el modal de admisión y un enlace roto entre la barra lateral y el censo de camas.

| ID | Módulo | Severidad | Descripción del Hallazgo |
|---|---|---|---|
| **AUD-01** | Admisión / Pacientes | **Alta** | Incumplimiento de `GEMINI.md` Regla 2: texto dice "Paciente hospitalizado" en vez de **"Se quedará hospitalizado"** |
| **AUD-02** | Navegación / Camas | **Alta** | Evento huérfano / Enlace roto en Sidebar: clic en "Censo Activo de Camas" no activa la vista de camas en `PatientsView` |
| **AUD-03** | Expediente Clínico | **Media** | Botón de colapso en barra rápida (`PatientQuickToolsRail`) huérfano en vista desktop |
| **AUD-04** | Expediente Clínico | **Media** | Botón engañoso "Descargar Word" en `HistoriaClinicaSuite`: dispara impresión del navegador, no descarga .docx |
| **AUD-05** | Expediente Clínico | **Baja** | Dropdown "Herramientas" en `HistoriaClinicaSuite` no se cierra al hacer clic fuera (falta backdrop/outside click) |
| **AUD-06** | Pacientes / Directorio | **Media** | Opciones duplicadas en selector de aseguradoras en filtros de búsqueda (`PatientSearchFilters`) |
| **AUD-07** | Hospitalización / Camas | **Baja** | Botones de cierre (X) en modales de camas sin atributo `aria-label="Cerrar"` |
| **AUD-08** | Limpieza de Código | **Baja** | Archivos temporales de refactorización (`tratamientoPlan*.txt`) presentes en `src/components/clinical/` |

---

## 2. Detalle de Hallazgos y Propuestas de Solución

### AUD-01: Incumplimiento de Regla 2 de `GEMINI.md` en Modal de Registro de Admisión
- **Severidad**: Alta (Violación de Regla de Proyecto / Mandamiento Global)
- **Archivo**: `src/components/ReceptionModal.tsx`, líneas 821–836.
- **Evidencia**:
  En `src/components/ReceptionModal.tsx`:
  ```tsx
  826: <label className="flex items-center gap-2 cursor-pointer select-none">
  827:   <input ... checked={formData.hospitalizado} />
  828:   <span className={`text-xs font-semibold ${formData.hospitalizado ? 'text-amber-400' : 'text-slate-400'}`}>
  829:     Paciente hospitalizado
  830:   </span>
  831: </label>
  ```
  La regla 2 de `GEMINI.md` estipula explícitamente:
  > *"Por defecto, todos los pacientes y expedientes heredados son de tipo Ambulatorio (esAmbulatorio: true, estado: 'Ambulatorio'). La interfaz NUNCA debe preguntar si es ambulatorio, sino usar la opción inversa: **'Se quedará hospitalizado'**."*
  
  Aunque el valor por defecto en el estado es `hospitalizado: false` (ambulatorio), la etiqueta visible dice `"Paciente hospitalizado"`, violando el requerimiento normativo del sistema.
- **Impacto**: Falta de consistencia con las especificaciones institucionales del expediente y manual de interfaz.
- **Propuesta de Solución**:
  Cambiar la línea 829 en `src/components/ReceptionModal.tsx` por:
  ```tsx
  <span className={`text-xs font-semibold ${formData.hospitalizado ? 'text-amber-400' : 'text-slate-400'}`}>
    Se quedará hospitalizado
  </span>
  ```

---

### AUD-02: Evento Desconectado / Enlace Roto en Sidebar para "Censo Activo de Camas"
- **Severidad**: Alta (Navegación / Flujo de Usuario Roto)
- **Archivos**:
  - `src/components/layout/AppSidebar.tsx`, líneas 151–158
  - `src/views/PatientsView.tsx`, líneas 75–127
- **Evidencia**:
  En `AppSidebar.tsx`:
  ```tsx
  152: {
  153:   id: 'pacientes-camas',
  154:   label: 'Censo Activo de Camas',
  155:   onClick: () => { onSelectView?.('pacientes'); window.dispatchEvent(new CustomEvent('mediswift:open-bed-census')); },
  156:   color: 'from-sky-500 to-indigo-600',
  157:   badge: 'Admisión'
  158: }
  ```
  Al hacer clic en este enlace del menú, se cambia la vista a `'pacientes'` y se emite el evento global `mediswift:open-bed-census`. Sin embargo, en `PatientsView.tsx`, `viewMode` se inicializa como:
  ```tsx
  const [viewMode, setViewMode] = useState<'directorio' | 'urgencias' | 'camas' | 'hospitalizacion'>('directorio');
  ```
  `PatientsView.tsx` escucha eventos como `mediswift:open-patient-intake` y `mediswift:open-quick-triage`, pero **carece por completo** de un `useEffect` que escuche `mediswift:open-bed-census`. En consecuencia, al pulsar "Censo Activo de Camas", el usuario es llevado a la vista de pacientes pero permanece en el directorio general, sin abrir la pestaña de censo de camas.
- **Impacto**: La opción del menú lateral no cumple su función esperada.
- **Propuesta de Solución**:
  En `src/views/PatientsView.tsx`, agregar el listener en el bloque de inicialización de eventos:
  ```tsx
  useEffect(() => {
    const handleOpenBedCensus = () => {
      setViewMode('camas');
    };
    window.addEventListener('mediswift:open-bed-census', handleOpenBedCensus);
    return () => {
      window.removeEventListener('mediswift:open-bed-census', handleOpenBedCensus);
    };
  }, []);
  ```

---

### AUD-03: Botón de Colapso Huérfano en Barra Rápida (`PatientQuickToolsRail`) en Desktop
- **Severidad**: Media (Interacción de UI Inactiva)
- **Archivos**:
  - `src/components/layout/UrgenciasWorkspace.tsx`, líneas 111–136 y 340–349
  - `src/components/layout/PatientQuickToolsRail.tsx`, líneas 45–58 y 205–213
- **Evidencia**:
  En `PatientQuickToolsRail.tsx`:
  ```tsx
  205: <button
  206:   type="button"
  207:   onClick={onToggleCollapsed}
  208:   aria-label={collapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
  ...
  ```
  En `UrgenciasWorkspace.tsx`, se definen el estado y manejador:
  ```tsx
  const [isRailCollapsed, setIsRailCollapsed] = useState(false);
  const handleToggleRail = useCallback(() => setIsRailCollapsed((prev) => !prev), []);
  ```
  Sin embargo, en la línea 340, al instanciar el componente para la vista de escritorio:
  ```tsx
  <PatientQuickToolsRail
    patient={patient}
    onClose={handleClose}
    ...
    // FALTAN: collapsed y onToggleCollapsed
  />
  ```
  Al no suministrarse `onToggleCollapsed`, al hacer clic en el botón de chevron (colapsar/expandir) en la esquina superior del riel, se llama a `undefined` y la barra no se colapsa.
- **Impacto**: Un control visible e interactivo en la pantalla no produce ningún efecto.
- **Propuesta de Solución**:
  En `src/components/layout/UrgenciasWorkspace.tsx` (alrededor de la línea 340), pasar las props:
  ```tsx
  <PatientQuickToolsRail
    patient={patient}
    collapsed={isRailCollapsed}
    onToggleCollapsed={handleToggleRail}
    onClose={handleClose}
    ...
  />
  ```

---

### AUD-04: Botón Engañoso "Descargar Word" en Menú de Herramientas de Historia Clínica
- **Severidad**: Media (Usabilidad / Expectativa del Usuario)
- **Archivo**: `src/components/clinical/HistoriaClinicaSuite.tsx`, líneas 1648–1658
- **Evidencia**:
  Dentro del menú desplegable `consultMenuOpen`:
  ```tsx
  1648: <button
  1649:   type="button"
  1650:   onClick={() => {
  1651:     setConsultMenuOpen(false);
  1652:     handlePrintCurrentDocument();
  1653:   }}
  1654:   className="w-full text-left px-3 py-2 text-xs ... flex items-center gap-2"
  1655: >
  1656:   <FileText className="w-3.5 h-3.5 text-blue-500" />
  1657:   Descargar Word
  1658: </button>
  ```
  Al presionar este botón, no se invoca ninguna rutina de generación DOCX (como `docx` o descarga binaria), sino que invoca `handlePrintCurrentDocument()`, que abre la ventana de impresión del navegador (`window.print()`).
- **Impacto**: Confusión en el personal médico que espera un archivo editable `.docx` y recibe la vista previa de impresión física/PDF del navegador.
- **Propuesta de Solución**:
  Renombrar la etiqueta del botón a `"Imprimir Documento"` o `"Imprimir / PDF"` y ajustar el icono si corresponde.

---

### AUD-05: Menú "Herramientas" en Historia Clínica no se Cierra al Hacer Clic Fuera
- **Severidad**: Baja (Pulido de Interfaz)
- **Archivo**: `src/components/clinical/HistoriaClinicaSuite.tsx`, líneas 1585–1660
- **Evidencia**:
  El dropdown de "Herramientas" (`consultMenuOpen`) se despliega mediante posición absoluta:
  ```tsx
  {consultMenuOpen && (
    <div className={`absolute right-0 top-full mt-1 w-52 rounded-xl shadow-2xl border py-1.5 z-30 ${theme.panel} ${theme.border}`}>
  ```
  No cuenta con un elemento backdrop (`<div className="fixed inset-0 z-20" onClick={() => setConsultMenuOpen(false)} />`) ni con un listener `mousedown` sobre el documento.
- **Impacto**: El menú permanece abierto sobre el texto del documento clínico hasta que el usuario hace clic nuevamente de forma deliberada en el botón de origen.
- **Propuesta de Solución**:
  Insertar un backdrop transparente cuando `consultMenuOpen` sea `true`, o emplear un hook de click-outside.

---

### AUD-06: Duplicados en Selector de Aseguradoras en Filtros de Pacientes
- **Severidad**: Media (Calidad Visual y Filtrado)
- **Archivos**:
  - `src/utils/patientSearch.ts`, líneas 58–64
  - `src/components/patients/PatientSearchFilters.tsx`, líneas 70–84
- **Evidencia**:
  En `patientSearch.ts`:
  ```tsx
  export function uniqueInsurers(patients: Patient[]): string[] {
    const s = new Set<string>();
    for (const p of patients) {
      if (p.aseguradora) s.add(p.aseguradora);
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }
  ```
  En la base de datos de pacientes de demostración existen entradas heterogéneas como `'chubb'` y `'CHUBB Seguros'`, `'qualitas'` y `'Quálitas'`. `uniqueInsurers` agrega las cadenas en crudo al `Set`. Posteriormente, en `PatientSearchFilters.tsx`:
  ```tsx
  {uniqueInsurers(patients).map((a) => (
    <option key={a} value={a}>
      {insurerDisplayName(a)}
    </option>
  ))}
  ```
  Al renderizar con `insurerDisplayName(a)`, ambas claves mapean al mismo nombre visible, provocando que en el dropdown aparezcan opciones idénticas repetidas ("CHUBB Seguros", "Consultas privadas", "Quálitas").
- **Impacto**: Confusión en el usuario al ver múltiples opciones con el mismo nombre y filtrado fragmentado.
- **Propuesta de Solución**:
  Normalizar las aseguradoras por su nombre canónico o clave normalizada antes de armar el `Set` de opciones.

---

### AUD-07: Falta de `aria-label="Cerrar"` en Botones de Cierre de Modales de Hospitalización
- **Severidad**: Baja (Accesibilidad Web / WCAG)
- **Archivo**: `src/components/census/BedModals.tsx`
- **Evidencia**:
  En los modales `AssignPatientModal` (línea 514), `DeleteBedModal` (línea 380), `TransferBedModal` (línea 686) y `BedStatusModal` (línea 840), el botón de la esquina superior derecha contiene únicamente el icono `<X className="w-5 h-5" />`:
  ```tsx
  <button
    onClick={onClose}
    className="text-slate-400 hover:text-white transition-colors"
  >
    <X className="w-5 h-5" />
  </button>
  ```
- **Impacto**: Los lectores de pantalla anuncian un elemento interactivo sin nombre accesible.
- **Propuesta de Solución**:
  Añadir `aria-label="Cerrar modal"` o `aria-label="Cerrar"` a los botones correspondientes.

---

### AUD-08: Residuos de Refactorización en Directorio de Componentes Clínicos
- **Severidad**: Baja (Higiene de Repositorio)
- **Archivos**:
  - `src/components/clinical/tratamientoPlanReplacement.txt`
  - `src/components/clinical/tratamientoPlanTarget.txt`
- **Evidencia**:
  Existen dos archivos `.txt` residuales en la carpeta `src/components/clinical/` provenientes de una sustitución anterior de código de plan de tratamiento.
- **Impacto**: Basura en el repositorio que no forma parte del bundle de la aplicación.
- **Propuesta de Solución**:
  Eliminar los archivos `.txt` del árbol de fuentes.

---

## 3. Verificación de Áreas Críticas Conformes

Durante la auditoría también se verificaron satisfactoriamente los siguientes aspectos clave:

1. **Modo Enfoque Clínico**:
   - En `src/components/layout/UrgenciasWorkspace.tsx`, la condición `hcFocus = activeTab === 'nota'` oculta limpiamente el sidebar y comprime el riel lateral para maximizar el área de trabajo del médico, estableciendo el contenedor principal en `overflow-hidden p-0`.
   - En `src/components/clinical/HistoriaClinicaSuite.tsx`, el botón de pantalla completa (`isFullScreen`) expande el documento con `fixed inset-0 z-50 p-2 sm:p-3 overflow-hidden ${theme.bg}`, proporcionando una experiencia inmersiva libre de distracciones.

2. **LetterSheetCanvas y Estilos AcheSwift**:
   - `LetterSheetCanvas.tsx` mantiene una fidelidad total a la hoja carta (816px de ancho, relación 1:1.414, fondo blanco `#FFFFFF`, sombra de impresión y márgenes interactivos en milímetros).
   - Los documentos oficiales usan las clases nativas `.as-doc`, `.as-header`, `.as-sec`, `.as-grid`, `.as-field`, `.as-val`, mientras que la interfaz externa circundante hace uso estricto de variables de tema Tailwind (`theme.panel`, `theme.text`, `theme.border`, etc.), cumpliendo con el Mandamiento 1 de `GEMINI.md`.

3. **Mapa de Camas y Hospitalización**:
   - `HospitalBedMap.tsx` gestiona con precisión los estados de cama: `disponible`, `ocupada`, `mantenimiento`, `limpieza`, `reservada`.
   - Modales de asignación, transferencia de cama y cambio de estatus funcionan con validaciones consistentes de fecha, hora y confirmación de liberación de cama previa.

---

## 4. Conclusión

El sistema se encuentra en un estado funcional avanzado y visualmente coherente con los lineamientos de MediSwift y AcheSwift. Resolver los 8 hallazgos documentados (en particular AUD-01 y AUD-02) elevará la fidelidad del sistema al 100% de cumplimiento con los requerimientos normativos y de navegación.
