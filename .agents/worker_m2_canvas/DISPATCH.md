## 2026-09-05T00:32:05Z

You are the Continuous Canvas & Rail Implementer (worker_m2_canvas) implementing Milestone 2: Continuous Document Canvas (Ache-Swift White Paper HC UI).
Your working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m2_canvas
Authoritative user request: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md
Architecture & Roadmap: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\PROJECT.md
Reference codebase: c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html
Explorer Handoffs:
- c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_m2_canvas\handoff.md (and analysis.md)
- c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_m2_nav\handoff.md (and analysis.md)
- c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_m2_suite\handoff.md (and analysis.md)

Write Ownership:
You have exclusive write ownership of:
- `src/components/clinical/HistoriaClinicaSuite.tsx`
- `src/components/clinical/ClinicalSectionNavRail.tsx` (new file)

Scope of Work (Milestone 2):
1. Implement `src/components/clinical/ClinicalSectionNavRail.tsx`:
   - Responsive left rail sidebar (`flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible`, desktop `w-60` or `w-64 lg:sticky lg:top-14`).
   - Indexes all 14 clinical sections, dynamic modality filtering (AGO conditional on female, Pediatría conditional on ped/RN).
   - Each item renders `sec.num`, `sec.shortLabel`, completion checkmark (`CheckCircle`) when section is filled.
   - Global progress indicator (`{completedCount}/{total} ({completionPercentage}%)`).
   - Smooth jump to `#sec-*` anchors on click.
2. Refactor `src/components/clinical/HistoriaClinicaSuite.tsx`:
   - Replace the fragmented 11-card layout (`space-y-6`, `rounded-2xl border bg-white shadow-sm p-5`) with a single continuous white paper sheet canvas on a calm slate desk backdrop (`#f1f5f9`).
   - Canvas container: `.hc-sheet` (`w-full max-w-[1020px] mx-auto min-w-0 overflow-x-hidden bg-white dark:bg-slate-900 shadow-lg rounded-lg border border-[#cbd5e1] overflow-hidden`).
   - Remove extraneous stacked containers pushing the document down >400px (integrate or slim down top controls into a clean sticky/compact header).
   - Remove the top horizontal `<nav>` ribbon and mount `<ClinicalSectionNavRail>` in the left column alongside the continuous sheet.
   - Style sections with Ache-Swift institutional theme:
     - Navy section banners: `#1F4E79` (`bg-[#1F4E79] text-white font-bold text-xs uppercase px-3 py-1.5 rounded-t-sm`).
     - Blue sub-headers: `#2E75B6` (`bg-[#2E75B6] text-white text-xs px-2.5 py-1`).
     - Light label strips: `#D6E3F0` (`bg-[#D6E3F0] text-[#1a3a5c] font-bold text-[10px] uppercase px-2 py-0.5`).
     - Zero-gap clinical form grids (`grid gap-0 border border-[#1F4E79] border-t-0`).
     - Strictly NO `bg-emerald-600` or `bg-green-600` in section headers.
   - Correct section order in the DOM: 11 (`sec-gabinete`) must come BEFORE 12 (`sec-cie10`), followed by 13 (`sec-plan`) and 14 (`sec-firma`).
   - Standardize all 14 section anchors to `scroll-mt-[56px]`.
   - Preserve secondary hidden test anchors: `<div id="sec-antecedentes" className="sr-only" />` and `<div id="sec-auditoria" className="sr-only" />`.
   - Remove redundant `[Limpiar]` (10 buttons) and `[Llenar Negados]` (4 buttons) from section headers, relying on the primary `[NEG]` button.
   - Preserve ALL state hooks, autosave (1500ms debounce, `mediswift_draft_hc_`), manual save (`handleSave`), `ClinicalCommandCenter`, `TelemetryGlanceBar`, `formatVitalSignsBlock`, `generatePrescriptionTable`, `NORMAL_EXAM_TEMPLATES`, `AcheSwiftSyncService.subscribe`, `ACHE_SWIFT_DATA_SAVED`, and `ClinicalEngine.pdf.exportAndPreviewPdf`.
   - Ensure `HistoriaClinicaSuite.tsx` retains all string tokens checked by `test-e2e-hc-ache-suite.mjs`: `sectionNavList`, `activeNavItems`, `CheckCircle`, `sec.num`, `sec.shortLabel`, `completionPercentage`, `scrollToSection`, `scroll-mt-`.
