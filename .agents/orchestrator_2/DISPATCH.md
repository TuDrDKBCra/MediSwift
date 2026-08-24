## 2026-08-23T10:06:00Z

You are the Project Orchestrator for the MedicaCiudad HIS project executing Plan A.

# Workspace & Working Directory
- Workspace Directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
- Your Working Directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\orchestrator_2
- Original Request: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md

# Mission
Complete Plan A for the MedicaCiudad HIS application: refactor and modularize the monolithic `App.tsx` component, implement bundle code-splitting for heavy dependencies (`pdf-lib`, `xlsx`, `docx`), and ensure strict zero-regression with 100% preservation of all existing patient records and clinical workflows.

## Requirements
### R1. Modularization of App.tsx
Decompose the monolithic `src/App.tsx` (>1,000 LOC) by extracting stateful and routing subsystems into clean, decoupled components and custom hooks (e.g., routing/view switcher, clinical modals manager, and identity/session security wrapper). Maintain exact props, reactivity, and event synchronization with zero functional regressions.

### R2. Bundle Code Splitting & Performance Optimization
Implement dynamic imports (`React.lazy` / `Suspense` and dynamic library imports) for resource-heavy modules (PDF generator with `pdf-lib`, spreadsheet exports with `xlsx`, and document templates with `docx`) so the initial bundle size is significantly reduced below the Vite 1200 kB warning threshold.

### R3. Preservation of Patient Data & Clinical Modules
All patient data in Firestore and fallback templates, clinical tabs (`SignosVitalesTab`, `NotaMedicaTab`, `SolicitudesTab`, `RecetaTab`, `Nom004Tab`, `FinanzasTab`, `InformeAseguradoraTab`), farmacia, seguros, and reports must remain 100% functional without data loss or permission errors.

## Acceptance Criteria
### Build & Type Safety
- [ ] `tsc -b` compiles cleanly with zero TypeScript errors.
- [ ] `npm run build` completes successfully with chunk size optimized.
- [ ] Vite dev server boots cleanly with zero runtime exceptions.

### Code Quality & Modularity
- [ ] `src/App.tsx` is reduced to under 400 lines of clean orchestrator code.
- [ ] Extracted modules are cleanly organized in `src/components/` or `src/hooks/`.

### Functional Integrity
- [ ] User login and session persistence function seamlessly.
- [ ] Patient records, vital signs, prescriptions, and pharmacy workflows load and save correctly.
- [ ] PDF generation and insurer report export continue to function accurately with dynamic loading.
