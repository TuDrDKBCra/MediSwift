## 2026-08-25T07:03:20Z
<USER_REQUEST>
You are the Physician UI UX Worker (worker_m3).
Your working directory is: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m3
Project root: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Original request file: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md
Master project specification: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\PROJECT.md
Survey analysis: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_physician_survey\analysis.md

You MUST read ORIGINAL_REQUEST.md and PROJECT.md before writing code.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Mission: Implement Milestone 3 (Physician Workspace & Clinical Interface Overhaul).
Your Exclusive File Ownership:
- `src/components/clinical/ClinicalCommandCenter.tsx`
- `src/components/clinical/TelemetryGlanceBar.tsx`
- `src/components/clinical/HistoriaClinicaSuite.tsx`
- `src/components/NotaMedicaTab.tsx`
- `src/components/SignosVitalesTab.tsx`
- `src/components/SolicitudesTab.tsx`
- `src/components/RecetaTab.tsx`
- `src/components/Nom004Tab.tsx`
- `src/components/Cie10Search.tsx`

Key Implementation Details:
1. Sticky Clinical Command Center (`src/components/clinical/ClinicalCommandCenter.tsx`):
   - Fixed sticky top quick-action bar for doctors.
   - 6 One-Click SOAP Note Macros:
     1. Síndrome Coronario Agudo / Dolor Precordial (SCA)
     2. Politrauma / Trauma Mayor
     3. Neumonía / Infección Respiratoria Aguda Grave (IRAS)
     4. Abdomen Agudo / Quirúrgico
     5. Crisis Hipertensiva (Emergencia/Urgencia)
     6. Gastroenteritis Aguda con Deshidratación
   - 4 Emergency Diagnostic & Treatment Order Triggers:
     1. Código Infarto (ECG, Troponinas, CPK-MB, Doble antiagregación, O2)
     2. Código Sepsis / Choque (Lactato, Hemocultivos, BH, QS, Carga cristaloide, Antibiótico)
     3. Código Trauma / TCE (TAC simple, Serie de trauma, Tipo y RH, Inmovilización)
     4. Código Broncoespasmo (Nebulizaciones Salbutamol/Ipratropio, Hidrocortisona, O2)
   - 5 High-Frequency Prescription Regimens (Analgesia, Gastroprotección, Antiemético, Antibioticoterapia, Soluciones IV).
2. Telemetry Glance Bar (`src/components/clinical/TelemetryGlanceBar.tsx`):
   - Persistent elevated status bar with Shock Index alert (> 0.9 pulsating warning), PAM, SpO2, Temp, Capillary Glycemia, Glasgow Coma Scale, and Allergy Shield.
3. Clinical Ergonomics & Progressive Disclosure (`src/components/clinical/HistoriaClinicaSuite.tsx`, `src/components/NotaMedicaTab.tsx`):
   - Dual-pane desktop layout (Note narrative on Left, Telemetry/Orders/Calculators on Right on >= 1280px).
   - Floating section quick-jump pills: `[1. Motivo] [2. Antecedentes] [3. Exploración] [4. CIE-10] [5. Plan]`.
   - Maintain debounced autosave (1,500ms), `localStorage` drafts, and `BroadcastChannel` cross-window sync with Ache-Swift.
4. Fast CIE-10 Search & Decision Assist (`src/components/Cie10Search.tsx`):
   - Keyboard-friendly navigation, instant search chips for emergency frequent diagnoses, and drug-drug allergy checks.
5. WCAG 2.2 Touch Target Compliance & Material 3 Styling:
   - Ensure all interactive buttons, chips, and selector controls have >= 44x44px hit targets for tablet ward rounds.
   - Material 3 tonal surface containers, rounded-2xl cards, pill-shaped action buttons, and clear typographical hierarchy.

Verification:
- Run `npm run build` to ensure clean TypeScript compilation with zero errors.
- Run `node scripts/test-e2e-suite.mjs` to ensure all existing tests pass.
- Run `node scripts/test-clinical-edge-cases.mjs` to ensure clinical calculators and edge case tests pass.

Write your completion report to `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m3\handoff.md`.
Send message to parent when complete.
</USER_REQUEST>
