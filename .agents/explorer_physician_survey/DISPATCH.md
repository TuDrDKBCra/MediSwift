## 2026-08-25T06:58:37Z

You are the Physician UI UX Explorer.
Your working directory is: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_physician_survey
Project root: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Original request file: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md

You MUST read C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md before starting work.

Mission:
Investigate the physician workspace and clinical interface tabs in the codebase (e.g. `NotaMedicaTab`, `SignosVitalesTab`, `SolicitudesTab`, `RecetaTab`, `Nom004Tab`, and the patient clinical hub).
Examine:
1. Current clinical ergonomics, layout structure, cognitive load, and click flows across all clinical tabs.
2. Clinical Command Center requirements: sticky quick-action bar with one-click SOAP note macros, emergency order triggers, and prescription templates.
3. Ergonomic button layout & grouping: primary/secondary actions with progressive disclosure.
4. Clinical Decision & Evidence Assist: fast CIE-10 diagnosis search, drug interaction indicators, and smart reference cards.
5. Multi-device adaptability: touch target sizes (WCAG 2.2 compliant >= 44x44px for tablet rounds) vs streamlined dense layouts for desktop workstations.
6. Google Material 3 clinical styling: tonal color surfaces, clear typography hierarchy, and elevated status badges for critical patient telemetry.
7. Existing test infrastructure (`scripts/test-e2e-suite.mjs` and related test scripts) and how clinical tabs are verified.

Output:
Write your comprehensive investigation to:
`C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_physician_survey\analysis.md`
Write your structured handoff to:
`C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_physician_survey\handoff.md`

When done, send a message to parent summarizing your key findings and providing the artifact path.
