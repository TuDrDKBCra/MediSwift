# Handoff Report: Multi-Device Simulator, WCAG 2.2 Accessibility Auditing, & Mock Medical Sandbox Specification

**Author**: `teamwork_preview_spec_miner_survey_3`  
**Working Directory**: `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork_preview_spec_miner_survey_3`  
**Target Specification Document**: `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork_preview_spec_miner_survey_3\survey_simulator_a11y.md`  
**Parent Orchestrator ID**: `9b9fe787-b519-4750-b1c7-4385a169628d`  
**Handoff Type**: Hard Handoff (Task Complete)

---

## 1. Observation

1. **Original Request (`ORIGINAL_REQUEST.md`)**:
   - Lines 12–17: Specified building an interactive multi-device UI/UX overhaul and standalone design system showcase HTML app (`public/ui-design-studio.html`).
   - Line 15: *"R1: Responsive Optimization & Clickable Target Sizing (Desktop, Tablet, Mobile) - WCAG 2.2 touch-target compliance (>= 44x44px hit areas on touchscreens, streamlined density on desktop, prevent horizontal overflows/wrapping glitches)."*
   - Line 16: *"R2: Standalone Interactive UI Design Studio (`public/ui-design-studio.html`) - Multi-device simulator, 5 curated open-source templates, deep live customizer controls (palette, radius, density, typography), live interactive hospital component sandbox, one-click theme exporter (CSS/Tailwind/JSON)."*
   - Lines 21–25: Acceptance criteria requiring multi-device preview frame (Desktop, Tablet, Mobile presets + custom drag resizing), live interactive hospital mock components, zero external build breakages, and clean test runs.

2. **Codebase Architecture & Existing Medical Workflows**:
   - `src/components/SignosVitalesTab.tsx`: Observed clinical variables (`ta`, `fc`, `satO2`, `temp`, `fr`, Glasgow coma scale `gcsEye/gcsVerbal/gcsMotor`, EVA pain scale `evaDolor`, PAM calculation formula `(2 * pad + pas) / 3`, and shock index calculation `fc / pas`).
   - `src/constants/institution.ts`: Institutional branding and hospital domain rules (`mediswift.com`, NOM-004 compliance).
   - `src/constants/brandMeta.ts`: Brand constants (`MediSwift Hospital`, `HIS Urgencias`).
   - `public/ache-swift/index.html`: Observed standalone client-side architectures, PWA configurations, and embedded SVG icons.

3. **Domain Accessibility & Clinical Requirements**:
   - WCAG 2.2 Success Criterion 2.5.8 (Target Size (Minimum) Level AA, requiring $\ge 24\times 24\text{px}$) and touch-screen accessibility standards (Apple HIG / Android Material 3 requiring $\ge 44\times 44\text{px}$ or $\ge 48\times 48\text{px}$).
   - Mexican healthcare standards (NOM-004-SSA3-2012 for electronic clinical records and evolution notes; NOM-016-SSA3-2012 for hospital infrastructure and nursing staff ratios).

---

## 2. Logic Chain

1. **Step 1 (Simulator Requirements Extraction)**:  
   *Based on Observation 1 and 2*, the multi-device simulator must provide instant preset switches (Desktop: 1440×900, Tablet: 768×1024, Mobile: 375×812, Fluid: 100%), orientation swapping (portrait/landscape), hardware bezels (phone notch/home indicator, tablet border, macOS browser chrome), and continuous drag-to-resize handles (East, South, South-East) with a live floating dimension HUD.

2. **Step 2 (WCAG 2.2 Live Audit Overlay)**:  
   *Based on Observation 1 and 3*, interactive elements must be evaluated against three tiers:
   - Green (Pass $\ge 44\times 44\text{px}$)
   - Amber (Warning $24\text{px} - 43\text{px}$)
   - Crimson (Failure $< 24\text{px}$)
   The live DOM crawler scans buttons, inputs, tabs, chips, and links, overlaying exact pixel dimensions and computing a real-time scorecard HUD. The auto-fix density toggle injects `.a11y-touch-enforced` rules, immediately turning failing targets into green passing targets.

3. **Step 3 (Clinical Sandbox Components)**:  
   *Based on Observation 1 and 2*, five interactive hospital components must be modeled:
   - **Patient Vital Monitor**: HTML5 Canvas real-time ECG waveform with P-Q-R-S-T curves, dynamic hemodynamics (FC, SpO2, NIBP, PAM, Shock Index, Temp), rhythm selector (Normal, Tachycardia, Bradycardia, V-Fib), and alarm silence.
   - **Medication Dispenser / Prescriptions Checklist**: Dosage toggles, route selectors, clickable status pills (Pendiente, En Proceso, Administrado, Omitido), and 5-Rights electronic dispense modal with nurse PIN verification.
   - **Bedside SOAP Note Editor**: Tabbed S-O-A-P navigation, 1-click clinical symptom chips, CIE-10 diagnosis search/tags, and NOM-004 note save action with signed timestamp.
   - **Shift Roster & Staff Schedule**: Ward shift boards (Emergency, UCI, Floor 3), role-based badges (Adscrito, Residente, Jefa, Enfermero, Camillero), staff reassignments, and live nurse-to-patient ratio indicators.
   - **Emergency Alert & Code Blue Banner**: High-contrast flashing alert card, Code Blue / Red / Gold / Trauma selector, ticking elapsed timer, Web Audio synthesized chimes, response team acknowledgment, and resolution modal.

4. **Step 4 (Testability & Architecture Integrity)**:  
   *Based on Observation 1, 2, and 3*, to guarantee zero external build breakages and full E2E automation support, the specification defines a complete `data-testid` schema and a typed global JavaScript API `window.DesignStudio` for programmatic state querying and mutation.

---

## 3. Caveats

- **Web Audio Autoplay Policy**: Browsers require a user gesture before starting the Web Audio `AudioContext`. In the Emergency Alert component, audio alarm chimes are muted by default (`🔇`) and require a 1-click user interaction to activate.
- **Dynamic Resizing Performance**: Dragging viewport handles triggers frequent layout recalculations. The specification dictates that the live audit overlay updates must be throttled with `requestAnimationFrame` to ensure 60 FPS performance.
- No other caveats; the specification is complete, self-contained, and fully documented.

---

## 4. Conclusion

The specification for the Multi-Device Simulator, WCAG 2.2 Touch-Target Accessibility Auditing, and Mock Component Sandbox is fully formulated, documented, and published at:
`C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork_preview_spec_miner_survey_3\survey_simulator_a11y.md`

All 15 discovered features, 14 edge cases, DOM `data-testid` selectors, and `window.DesignStudio` API contracts are mapped in detail.

---

## 5. Verification Method

1. **Inspect Specification Document**:
   - Open and review `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork_preview_spec_miner_survey_3\survey_simulator_a11y.md`.
2. **Verify Required Coverage Areas**:
   - Multi-Device Simulator (Presets, Orientation, Bezels, Drag Handles, Zoom Scale): Section 3.
   - WCAG 2.2 Touch-Target Auditing (Thresholds, Crawler, Badges, Scorecard, Auto-Fix Density): Section 4.
   - Hospital Component Sandbox (5 Medical Components): Section 5.
   - Standalone Architecture, `data-testid` Schema, & `window.DesignStudio` API: Section 6.
   - Features Discovered Table & Edge Cases Matrix: Sections 7 & 8.
3. **Invalidation Conditions**:
   - Any missing mock component or missing touch-target tier ($< 24\text{px}$, $24-43\text{px}$, $\ge 44\text{px}$) invalidates compliance.
