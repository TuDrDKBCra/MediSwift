# Dispatch: Survey 1 — Architecture, Auth & Routing, Patient/Queue Models

## Objective
Survey the MediSwift codebase for:
1. Routing and Authentication Architecture:
   - How routes are defined (e.g. React Router v6 in `src/App.tsx` or similar).
   - How authentication guards work (Protected routes, AuthContext, public routes).
   - How to safely add a public, unauthenticated route `/kiosco/:id` for waiting room displays / mobile phones without triggering global auth redirects, while strictly ensuring zero clinical data or diagnoses are exposed.
2. Patient, Admission, Urgencias, and Queue Data Models:
   - Where patient data is stored in Firestore and typed in TypeScript (e.g. `src/types/`, `src/services/`, etc.).
   - Current queue status, triage status, and room assignment fields.
   - What fields exist vs what needs to be added for queue tracing and public display.

## Authoritative Requirements
Read: `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md` (specifically under `## 2026-09-18T09:22:00Z`).

## Output
Write your findings and recommendations to:
`C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey7_1\survey_report.md`

## 2026-09-18T09:31:00Z
Survey the MediSwift codebase for:
1. Routing and Authentication Architecture (React Router, auth guards, how to implement an unauthenticated public route `/kiosco/:id` safely without auth redirect and strictly omitting clinical notes/diagnoses).
2. Patient, Admission, Urgencias, and Queue Data Models in Firestore / TypeScript.
Document findings in survey_report.md in working directory, and write handoff.md with complete evidence. Always send a message to parent when finished.
