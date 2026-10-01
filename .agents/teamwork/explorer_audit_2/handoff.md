# Handoff Report — QA Visual & Funcional de Hospitalización, Pacientes y Expediente Clínico

**Agent**: `explorer_audit_2`  
**Parent Agent**: `orchestrator_3` (Conversation ID: `7c5b9182-b0d6-4e78-af25-53274bceba54`)  
**Date**: 2026-10-01  
**Scope**: Hospitalización (Mapa de camas, asignaciones, estados), Pacientes / Admisión (Censo, registro, búsqueda, regla GEMINI.md de "Se quedará hospitalizado" y default Ambulatorio), y Expediente Clínico (Historia Clínica nativa, Notas Médicas NOM-004/024, LetterSheetCanvas, clases `.as-*`, Modo Enfoque Clínico).

---

## 1. Observation

1. **Compilación TypeScript**:
   - Comando ejecutado: `npx tsc -b` en el directorio raíz `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`.
   - Resultado: Salida limpia, código de retorno 0. No hay errores de tipos en todo el proyecto.

2. **Verificación de GEMINI.md Regla 2 en `ReceptionModal.tsx`**:
   - Archivo `src/components/ReceptionModal.tsx`, líneas 826–831:
     ```tsx
     <label className="flex items-center gap-2 cursor-pointer select-none">
       <input type="checkbox" checked={formData.hospitalizado} ... />
       <span className={`text-xs font-semibold ${formData.hospitalizado ? 'text-amber-400' : 'text-slate-400'}`}>
         Paciente hospitalizado
       </span>
     </label>
     ```
   - El texto renderizado es `"Paciente hospitalizado"`. GEMINI.md Mandamiento 2 exige explícitamente: *"La interfaz NUNCA debe preguntar si es ambulatorio, sino usar la opción inversa: 'Se quedará hospitalizado'."*

3. **Verificación de Enlace de Censo de Camas en Barra Lateral**:
   - `src/components/layout/AppSidebar.tsx`, líneas 151–157:
     ```tsx
     {
       id: 'pacientes-camas',
       label: 'Censo Activo de Camas',
       onClick: () => { onSelectView?.('pacientes'); window.dispatchEvent(new CustomEvent('mediswift:open-bed-census')); },
       color: 'from-sky-500 to-indigo-600',
       badge: 'Admisión'
     }
     ```
   - En `src/views/PatientsView.tsx`, líneas 75–127: los únicos listeners de eventos de ventana registrados son `mediswift:open-patient-intake` y `mediswift:open-quick-triage`. No existe listener para `mediswift:open-bed-census`. Al hacer clic en el enlace de la barra lateral en el navegador en vivo, la vista cambia a pacientes pero permanece en `viewMode: 'directorio'` en lugar de abrir el censo de camas (`viewMode: 'camas'`).

4. **Verificación de Barra de Herramientas Rápida (`PatientQuickToolsRail`) en `UrgenciasWorkspace.tsx`**:
   - En `src/components/layout/UrgenciasWorkspace.tsx`, líneas 111–136 y 340–349:
     Se definen `isRailCollapsed` y `handleToggleRail`, pero al invocar `<PatientQuickToolsRail>` para escritorio, no se proporcionan las props `collapsed` ni `onToggleCollapsed`.
   - En `src/components/layout/PatientQuickToolsRail.tsx`, líneas 205–213: el botón de colapso invoca `onClick={onToggleCollapsed}`. Como la prop es `undefined`, el clic no tiene efecto.

5. **Verificación del Botón "Descargar Word" en `HistoriaClinicaSuite.tsx`**:
   - `src/components/clinical/HistoriaClinicaSuite.tsx`, líneas 1648–1658:
     ```tsx
     <button
       type="button"
       onClick={() => {
         setConsultMenuOpen(false);
         handlePrintCurrentDocument();
       }}
       className="..."
     >
       <FileText className="w-3.5 h-3.5 text-blue-500" />
       Descargar Word
     </button>
     ```
   - La acción llama a `handlePrintCurrentDocument()`, que abre la ventana de impresión estándar del navegador, en lugar de generar o descargar un documento Word.

6. **Verificación de Filtro de Aseguradoras en `PatientSearchFilters.tsx`**:
   - `src/utils/patientSearch.ts`, líneas 58–64: `uniqueInsurers()` agrega aseguradoras crudas (`'qualitas'`, `'Quálitas'`, `'chubb'`, `'CHUBB Seguros'`).
   - `src/components/patients/PatientSearchFilters.tsx`, líneas 70–84: al invocar `insurerDisplayName(a)`, se generan opciones visibles duplicadas ("CHUBB Seguros", "Quálitas", "Consultas privadas") en el dropdown `<select>`.

7. **Verificación de "Modo Enfoque Clínico"**:
   - En `src/components/layout/UrgenciasWorkspace.tsx` (líneas 113, 290–360), `hcFocus = activeTab === 'nota'` oculta la barra lateral y contrae las herramientas auxiliares, maximizando el espacio de redacción médica sin interferencias.
   - En `src/components/clinical/HistoriaClinicaSuite.tsx` (líneas 1475–1500), el botón de pantalla completa cambia `isFullScreen` a `fixed inset-0 z-50 p-2 sm:p-3 overflow-hidden ${theme.bg}`.
   - En `src/components/clinical/LetterSheetCanvas.tsx`, el contenedor reproduce una hoja carta de 816px de ancho, relación 1:1.414, márgenes ajustables y simulación de hoja blanca de impresión `.as-doc`, cumpliendo el Mandamiento 1 de `GEMINI.md`.

