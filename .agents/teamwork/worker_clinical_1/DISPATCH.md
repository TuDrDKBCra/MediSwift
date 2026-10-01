## 2026-10-01T23:08:00Z
You are worker_clinical_1.
Your working directory is: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\worker_clinical_1
Your parent is orchestrator_3 (Conversation ID: 7c5b9182-b0d6-4e78-af25-53274bceba54).

Assigned Repairs:
1. `src/components/layout/UrgenciasWorkspace.tsx`:
   - Código Rojo navigation bug (lines 402-403): `onSavePatient(p)` returns `Promise<void>`, so `res` is undefined. Call `onSelectPatient(p.id)` directly so newly created red code patients immediately open!
   - Tool rail collapse support: pass `collapsed={isRailCollapsed}` and `onToggleCollapsed={handleToggleRail}` to `<PatientQuickToolsRail>` around line 340 so the desktop collapse button works.
2. `src/components/census/HospitalBedMap.tsx`:
   - In `computeHoursOfStay` (lines 47-63): make date parsing robust for ISO strings (e.g. `2026-10-01T...`) so it never produces `NaNh estancia`. Use `const d = new Date(fechaIngreso); if (!isNaN(d.getTime())) ...` with fallback to slash/dash split.
3. `src/components/ReceptionModal.tsx`:
   - Line 829: change `"Paciente hospitalizado"` to strictly `"Se quedará hospitalizado"` per GEMINI.md Regla 2.
4. `src/components/layout/TriageDashboard.tsx`:
   - Remove redundant `overflow-y-auto` from line 58 to prevent double scrollbars with parent container.
   - Replace dynamic border class `border-${config.color.split('-')[1]}-200` with safe mapping.
5. `src/components/agenda/AgendaCalendar.tsx`:
   - Optimize `headerToolbar` for responsive mobile screens (wrap or conditionally simplify buttons on small viewports so buttons do not overlap).
6. `src/components/agenda/AgendaEventModal.tsx`:
   - Add validation ensuring `draft.end > draft.start` before submitting.
7. `src/components/RecetaTab.tsx`:
   - In line 297, remove invalid `sticky={true}` from `SectionLockActions` placed inside `HisPanel.actions` (render standard non-sticky actions in panel header).
8. `src/views/PharmacyView.tsx` & `src/services/pharmacy/inventoryAlertEngine.ts`:
   - Translate English labels ("Near Expiration", "Expiring Soon") to Spanish ("Próximo a caducar", "Por caducar").
9. `src/views/PatientsView.tsx`:
   - Add window event listener for `'mediswift:open-bed-census'` that switches `viewMode` to `'camas'` so clicking "Censo Activo de Camas" in the sidebar works.
10. `src/components/clinical/HistoriaClinicaSuite.tsx`:
    - Rename misleading button "Descargar Word" (line 1657) to "Imprimir Documento" / "Imprimir Consulta". Ensure "Modo Enfoque Clínico" remains 100% untouched and functional.
11. `src/utils/patientSearch.ts`:
    - In `uniqueInsurers()`, normalize names (trim, lowercase canonical mapping) before deduplicating to eliminate duplicate options in `PatientSearchFilters.tsx`.
12. `src/components/census/BedModals.tsx`:
    - Add `aria-label="Cerrar"` to modal close buttons.
