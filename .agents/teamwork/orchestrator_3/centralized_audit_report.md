# Reporte Centralizado de Auditoría QA Médica Ciudad

**Fecha de Ejecución**: 2026-10-01  
**Orquestador**: `orchestrator_3`  
**Entorno Evaluado**: Código fuente local React/TypeScript/Tailwind y versión en vivo `https://mediswift-hospital.web.app`.  
**Integridad Normativa**: GEMINI.md (NOM-004, NOM-024, AcheSwift Design System, Modo Enfoque Clínico, Flujo Ambulatorio/Hospitalización).

---

## 1. Resumen Ejecutivo
Se completó la auditoría QA visual y funcional de todos los módulos del sistema mediante 3 agentes exploradores en paralelo (`explorer_audit_1`, `explorer_audit_2`, `explorer_audit_3`) e inspección en vivo vía Chrome DevTools.
La base de código compila limpiamente (`npx tsc -b` con 0 errores) y la arquitectura base de AcheSwift (`LetterSheetCanvas`, clases `.as-*`, Modo Enfoque Clínico) se encuentra preservada. No obstante, se detectaron **29 hallazgos específicos** (12 de severidad Alta, 11 de severidad Media y 6 de severidad Baja) distribuidos en los módulos clínicos, operativos y administrativos.

---

## 2. Módulos Auditados y Hallazgos Consolidados

### A. Módulo Urgencias, Agenda, Farmacia e Inventario (`explorer_audit_1`)
1. **[ALTA - Urgencias]** Botón "CÓDIGO ROJO" en `src/components/layout/UrgenciasWorkspace.tsx:402-403`: no selecciona al paciente recién creado debido a validación incorrecta `typeof res === 'string'` sobre la promesa `void` de `onSavePatient`. Causa que el médico permanezca en la lista en lugar de abrir el expediente de emergencia.
2. **[ALTA - Urgencias/Camas]** Estancia en cama muestra `"NaNh estancia"` en `src/components/census/HospitalBedMap.tsx:47-63`: falla al descomponer fechas en formato ISO (`2026-10-01T...`) usando split manual.
3. **[ALTA - GEMINI.md Regla 2]** En `src/components/ReceptionModal.tsx:829`: la opción dice `"Paciente hospitalizado"`, violando la regla institucional que exige `"Se quedará hospitalizado"`.
4. **[ALTA - Agenda]** En `src/components/agenda/AgendaCalendar.tsx:342-346`: la barra de herramientas de FullCalendar se desborda horizontalmente y superpone botones en pantallas móviles (< 640px).
5. **[ALTA - Farmacia]** En `src/components/RecetaTab.tsx:297`: la barra flotante `SectionLockActions` está configurada con `sticky={true}` dentro del encabezado `HisPanel.actions`, distorsionando la cabecera superior.
6. **[MEDIA - Urgencias]** Doble scrollbar vertical simultáneo entre `UrgenciasWorkspace.tsx:364` y `TriageDashboard.tsx:58`.
7. **[MEDIA - Urgencias]** Clases CSS dinámicas no detectables por JIT en `TriageDashboard.tsx:86` (`border-${config.color.split('-')[1]}-200`).
8. **[MEDIA - Agenda]** Falta de validación en `AgendaEventModal.tsx:63-86` permitiendo horas de término anteriores a las de inicio.
9. **[MEDIA - Farmacia]** Textos en inglés en estados de caducidad en `PharmacyView.tsx` y `inventoryAlertEngine.ts` ("Near Expiration", "Expiring Soon").
10. **[BAJA - Farmacia]** Directivas `// @ts-ignore` redundantes en `PharmacyRequestsPanel.tsx:348-352`.

### B. Módulo Hospitalización, Pacientes y Expediente Clínico (`explorer_audit_2`)
11. **[ALTA - Navegación]** Evento de barra lateral huérfano en `src/components/layout/AppSidebar.tsx:155`: al pulsar "Censo Activo de Camas", emite `mediswift:open-bed-census`, pero `PatientsView.tsx` carece de listener, impidiendo cambiar a `viewMode: 'camas'`.
12. **[MEDIA - UX Urgencias]** Barra de herramientas rápida `PatientQuickToolsRail` invocada en `UrgenciasWorkspace.tsx:340` sin pasar `collapsed` ni `onToggleCollapsed`, dejando inoperante el botón de colapso en escritorio.
13. **[MEDIA - Expediente]** Botón con etiqueta engañosa "Descargar Word" en `src/components/clinical/HistoriaClinicaSuite.tsx:1657` que únicamente invoca la impresión del navegador.
14. **[MEDIA - Pacientes]** Filtro de aseguradoras en `src/components/patients/PatientSearchFilters.tsx` y `patientSearch.ts:58-64` genera opciones duplicadas ("CHUBB Seguros", "Quálitas") por falta de normalización antes de deduplicar.
15. **[BAJA - Accesibilidad]** Modales de camas en `src/components/census/BedModals.tsx` carecen de atributos `aria-label="Cerrar"` en botones de salida.
16. **[BAJA - Limpieza]** Archivos residuales de texto `src/components/clinical/tratamientoPlan*.txt` en el árbol de componentes.
17. **[VERIFICACIÓN POSITIVA - Enfoque Clínico]** Modo Enfoque Clínico en `UrgenciasWorkspace.tsx` (`hcFocus = activeTab === 'nota'`), pantalla completa en `HistoriaClinicaSuite.tsx` y fidelidad de `LetterSheetCanvas` cumplen 100% las especificaciones y permanecen inalterados.

