# Handoff Report: Explorer 3 — R4 (Seguros y Finanzas) & Build Infrastructure

## 1. Observation
1. **Navigation Structure:**
   - In `src/constants/navigation.ts` (lines 17-26), `APP_SECTIONS` contains `{ id: 'aseguradoras', label: 'Seguros', shortLabel: 'Seg.', icon: NAV_ICONS.aseguradoras }`.
   - In `src/components/layout/Header.tsx` (lines 76-78 & 115-153), navigation buttons are derived dynamically from `APP_SECTIONS.filter((s) => PRIMARY_NAV.includes(s.id) && allowedSections.includes(s.id))`.
   - In `src/constants/permissions.ts` (lines 122-132), role `coordinadora_seguros` has `sections: ['aseguradoras', 'pacientes', 'urgencias', 'comunicacion']` and tabs `{ finanzas: 'write', informe: 'write', ... }`.
2. **Current Seguros / Billing Implementation:**
   - In `src/components/layout/AppMainContent.tsx` (lines 345-374), when `activeSection === 'aseguradoras'`, it renders `SegurosHub` and conditionally `ServicePricesView`.
   - In `src/components/SegurosHub.tsx` (lines 1-228), the component acts as a router/hub with cards redirecting to Urgencias (`onOpenPatientTab('finanzas')`, `onOpenPatientTab('informe')`) and a table of patients with account balances.
   - In `src/components/FinanzasTab.tsx` (lines 1-604), patient-level billing is implemented with `montoInicial`, `numeroAutorizacion`, `cargos`, `abonos`, and integrates with `billingEngine.ts` (`syncPatientFinanzas`, `calculateFinanzasTotals`).
   - In `src/components/InformeAseguradoraTab.tsx` (lines 1-392), insurer claim handling includes `InsurerValidator` (pre-flight checks), `fillQualitasPdf`, `fillChubbPdf`, `fillMappedPdf`, and `InsurerDocumentsVault`.
   - In `src/utils/print.ts` (lines 863-1051), `printAccountStatement` prints an account statement popup with `HOSPITAL_NAME` ("Hospital Médica de la Ciudad") and base64 logo.
3. **Institutional Letterhead Assets:**
   - In `ache-swift/index.html` (lines 5113-5121) and `ache-swift/hc-ped-rn.js` (lines 13-28), official header includes Médica de la Ciudad logo, tagline, address ("Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C. · Tel. 686 552 5220") and NOM-004-SSA3-2012 / NOM-024-SSA3-2012 footer.
   - In MediSwift `src/constants/hospitalBranding.ts` (lines 1-17), the exact same base64 logo and institutional constants are defined.
4. **Build Infrastructure & Type Checking:**
   - Ran `npx tsc --noEmit`: Exited with code 0 (0 type errors).
   - Ran `npm run build`: `node scripts/bundle-ache-firebase.mjs && npm run build:cie10 && tsc -b && vite build` built successfully in 11.01s, generating all bundles in `dist/`.

---

## 2. Logic Chain
1. **Navigation Continuity:**
   Changing the label in `APP_SECTIONS` from `'Seguros'` to `'Seguros y Finanzas'` while preserving `id: 'aseguradoras'` seamlessly updates the desktop header (`Header.tsx`), user account menu, and mobile navigation (`MobileBottomNav.tsx`) without breaking permissions in Firestore or `ROLE_CONFIG`.
2. **Consolidation Rationale:**
   Currently, a user inside `SegurosHub` is forced to jump to Urgencias to view or edit patient charges or insurer forms. Upgrading `SegurosHub` into a consolidated workspace with sub-tabs for (1) Cobranza y Cuentas, (2) Informes de Aseguradora, and (3) Tarifario allows billing and insurance coordinators to manage accounts and generate claim PDFs directly in one centralized place.
3. **Live Letterhead Receipt / Nota Integration:**
   By creating a dedicated `HospitalReceiptPanel` component that computes real-time totals using `calculateFinanzasTotals` and `billingEngine.ts`, the right-hand panel of the workspace can render a live, high-fidelity receipt styled with the Médica de la Ciudad letterhead. Furthermore, adding a print button linked to `printHospitalReceipt` delivers instant printable receipts with dual-signature lines and hospital compliance footers.
4. **Build Safety:**
   Because `tsc --noEmit` and `npm run build` pass with 0 errors, implementing the new components using existing type definitions (`Patient`, `Finanzas`, `CargoItem`, `ServicePrice`) will maintain zero-error build compliance.

---

## 3. Caveats
1. **Responsive Viewport for Split Panel:**
   On smaller screens (mobile / small tablets < 1024px), a side-by-side split view would be cramped. The right-hand receipt panel should be placed in a toggleable tab or sheet on mobile, while remaining side-by-side on desktop (`lg:grid lg:grid-cols-12`).
2. **Patient Selection State:**
   If no patient is actively selected when entering "Seguros y Finanzas", the receipt panel should display an empty state placeholder ("Seleccione un paciente de la lista para previsualizar el recibo institucional").

---

## 4. Conclusion
The requirements for **R4 (Módulo "Seguros y Finanzas" con Recibo/Nota Membretada)** are completely feasible with clear, non-breaking modifications:
1. Update `APP_SECTIONS` in `src/constants/navigation.ts` (`label: 'Seguros y Finanzas'`).
2. Upgrade `src/components/SegurosHub.tsx` into a consolidated workspace with sub-tabs for Cobranza, Informes de Aseguradora, and Tarifario.
3. Create `src/components/insurance/HospitalReceiptPanel.tsx` for the right-hand live letterhead receipt with real-time price calculations.
4. Add `printHospitalReceipt` in `src/utils/print.ts` for pixel-perfect printing.
5. All build scripts and TypeScript checks are verified and passing with 0 errors.

Detailed technical specifications, component architectures, and HTML/CSS templates have been documented in:
`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey_3\survey_r4_build.md`.

---

## 5. Verification Method
1. **Type Check Verification:**
   Run `npx tsc --noEmit` in `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad` — must exit with code 0.
2. **Build Verification:**
   Run `npm run build` in `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad` — must bundle and build `dist/` with code 0.
3. **Navigation Inspection:**
   Inspect `src/constants/navigation.ts` to confirm `'Seguros y Finanzas'` is configured.
4. **Live Receipt Inspection:**
   Inspect `src/components/insurance/HospitalReceiptPanel.tsx` and `src/components/SegurosHub.tsx` to confirm letterhead rendering, itemized charges, and print triggers.
