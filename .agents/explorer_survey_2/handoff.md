# Handoff Report — Explorer 2 (R2 Formats & Institutional Branding Parity)

## 1. Observation
1. **AcheSwift Clinical Formats & Document Modes**:
   - In `c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html`:
     - Line 5123: `#doc_hc` (Adult Historia Clínica NOM-004, 14 sections).
     - Line 5644: `#doc_evol` (Nota de Evolución format with SOAP structure, SV grid, medical plan, diagnosis, prognosis).
     - Line 5765: `#doc_interconsulta` (Solicitud Formal de Interconsulta Médica with 16 specialty options, urgent/scheduled radio, clinical summary, and hospital scheduling fields).
     - Line 5114 & 5126: Médica de la Ciudad logo embedded as Base64 string `data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQQAAABkCAYAAABgi07kA...`
     - Lines 5118-5120 & 5634-5638 & 5756-5760 & 5897-5901: Footer with Hospital Médica de la Ciudad, Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C., Tel. 686 552 5220, Confidencial · NOM-004-SSA3-2012.
   - In `c:\Users\Jose\OneDrive\Desktop\ache-swift\hc-ped-rn.js`:
     - Line 116 (`buildPedHtml`): `#doc_hc_ped` for Pediatric HC with sections for identification, tutor (`1b. MADRE / PADRE / TUTOR RESPONSABLE`), consultation reason, current illness, perinatal history (`ped_gesta`, `ped_cpn`, `ped_eg_sem`, `ped_parto`, `ped_peso_nacer`, `ped_apgar`, `ped_perinatal_comp`), nutrition and development (`ped_alimentacion`, `ped_desarrollo`), vaccination schedule (`ped_vacunas`), physical exam with somatometry and percentiles (`ped_pc`, `ped_percentiles`), diagnosis, prognosis, and treatment plan.
     - Line 201 (`buildRnHtml`): `#doc_hc_rn` for Newborn HC with maternal data (`rn_madre_nombre`, `rn_madre_edad`, `rn_cpn`, `rn_madre_pat`), birth data (`rn_fecha_nac`, `rn_parto`, `rn_presentacion`, `rn_la`, `rn_eg`, `rn_peso`, `rn_talla`, `rn_pc`, `rn_clasif`), immediate assessment (`rn_apgar1`, `rn_apgar5`, `rn_apgar10`, `rn_silverman`, `rn_reanim`, `rn_metodo_eg`), screening and prophylaxis (`rn_vitk`, `rn_oftal`, `rn_tamiz_met`, `rn_tamiz_aud`, `rn_tamiz_card`), feeding and care (`rn_lactancia`, `rn_orina_mec`), physical exam, and doctor block.

2. **MediSwift Clinical Formats & Adapters**:
   - In `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\components\clinical\HistoriaClinicaSuite.tsx`:
     - Lines 86-96: Dynamic age-based modality detection: `edad === 0` -> `'rn'`, `edad < 18` -> `'pediatrico'`, default -> `'adulto'`.
     - Lines 402-412 & 1040-1100: Structured rendering of adult, pediatric, and newborn submodules, integrated with 6 SOAP macros, 4 emergency bundles, and 5 Rx regimens.
   - In `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\components\NotaMedicaTab.tsx`:
     - Lines 53-62: Multi-document selector `DOC_TIPOS` (`hc`, `hc_ped`, `hc_rn`, `evol`, `interconsulta`, `urgencias`, `qx`, `egreso`).
     - Lines 113 & 150-256: Seamless iframe embedding of `/ache-swift/index.html` with real-time bidirectional message synchronization (`MEDISWIFT_PATIENT_UPDATED`, `ACHE_SWIFT_DATA_SAVED`, `ACHE_SWIFT_SET_DOC_TIPO`).
   - In `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\components\SolicitudesTab.tsx`:
     - Lines 177-223: `openInterconsultaWindow()` generates the formal interconsulta request with full header, patient metadata, and hospital service fields.
   - In `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\components\ConsentimientoTab.tsx`:
     - Lines 35-115: Informed consent management with NOM-004 10.1 compliance, template catalog, digital signatures, and legal validation.