8. **Verificación de Accesibilidad y Archivos Residuales**:
   - En `src/components/census/BedModals.tsx` (líneas 121, 380, 514, 686, 840), botones con iconos de cierre `<X />` carecen de atributo `aria-label`.
   - En `src/components/clinical/`, se identificaron los archivos residuales `tratamientoPlanReplacement.txt` y `tratamientoPlanTarget.txt`.

---

## 2. Logic Chain

1. A partir de la Observación 1, se concluye que la base de código actual tiene integridad estricta en el sistema de tipos y compila sin errores (`0 errors`).
2. A partir de la Observación 2, al contrastar el texto literal `"Paciente hospitalizado"` en `ReceptionModal.tsx:829` con el mandato explícito de `GEMINI.md` Regla 2, se demuestra una no-conformidad de especificación institucional (Severidad: Alta).
3. A partir de la Observación 3, dado que `AppSidebar.tsx` emite un evento personalizado `mediswift:open-bed-census` que ningún componente escucha, el flujo de navegación directo al censo de camas desde el menú lateral está roto (Severidad: Alta).
4. A partir de la Observación 4, dado que `UrgenciasWorkspace.tsx` no pasa el callback `handleToggleRail` a `PatientQuickToolsRail`, el botón interactivo de colapso de la barra lateral de herramientas no funciona (Severidad: Media).
5. A partir de la Observación 5, dado que el botón dice "Descargar Word" pero ejecuta la rutina de impresión del navegador `handlePrintCurrentDocument()`, se produce una inconsistencia de UX que induce al usuario a error (Severidad: Media).
6. A partir de la Observación 6, dado que `uniqueInsurers()` no normaliza antes de la deduplicación, el usuario ve opciones duplicadas en la lista de aseguradoras (Severidad: Media).
7. A partir de la Observación 7, se concluye que el Modo Enfoque Clínico y la integración de `LetterSheetCanvas` con estilos `.as-*` y Tailwind `theme.*` cumplen al 100% las directrices arquitectónicas de MediSwift.
8. A partir de la Observación 8, se identifican oportunidades de mejora de accesibilidad (WCAG) e higiene de código (Severidad: Baja).

---

## 3. Caveats

- La auditoría se centró estrictamente en los módulos asignados: Hospitalización, Pacientes/Admisión y Expediente Clínico (incluyendo Enfoque Clínico y cumplimiento de GEMINI.md).
- No se realizaron cambios directos sobre los archivos de código fuente en `src/`, respetando la restricción de agente de solo lectura (Explorer). Todas las soluciones se describen detalladamente con código de reemplazo propuesto en `audit_report.md`.
- No se auditó la pasarela de pagos ni los módulos de facturación CFDI/SAT, los cuales corresponden a otros agentes del equipo.

---

## 4. Conclusion

Los módulos de Hospitalización, Pacientes y Expediente Clínico se encuentran en un estado funcional sólido, con TypeScript limpio y una excelente fidelidad en el Modo Enfoque Clínico y las hojas de impresión AcheSwift.

Se identificaron **8 hallazgos específicos** cuya corrección es sencilla y de bajo riesgo:
1. **AUD-01 (Alta)**: Cambiar texto a `"Se quedará hospitalizado"` en `src/components/ReceptionModal.tsx:829`.
2. **AUD-02 (Alta)**: Agregar listener de `mediswift:open-bed-census` en `src/views/PatientsView.tsx` para cambiar a `setViewMode('camas')`.
3. **AUD-03 (Media)**: Pasar `collapsed={isRailCollapsed}` y `onToggleCollapsed={handleToggleRail}` a `<PatientQuickToolsRail>` en `src/components/layout/UrgenciasWorkspace.tsx:340`.
4. **AUD-04 (Media)**: Renombrar "Descargar Word" a "Imprimir Documento" en `src/components/clinical/HistoriaClinicaSuite.tsx:1657`.
5. **AUD-05 (Baja)**: Agregar cierre por clic exterior o backdrop al menú de herramientas en `HistoriaClinicaSuite.tsx`.
6. **AUD-06 (Media)**: Normalizar nombres de aseguradoras en `src/utils/patientSearch.ts:58`.
7. **AUD-07 (Baja)**: Añadir `aria-label="Cerrar"` en botones de cierre en `src/components/census/BedModals.tsx`.
8. **AUD-08 (Baja)**: Eliminar archivos residuales `src/components/clinical/tratamientoPlan*.txt`.

---

## 5. Verification Method

1. **Verificación de Tipos**:
   ```bash
   npx tsc -b
   ```
2. **Verificación de AUD-01 (GEMINI.md Regla 2)**:
   - Abrir `src/components/ReceptionModal.tsx` en la línea 829 y verificar que el texto sea exactamente `"Se quedará hospitalizado"`.
   - Abrir el modal de nuevo paciente y validar que el checkbox esté desmarcado por defecto (ambulatorio) y muestre dicho texto.
3. **Verificación de AUD-02 (Censo de Camas)**:
   - En la aplicación web, hacer clic en "Censo Activo de Camas" en la barra lateral bajo la categoría Admisión / Triage.
   - Verificar que la vista de pacientes cambie inmediatamente a la pestaña de censo de camas (`viewMode: 'camas'`).
4. **Verificación de AUD-03 (Colapso de Barra de Herramientas)**:
   - En la vista de expediente/urgencias, pulsar el icono de chevron superior derecho en la barra rápida de herramientas.
   - Verificar que la barra se contraiga y expanda alternativamente.
5. **Verificación de AUD-04 (Etiqueta de Impresión)**:
   - En la Historia Clínica, abrir el menú "Herramientas" y verificar que la opción diga "Imprimir Documento" en lugar de "Descargar Word".
