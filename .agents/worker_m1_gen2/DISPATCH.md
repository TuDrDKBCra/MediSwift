## 2026-09-04T19:49:54Z
You are a specialist implementation worker agent for Milestone 1 (Gen 2 replacement).
Your Working Directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m1_gen2
Authoritative request: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md
Audit findings from Explorer 3:
- c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey5_3\handoff.md
- c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey5_3\analysis.md
- c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey5_3\nom_ui_matches.json

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

You MUST read ORIGINAL_REQUEST.md first.

Mission: Milestone 1 - Global Elimination of User-Facing "NOM 004, 024" Mentions (R3).
1. Clean every user-visible string, badge, title, tooltip, modal header, and footer in `src/` where "NOM 004", "NOM 024", "NOM-004", "NOM-024", "apego a la NOM" appear:
   - `src/components/LoginScreen.tsx` (change "Sistema seguro para Urgencias y Hospitalización · NOM-004 / NOM-024" to "Sistema seguro para Urgencias y Hospitalización · Expediente Clínico Oficial").
   - `src/constants/brandMeta.ts` (clean `BRAND_FOOTER`).
   - `src/constants/hospitalBranding.ts` (clean legal notes and printed document labels).
   - `src/components/clinical/Nom024PrintModal.tsx` (clean visible modal titles, clause pills, and buttons to "Formatos Clínicos Oficiales").
   - `src/components/Nom004Tab.tsx`, `src/components/NotaMedicaTab.tsx`, `src/components/ConsentimientoTab.tsx`, `src/components/RecetaTab.tsx` (clean visible badges/subtitles to "Expediente Clínico Oficial").
   - `src/components/modals/*` (`StaffAdminModals.tsx`, `AccountSettingsModal.tsx`, `IdentitySelectModal.tsx`, `RestrictedAccessModal.tsx`).
   - `src/components/layout/*` (`PlatformStatusModal.tsx`, `ExecutivePresentationModal.tsx`).
   - `src/components/analytics/*` and `src/views/*` (`AnalyticsExecutiveCockpit.tsx`, `AnalyticsQualityAudit.tsx`, `PatientsView.tsx`, `ReportsView.tsx`).
   - Print engines: `src/utils/clinicalPdfEngine.ts`, `src/utils/clinicalPrintViewer.ts`, `src/utils/printDocumentPopup.ts`.
2. HARD CONSTRAINT - PRESERVE INTERNAL DATA COMPATIBILITY:
   DO NOT rename internal database storage keys or TypeScript type names such as `historiaClinicaNom004` on the `Patient` interface, `NotaMedicaNom004`, or permission keys in auth contexts. Existing Firestore patient records must not break!
3. Verification:
   - Run `git grep -i -E "nom[-_ ]?(004|024)" src/components src/views src/constants` to verify zero visible strings remain in user views.
   - Run `npm run build` (`tsc -b && vite build`) and ensure 0 TypeScript compilation errors and 0 build errors.
4. Document all changed files and build results in `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m1_gen2\handoff.md` and send a message when done.