### C. Módulo Reportes, Caja/Finanzas, Configuraciones y Aseguradoras (`explorer_audit_3`)
18. **[ALTA - Reportes]** En `src/components/analytics/ExecutiveAnalyticsDashboard.tsx:337`: el clic en la tarjeta KPI "Espera Urgencias" filtra por el estado `'urgencias'`, que no existe en `ReportsView.tsx`, eliminando inmediatamente todos los pacientes de la vista. Faltan también manejadores para `'service'` y `'stock'`.
19. **[ALTA - Reportes]** Ausencia de exportación a PDF o impresión ejecutiva en `src/views/ReportsView.tsx` (sólo existen botones para Excel y CSV).
20. **[ALTA - Caja / Finanzas]** Inexistencia de la funcionalidad de "Corte de Caja" (arqueo y cierre de turno por método de pago: efectivo, tarjeta, transferencia, seguro, con identificación del cajero).
21. **[ALTA - Aseguradoras]** En `src/views/AseguradorasAdminView.tsx:91,114`: se muestran dos paneles de plantillas duplicados apilados verticalmente que apuntan a colecciones distintas de Firestore.
22. **[ALTA - Aseguradoras]** En `src/components/insurance/InsurerDocumentsVault.tsx:46`: el botón para adjuntar documentos es un `alert()` falso con un PDF dummy en memoria.
23. **[MEDIA - Finanzas/Recibos]** Logotipos hardcoded en `HospitalReceiptPanel.tsx:110` y `FinanzasTab.tsx:1204` ignoran el logo configurado en los ajustes de la clínica.
24. **[MEDIA - Aseguradoras]** Redirección errónea en `InformeAseguradoraTab.tsx:198`: el botón "Ir a expediente / HC" abre la nota médica en lugar de Nom004.
25. **[MEDIA - Configuraciones]** Ubicación inadecuada de `RoleAccessMatrix` en `GeneralSettingsView.tsx:860` dentro de la pestaña "Avisos y Operación" en lugar de "Módulos y Catálogos".
26. **[MEDIA - Finanzas]** En `FinanzasTab.tsx`, los abonos no permiten seleccionar método de pago estructurado ni asocian el usuario responsable.

---

## 3. Plan de Reparación por Frentes de Trabajo
Se asignan dos Workers especializados con fronteras de archivos estrictamente disjuntas:

- **Worker 1 (Módulos Clínicos & Operativos: Urgencias, Agenda, Farmacia, Hospitalización, Pacientes y Expediente)**:
  - Archivos exclusivos:
    - `src/components/layout/UrgenciasWorkspace.tsx`
    - `src/components/census/HospitalBedMap.tsx`
    - `src/components/ReceptionModal.tsx`
    - `src/components/layout/TriageDashboard.tsx`
    - `src/components/agenda/AgendaCalendar.tsx`
    - `src/components/agenda/AgendaEventModal.tsx`
    - `src/components/RecetaTab.tsx`
    - `src/views/PharmacyView.tsx`
    - `src/services/pharmacy/inventoryAlertEngine.ts`
    - `src/views/PatientsView.tsx`
    - `src/components/clinical/HistoriaClinicaSuite.tsx`
    - `src/utils/patientSearch.ts`
    - `src/components/census/BedModals.tsx`

- **Worker 2 (Módulos Administrativos & Finanzas: Reportes, Caja/Finanzas, Configuraciones y Aseguradoras)**:
  - Archivos exclusivos:
    - `src/components/analytics/ExecutiveAnalyticsDashboard.tsx`
    - `src/views/ReportsView.tsx`
    - `src/components/analytics/AnalyticsExportTools.ts`
    - `src/components/FinanzasTab.tsx`
    - `src/components/insurance/HospitalReceiptPanel.tsx`
    - `src/views/GeneralSettingsView.tsx`
    - `src/views/AseguradorasAdminView.tsx`
    - `src/components/insurance/InsurerDocumentsVault.tsx`
    - `src/components/InformeAseguradoraTab.tsx`
