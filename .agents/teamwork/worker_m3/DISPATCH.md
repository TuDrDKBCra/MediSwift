# Dispatch — Worker M3: Adaptación e Integración Paritaria 1:1 en MediSwift

## Objective
Implement Milestone 3 (Features 12, 13, 14, 15 from `PROJECT.md`):
1. **Feature 12**: Interactive Pediatric (`hc_ped` / `nota_hc_ped`) and Newborn (`hc_rn` / `nota_hc_rn`) Clinical Sheets in `HistoriaClinicaSuite.tsx`, `AcheSwiftHistoriaClinicaSheet.tsx`, and `AcheSwiftDocumentSheet.tsx`, with specialized sections (APGAR, Silverman-Anderson, somatometry, perinatals, vaccinations, milestones) matching AcheSwift `hc-ped-rn.js` and existing print generators.
2. **Feature 13**: High-Speed Spanish CIE-10 autocomplete (<3ms) with inverted token indexing in `cie10Search.ts`, 37 curated CIE-11 emergency diagnoses in `src/data/cie11Urgencias.ts`, WHO CIE-11 browser modal in `src/components/clinical/Cie11WhoModal.tsx`, and combobox autocomplete with interactive `.cie-tag` chips in `src/components/clinical/historia-clinica/Section11Diagnosticos.tsx`.
3. **Feature 14**: Eradicate all emojis and non-vector Unicode characters in buttons and interactive controls across the 11 identified files in `src/components/clinical/` replacing them with Lucide React vector icons.
4. **Feature 15**: Ensure reactive debounced auto-save with Firestore audit trail (`updatedBy`, `updatedAt`, `clues`) without UI flickering.

## Input Reports to Read First
- `c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/explorer_m3_ped_rn/handoff.md` and `analysis.md`
- `c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/explorer_m3_diagnosticos/handoff.md` and `analysis.md`
- `c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/explorer_m3_emojis/handoff.md` and `analysis.md`
- `c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/ORIGINAL_REQUEST.md`

## Files Owned Exclusively by Worker M3
1. **New Components to Create**:
   - `src/data/cie11Urgencias.ts`
   - `src/components/clinical/Cie11WhoModal.tsx`
   - `src/components/clinical/historia-clinica/SectionPed01bTutor.tsx`
   - `src/components/clinical/historia-clinica/SectionPed04Perinatales.tsx`
   - `src/components/clinical/historia-clinica/SectionPed05AlimentacionDesarrollo.tsx`
   - `src/components/clinical/historia-clinica/SectionPed06Vacunacion.tsx`
   - `src/components/clinical/historia-clinica/SectionPed09ExploracionFisica.tsx`
   - `src/components/clinical/historia-clinica/SectionRn01bMadre.tsx`
   - `src/components/clinical/historia-clinica/SectionRn02PartoNacimiento.tsx`
   - `src/components/clinical/historia-clinica/SectionRn03ValoracionInmediata.tsx`
   - `src/components/clinical/historia-clinica/SectionRn04TamizajesProfilaxis.tsx`
   - `src/components/clinical/historia-clinica/SectionRn05AlimentacionCuidados.tsx`
   - `src/components/clinical/historia-clinica/SectionRn07ExploracionFisica.tsx`
2. **Existing Files to Adapt**:
   - `src/components/clinical/historia-clinica/Section11Diagnosticos.tsx`
   - `src/components/clinical/AcheSwiftHistoriaClinicaSheet.tsx`
   - `src/components/clinical/HistoriaClinicaSuite.tsx`
   - `src/components/clinical/AcheSwiftDocumentSheet.tsx`
   - `src/utils/cie10Search.ts`
   - `src/components/clinical/Cie10ContextModal.tsx`
   - The 11 files with residual emojis identified by `explorer_m3_emojis`:
     - `src/components/clinical/historia-clinica/Section01Identificacion.tsx`
     - `src/components/clinical/LaboratorioCaptureModal.tsx`
     - `src/components/clinical/SplitInsuranceLiveViewer.tsx`
     - `src/components/clinical/FirmaAvanzadaModal.tsx`
     - `src/components/clinical/ClinicalInstitutionBar.tsx`
     - `src/components/clinical/TelemetryGlanceBar.tsx`
     - `src/components/clinical/DiagnosticOrderConfigurator.tsx`
     - `src/components/clinical/FormatoEditorModal.tsx`
     - `src/components/clinical/SmartTextarea.tsx`

## Verification Requirements
1. Run `npx tsc -b` (must exit 0 with 0 errors).
2. Run `npm test` (must pass 100%).
3. Create automated test `scripts/test-milestone3-mediswift-parity.mjs` verifying:
   - Zero emojis in all buttons across `src/components/clinical/`.
   - Modality support in `AcheSwiftHistoriaClinicaSheet.tsx` (`pediatrico`, `rn`).
   - CIE-11 data and search performance (<5ms).
   - Dynamic APGAR and Silverman calculators.
4. Execute `node scripts/test-milestone3-mediswift-parity.mjs` and confirm 100% pass.
5. Write `changes.md` and `handoff.md` in `.agents/teamwork/worker_m3/`.
6. Communicate completion to orchestrator_4 (`73746b7e-366f-427b-964a-d0bf4ac2c304`).