3. **Institutional Branding & Print Engines**:
   - In `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\constants\hospitalBranding.ts`:
     - Lines 6-16: Centralized institutional constants: `HOSPITAL_NAME` ('Hospital Médica de la Ciudad'), `HOSPITAL_TAGLINE`, `HOSPITAL_ADDRESS`, `HOSPITAL_PHONE`, and `HOSPITAL_LOGO_BASE64` (identical Base64 data URI matching AcheSwift).
   - In `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\utils\clinicalPrintViewer.ts`:
     - Lines 80-287 & 389-450 & 855-930: Renders full clinical print sheets in clean pop-up windows with the Médica de la Ciudad logo header, patient card, structured sections, signatures, and AcheSwift-matching footer.
   - In `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\utils\clinicalPdfEngine.ts`:
     - Lines 52-326: Native `pdf-lib` vectorial PDF generator producing official NOM-004 expediente PDFs with Médica de la Ciudad branding and dynamic physician credentials.

## 2. Logic Chain
1. **Observation 1 & 2**: AcheSwift defines five specific document kinds (`hc`, `hc_ped`, `hc_rn`, `evol`, `interconsulta`), with age-based sub-specialization for pediatric and newborn care. MediSwift has corresponding TypeScript models (`NotaMedicaNom004`, `PediatricoInfo`, `ClinicalNoteRecord`) and UI components (`HistoriaClinicaSuite.tsx`, `NotaMedicaTab.tsx`, `SolicitudesTab.tsx`).
2. **Observation 2**: MediSwift's `acheSwiftAdapter.ts` handles two-way mapping between `AcheSwiftFormData` and `Patient`/`NotaMedicaNom004`. All key clinical fields (AHF, APNP, APP, AGO, 9 physiological systems, somatometry, vitals, CIE-10, prognosis, plan, pediatric tutor, gestational age, APGAR, Silverman, birth measurements, and vaccines) are mapped.
3. **Observation 1 & 3**: Both AcheSwift and MediSwift share the identical high-resolution logo asset (`HOSPITAL_LOGO_BASE64` in `hospitalBranding.ts`) and identical address/contact details for Mexicali, B.C.
4. **Observation 3**: MediSwift's `clinicalPrintViewer.ts`, `printDocumentPopup.ts`, `print.ts`, and `ClinicalPdfEngine.ts` consistently incorporate the Médica de la Ciudad header and AcheSwift-matching footer with NOM-004/NOM-024 compliance notices.
5. **Deduction**: Full functional and visual parity exists between the two codebases. Integrating and maintaining these formats requires keeping the two-way adapter synced, maintaining the centralized branding constants, and ensuring TypeScript build validation passes with 0 errors.

## 3. Caveats
- No source code in `src/` was modified during this survey (strictly read-only exploration).
- In AcheSwift, certain newborn fields (`rn_*`) are stored dynamically in the document's form payload. In MediSwift, these are preserved within `patient.acheSwift.data` and mapped into `historiaClinicaNom004.pediatrico`.

## 4. Conclusion
- The clinical record formats, age subtypes (`adulto`, `pediatrico`, `rn`), evolution notes, interconsultas, institutional branding, print stylesheets, and PDF engines in AcheSwift and MediSwift have been fully cataloged and analyzed.
- A comprehensive technical survey report has been generated at:
  `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey_2\survey_r2_formats.md`
- The system is architecturally ready for seamless R2 operation and integration.

## 5. Verification Method
1. Inspect survey report: `view_file` on `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey_2\survey_r2_formats.md`.
2. Inspect branding constants: `view_file` on `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\constants\hospitalBranding.ts`.
3. Inspect adapter mapping: `view_file` on `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\utils\acheSwiftAdapter.ts`.
4. Inspect print viewer: `view_file` on `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\utils\clinicalPrintViewer.ts`.
5. Run TypeScript compiler test: `run_command` with `npm run build` or `npx tsc --noEmit` in `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`.
