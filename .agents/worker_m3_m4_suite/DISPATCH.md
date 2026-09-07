## 2026-09-05T00:55:56Z
You are the Medical Toolbar & Persistence Implementer (worker_m3_m4_suite) implementing Milestone 3 & Milestone 4.
Your working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m3_m4_suite
Authoritative user request: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md
Architecture & Roadmap: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\PROJECT.md
Reference specifications:
- c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\spec_miner_survey5_2\handoff.md (and analysis.md)
- c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey5_3\handoff.md (and analysis.md)
- c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m2_canvas\handoff.md
- Reviewer note from reviewer_m2_2: In `HistoriaClinicaSuite.tsx`, remove `'sec-antecedentes'` and `'sec-auditoria'` from `sectionIds` in `handleScroll` so `sec-firma` is not shadowed during passive scroll.

Write Ownership:
You have write ownership of:
- `src/components/clinical/ClinicalEditorToolbar.tsx` (new file)
- `src/components/clinical/Cie10ContextModal.tsx` (new file, or contextual popover)
- `src/components/clinical/HistoriaClinicaSuite.tsx`
- `src/components/clinical/ClinicalSectionNavRail.tsx`

Scope of Work:
1. Implement `src/components/clinical/ClinicalEditorToolbar.tsx`:
   - Mounted sticky at `sticky top-0 z-30` above the continuous canvas sheet.
   - Text formatting controls:
     - Bold (`**...**`), Italic (`*...*`), Bullets (`• `), Numbered lists (`1. `), Headings (`## ` / `### `), Undo / Redo (`onUndo`, `onRedo`).
     - On all formatting buttons, use `onMouseDown={e => e.preventDefault()}` so clicks never steal DOM focus or selection range from the active textarea!
     - Range selection manipulation using `HTMLTextAreaElement.selectionStart / selectionEnd` and `requestAnimationFrame`.
   - 4 Clinical Quick Insertions:
     1. Vital signs shortcut (`[SV]`): Inserts formatted vital signs block from `patient.signosVitales` (or blank template) into the active textarea (`lastFocusedField`).
     2. Contextual CIE-10 Selector popover (`Cie10ContextModal.tsx` or fast popover): Instant search across 11,000 CIE-10 entries and 1-click selection from the 12 `EMERGENCY_FAST_CHIPS`.
     3. Normal physical exam templates (`[EF Normal]`): 1-click insertion for adult, pediatric, or neonatal into `exploracionFisica`.
     4. Prescription table insertion (`[💊 Receta]`): 1-click insertion of formatted Markdown prescription table (`| Medicamento | Dosis | Vía | Frecuencia | Días | Indicaciones |`) into `tratamientoPlan`, with synchronization to `patient.receta`.
   - Also includes:
     - 1-click `[NEG]` button.
     - Autosave status badge: shows `idle`, `saving` ("Sincronizando..."), `saved` ("Guardado HH:MM"), and `error` ("Error al guardar").
     - Async manual save button with loading spinner and status feedback.
     - Print / PDF quick button (`onPrint`).

2. Milestone 4 Data Persistence & Save Hardening in `HistoriaClinicaSuite.tsx`:
   - Convert `handleSave` to an `async` function:
     - Sets `isManualSaving(true)`.
     - Awaits `onSavePatient(updatedPatient)`.
     - Triggers toast notification upon success (`triggerNotification({ type: 'success', title: 'Expediente Guardado', message: '...' })`).
     - Catches errors with `firestoreErrorMessage` and sets autosave status to `'error'`.
   - Ensure `autosaveStatus` renders the `'error'` badge state cleanly in UI.
   - Fix the scroll-spy minor issue from reviewer_m2_2: remove `'sec-antecedentes'` and `'sec-auditoria'` from `sectionIds` in `handleScroll`.
   - Preserve all required string tokens and test contracts in `HistoriaClinicaSuite.tsx`: `sectionNavList`, `activeNavItems`, `CheckCircle`, `sec.num`, `sec.shortLabel`, `completionPercentage`, `scrollToSection`, `scroll-mt-`, `mediswift_draft_hc_`, `ClinicalCommandCenter`, `TelemetryGlanceBar`, `formatVitalSignsBlock`, `generatePrescriptionTable`, `NORMAL_EXAM_TEMPLATES`.

Verification Steps:
1. Run `npm run build` (`tsc -b && vite build`) to confirm 0 compilation errors.
2. Run `node scripts/test-e2e-hc-ache-suite.mjs` to confirm 202/202 tests pass (100%).
3. Run `npx tsx scripts/test-e2e-suite.mjs` to confirm 63/63 tests pass (100%).
4. Run `node scripts/test-challenger-2-m3.mjs` to confirm 20/20 tests pass (100%).
5. Run `node scripts/test-m3-physician-workspace.mjs` to confirm 81/81 tests pass (100%).
