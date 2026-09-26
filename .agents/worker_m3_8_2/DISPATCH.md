# Dispatch: Worker M3 (Executive Analytics Dashboard)

## Mandatory Context
- Working Directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m3_8_2
- Project Root: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
- Original Request: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md (under ## 2026-09-18T09:22:00Z)
- Project Architecture: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\orchestrator_8\PROJECT.md
- Explorer M3 Blueprint: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_m3_8_2\handoff.md

## Mandatory Integrity Warning
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## Write Ownership Boundaries
You exclusively own:
- `src/services/analytics/executiveAnalyticsEngine.ts`
- `src/components/analytics/ExecutiveAnalyticsDashboard.tsx`
- `src/components/analytics/AnalyticsExecutiveCockpit.tsx`
- Installation of `chart.js` (and updates to `package.json` / `package-lock.json`)
Do NOT modify files owned by other milestones.

## Implementation Tasks
1. Read `explorer_m3_8_2/handoff.md` carefully for exact mathematical formulas, contracts, and specifications.
2. Create `src/services/analytics/executiveAnalyticsEngine.ts`:
   - Pure calculation functions without DOM/browser dependencies:
     - `computeAverageWaitTimeUrgencias(patients)`
     - `computeAdmissionRate(patients)`
     - `computeMedicationConsumption(patients)`
     - `computeExecutiveMetricsSummary(patients, medStock)`
   - Full resilience to `null`, `undefined`, empty arrays, and corrupted records (returning 0 or [] without throwing).
3. Install `chart.js` (`npm install chart.js`).
4. Create `src/components/analytics/ExecutiveAnalyticsDashboard.tsx`:
   - Use Chart.js canvas elements to render:
     - Average wait time distribution
     - Inpatient admission rate vs outpatient
     - Medication consumption volume
   - Include KPI cards and visual empty state fallback (`patients.length === 0`).
   - Clean up chart instances in `useEffect`.
5. Update `src/components/analytics/AnalyticsExecutiveCockpit.tsx`:
   - Make `patients?: Patient[]` optional/safe (`const safePatients = Array.isArray(patients) ? patients.filter(Boolean) : [];`).
   - Integrate `ExecutiveAnalyticsDashboard` inside the Cockpit.
6. Run verification:
   `node scripts/verify-r3-analytics.mjs`
   Ensure 5/5 tests pass in `Mode: LIVE` (NOT `CONTRACT_HARNESS`).
7. Write your handoff report to `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m3_8_2\handoff.md`.

## 2026-09-18T13:47:49Z
<USER_REQUEST>
You are Worker M3 (teamwork_preview_worker) implementing Milestone 3: Executive Analytics Dashboard for the MediSwift project.

Mandatory reading:
Read the authoritative request in:
C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md (specifically under ## 2026-09-18T09:22:00Z)
Read the project architecture in:
C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\orchestrator_8\PROJECT.md
Read the Explorer M3 Blueprint in:
C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_m3_8_2\handoff.md
Read your dispatch assignment in:
C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m3_8_2\DISPATCH.md

Your working directory is:
C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m3_8_2

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Write Ownership Boundaries:
You exclusively own:
- src/services/analytics/executiveAnalyticsEngine.ts
- src/components/analytics/ExecutiveAnalyticsDashboard.tsx
- src/components/analytics/AnalyticsExecutiveCockpit.tsx
- package.json / package-lock.json (for chart.js installation)
DO NOT modify files owned by other milestones.

Tasks:
1. Implement `src/services/analytics/executiveAnalyticsEngine.ts` with pure calculation functions:
   - `computeAverageWaitTimeUrgencias(patients)`
   - `computeAdmissionRate(patients)`
   - `computeMedicationConsumption(patients)`
   - `computeExecutiveMetricsSummary(patients, medStock)`
   Handle null, undefined, empty array, and partial records defensively without throwing.
2. Install chart.js via `npm install chart.js`.
3. Implement `src/components/analytics/ExecutiveAnalyticsDashboard.tsx` with Chart.js canvas elements for wait time distribution, admission rate, and medication consumption. Implement complete empty state fallback with zeroed KPI cards when datasets are empty. Clean up charts on unmount.
4. Harden `src/components/analytics/AnalyticsExecutiveCockpit.tsx` to accept optional `patients?: Patient[]` and safely handle null/undefined arrays without crashing.
5. Run tests:
   `node scripts/verify-r3-analytics.mjs`
   Verify that 5/5 tests pass in `Mode: LIVE`.
6. Write your handoff report to:
   C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m3_8_2\handoff.md
7. Report completion to your parent with a concise message referencing handoff.md.
</USER_REQUEST>
