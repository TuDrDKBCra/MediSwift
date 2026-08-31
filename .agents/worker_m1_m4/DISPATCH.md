## 2026-08-31T08:14:00Z
Mission: Implement all required updates across Milestones M1, M2, M3, and M4, and verify clean compilation.

1. R3: Reorganización de Módulos Clínicos y Solicitudes:
   - In `src/components/SolicitudesTab.tsx`:
     - Embed `ConsentimientoTab` inside `SolicitudesTab.tsx` as the **2nd option** in the top sub-navigation selector:
       Option 1: Órdenes Diagnósticas (Laboratorio e Imagen) (`'ordenes'`)
       Option 2: Consentimiento Informado (NOM-004 Numeral 10.1) (`'consentimiento'`) ⭐
       Option 3: Interconsulta Médica Especializada (`'interconsulta'`)
     - Ensure proper props are passed to `ConsentimientoTab` (`patient`, `onUpdatePatient`, `currentUser`).
   - In `src/constants/catalogs.ts` & `src/components/layout/UrgenciasWorkspace.tsx` & `src/components/layout/HisModuleNav.tsx`:
     - Sanitize `MODULOS_HIS` so the patient clinical rail retains exclusively medical components: `signos`, `nota`, `solicitudes`, `receta`, `nom004`.
     - Remove `finanzas` and `informe` from the patient clinical view and `MODULOS_HIS`.

2. R4: Módulo "Seguros y Finanzas" con Recibo/Nota Membretada:
   - In `src/constants/navigation.ts`:
     - Rename the navigation section label to `'Seguros y Finanzas'` for `id: 'aseguradoras'`.
   - In `src/components/insurance/HospitalReceiptPanel.tsx`:
     - Create this component (or verify its implementation) displaying a live, responsive side-panel with real-time financial breakdown (total charges, deposits/abonos, insurance co-pay/deductible, balance) rendered as an official receipt with Hospital Médica de la Ciudad letterhead (Base64 logo, address, phone, legal disclaimer, signature lines, and print button).
   - In `src/components/SegurosHub.tsx`:
     - Consolidate the workspace into 3 integrated sub-tabs:
       1. Cobranza y Cuentas de Pacientes (with patient list, balances, quick charge drawer, and live HospitalReceiptPanel on the right side).
       2. Informes de Aseguradora (with `InformeAseguradoraTab` / claim generator, PDF fill engines, and documents vault).
       3. Catálogo de Precios y Tarifario (`ServicePricesView`).
   - In `src/utils/print.ts`:
     - Implement / verify `printHospitalReceipt(patient: Patient, finanzas?: Finanzas)` to produce an official printable receipt window with Médica de la Ciudad header, patient data, itemized charges, totals, payment breakdown, signature lines, and NOM compliance footer.

3. R1 & R2 Verification & Parity:
   - Confirm R1 authentication bootstrap in `src/hooks/useAuth.ts`, user admin in `src/hooks/useUsers.ts` and `src/views/UsersAdminView.tsx`, and real-time cross-tab session sync with AcheSwift.
   - Confirm R2 age-based Historia Clínica subtypes (`adulto`, `pediatrico`, `rn`), Notas de Evolución, Valoración, Interconsulta, and standardized Médica de la Ciudad logo header & AcheSwift footer across print viewers (`clinicalPrintViewer.ts`, `ClinicalPdfEngine.ts`, `printDocumentPopup.ts`).

4. Build & Compilation Verification:
   - Run `npx tsc --noEmit` and `npm run build` in `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`.
   - Ensure the build finishes with 0 errors and output assets are successfully emitted in `dist/`.
