## 2026-08-24T06:41:05Z
You are a Spec Miner subagent tasked with extracting the complete specification for the Multi-Device Simulator, WCAG 2.2 Touch-Target Accessibility Auditing, and Mock Component Sandbox for the UI Design Studio (`public/ui-design-studio.html`).

Working directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork_preview_spec_miner_survey_3
Project root: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Original request: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md

Your mission:
1. Read ORIGINAL_REQUEST.md first.
2. Formulate the comprehensive specification for:
   - Multi-Device Simulator: Device viewport presets (Desktop: 1440x900 / 100%, Tablet: 768x1024, Mobile: 375x812), landscape/portrait orientation toggle, device bezel frame rendering (phone notch, tablet frame, desktop browser bar), and custom drag-to-resize viewport handles.
   - WCAG 2.2 Touch-Target Sizing & Live Audit Overlay: Interactive toggle to highlight all clickable elements (buttons, inputs, dropdowns, tabs, chips), showing green check for >= 44x44px hit targets and red/amber warning badges with exact pixel dimensions for failing targets, plus auto-fix density toggle.
   - Hospital Component Sandbox: Interactive mock medical components:
     1. Patient Vital Monitor (Heart rate ECG curve, SpO2, Blood Pressure with live pulse animation)
     2. Medication Dispenser / Prescriptions Checklist (Clickable dosage toggles, status pills, dispense modal)
     3. Bedside Clinical Chart / SOAP Note Editor (Tabbed assessment, quick symptom tags, save action)
     4. Shift Roster & Staff Schedule (Role badges, time slots, interactive shift reassignment)
     5. Emergency Alert & Code Blue Banner (High-urgency flashing/pulsing alert card with acknowledgment button)
   - Integration & Testability: Standalone HTML/JS architecture, E2E testability hooks (data-testid attributes, DOM selectors), zero external runtime crash dependencies.
3. Write your complete specification to `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork_preview_spec_miner_survey_3\survey_simulator_a11y.md` and create `handoff.md`.
4. Send a completion message back to the parent orchestrator with your report path.
