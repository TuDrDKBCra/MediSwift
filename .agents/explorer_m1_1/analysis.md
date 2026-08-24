# R1: Deep Codebase & Architecture Analysis Report
**Project:** MedicaCiudad (Hospital Information System & Electronic Medical Record)  
**Investigator:** Explorer 1 (Teamwork Agent)  
**Date:** 2026-08-22  
**Milestone:** M1 — Survey & Technical Investigation  

---

## Executive Summary

MedicaCiudad is a Hospital Information System (HIS) and Electronic Medical Record (EMR) web application built on **React 19.2.6**, **TypeScript 6.0.2**, **Vite 8.0.12**, and **Tailwind CSS 3.4.19**, backed by **Firebase** (Authentication, Firestore, Storage).

While the application demonstrates high static type coverage (0 `@ts-ignore` directives and minimal `any` types across 23,419 lines of source code), it exhibits major architectural liabilities:
1. **Monolithic God Component Architecture**: `App.tsx` (1,093 lines) and `HistoriaClinicaSuite.tsx` (1,087 lines) centralize massive state, 12 simultaneous Firestore real-time listeners, 15 modal dialogues, and extensive prop drilling without a global State Context or Client Router.
2. **ESLint & React Hooks Violations**: **78 lint problems (76 errors, 2 warnings)** across 46 files, prominently including **28 `react-hooks/set-state-in-effect` errors**, 4 ref mutations during render, 4 render-purity violations (`Date.now()`), and unhandled catch blocks.
3. **Severe Bundle & Performance Bottlenecks**: Initial JavaScript bundle size is **2.23 MB uncompressed** (main entry chunk alone is **1.28 MB minified**), caused by **zero route/view-level code splitting (`React.lazy`)**, loading heavy export engines (`docx`, `xlsx`, `pdf-lib`, `pptxgenjs`) on initial application boot.
4. **Local Storage & PHI Exposure**: Unencrypted patient clinical records and credentials are written to browser `localStorage` and `sessionStorage` to bridge to an external pop-up system (`Ache-Swift`), posing substantial HIPAA / NOM-024 privacy risks.

---

## 1. Automated Code Metrics & Execution Logs

### 1.1 Summary Matrix

| Metric Category | Value | Status / Impact |
| :--- | :--- | :--- |
| **Total Source Files (`src/`)** | **151 files** | Medium size codebase |
| **Total Lines of Code (`src/`)** | **23,419 LOC** | High density, complex domain logic |
| **TypeScript Strictness** | `--strict` clean (0 errors) | `"strict": true` missing in `tsconfig.app.json` |
| **Direct `: any` Type Annotations** | **1** (`PdfExportService.ts:83`) | Excellent typing discipline |
| **Type Assertions (`as any`)** | **1** (`ReportsView.tsx:267`) | High type safety |
| **`@ts-ignore` / `@ts-nocheck`** | **0** | Clean compile without suppressions |
| **ESLint Execution Output** | **76 Errors, 2 Warnings** (46 files) | **FAIL** (exited code 1) |
| **Main JS Entry Bundle** | **1,286.33 kB** (minified) / **365.05 kB** (gzip) | **CRITICAL** (Exceeds Vite 1200 kB limit) |
| **Total Production JS Footprint** | **2,232.88 kB** | Heavy initial payload |
| **Build Time** | **44.76s** | Moderate |

---

### 1.2 Automated Linting Execution Log (`npm run lint` / `eslint .`)

```text
Command: npx eslint .
Exit Code: 1 (Failed)
Total Problems: 78 (76 errors, 2 warnings)
Files with Violations: 46

Rule Breakdown:
- react-hooks/set-state-in-effect: 28 errors
- @typescript-eslint/no-unused-vars: 14 errors
- no-useless-escape: 5 errors
- react-hooks/purity: 4 errors
- react-hooks/refs: 4 errors
- no-empty: 4 errors
- null (Script Syntax Errors): 4 errors (update_aseguradoras.mjs, update_chubbFill.mjs)
- react-refresh/only-export-components: 3 errors
- preserve-caught-error: 3 errors
- @typescript-eslint/no-explicit-any: 2 errors
- no-useless-assignment: 2 errors
- prefer-const: 2 errors
- react-hooks/exhaustive-deps: 2 warnings
- no-control-regex: 1 error
```

#### Key Verbatim ESLint Violations:

1. **Cascading Re-render Pattern (`react-hooks/set-state-in-effect` - 28 occurrences)**:
   - `src/hooks/useUsers.ts:45:7`: Calling `setUsers([])` synchronously inside `useEffect`.
   - `src/hooks/usePatients.ts:28:7`: Calling `setPatients([])` synchronously inside `useEffect`.
   - `src/hooks/useChat.ts:22:7`: Calling `setMessages([])` synchronously inside `useEffect`.
   - `src/hooks/useMedStock.ts:40:7`: Calling `setMedStock([])` synchronously inside `useEffect`.
   - `src/views/AppCustomizerView.tsx:70:19`: `if (!loading) setLocalConfig(globalConfig);` inside `useEffect`.
   - `src/views/GeneralSettingsView.tsx:24:19`: `if (!loading) setLocal(globalConfig);` inside `useEffect`.

2. **Impure Render Functions (`react-hooks/purity` - 4 occurrences)**:
   - `src/hooks/useSystemControl.ts:50:7` & `50:61` & `54:7`: Calling `Date.now()` during render evaluation.

3. **Ref Mutation During Render (`react-hooks/refs` - 4 occurrences)**:
   - `src/hooks/useSessionSecurity.ts:47-49`: Mutating `onSoftLockRef.current`, `onHardLogoutRef.current`, `showWarningRef.current` during render.
   - `src/hooks/useInactivityTimeout.ts:18:3`: Mutating `onTimeoutRef.current` during render.

---

### 1.3 Production Build Output (`npm run build`)

```text
> mediswift-hospital@0.0.0 build
> npm run build:cie10 && tsc -b && vite build

> mediswift-hospital@0.0.0 build:cie10
> node scripts/build-cie10-catalog.mjs
Descargando catálogo CIE-10…
Listo: 10982 códigos → public/data/cie10-catalog.json (~628 KB)

vite v8.0.16 building client environment for production...
transforming...✓ 1970 modules transformed.
rendering chunks...
dist/index.html                               2.05 kB │ gzip:   0.75 kB
dist/assets/index-ZVfnYrBN.css               82.49 kB │ gzip:  14.28 kB
dist/assets/rolldown-runtime-Bh1tDfsg.js      0.56 kB │ gzip:   0.36 kB
dist/assets/vendor-icons-BibtoDvf.js         24.15 kB │ gzip:   8.85 kB
dist/assets/vendor-docs-DhHRJx3f.js          80.77 kB │ gzip:  25.66 kB
dist/assets/vendor-pdf-CgWrUVrP.js          420.05 kB │ gzip: 175.59 kB
dist/assets/vendor-xlsx-JXVFgm9T.js         421.19 kB │ gzip: 140.47 kB
dist/assets/index-QMvWeJEU.js             1,286.33 kB │ gzip: 365.05 kB

(!) Some chunks are larger than 1200 kB after minification. Consider:
- Using dynamic import() to code-split the application
✓ built in 44.76s
```

---

## 2. Deep Architectural & Code Organization Audit

### 2.1 File & Module Distribution

```text
src/
├── assets/          (Brand assets & theme configurations)
├── components/      (62 files - Layout, UI, Modals, Tabs)
│   ├── analytics/   (7 modules - Executive Cockpit, Epidemiology, Triage, Revenue Cycle)
│   ├── clinical/    (2 modules - HistoriaClinicaSuite [1,087 LOC], AcheSwiftLauncher)
│   ├── comms/       (1 module - UserProfileModal)
│   ├── layout/      (8 modules - Header, HomeDashboard, PatientBanner, Nav)
│   ├── pharmacy/    (6 modules - MedPicker, PosologyCombobox, Inventory)
│   └── ui/          (HisPanel)
├── constants/       (13 files - Catalogs, Roles, Permissions, Navigation, POSOLOGY)
├── data/            (2 files - CIE-10 JSON data, seed pharmacy inventory)
├── hooks/           (19 custom hooks - Auth, Patients, MedStock, Chat, Presence, etc.)
├── lib/             (1 file - firebase.ts)
├── services/        (clinicalEngine with 6 submodules, PdfExportService)
├── theme/           (hospitalTheme.ts)
├── types/           (8 files - auth, clinical, nom004, pharmacy, settings, comms, cie10)
├── utils/           (20 utility files - print.ts [772 LOC], docx, templates, math)
└── views/           (10 views - Pharmacy, Patients, Reports, UsersAdmin, Settings, etc.)
```

### 2.2 Top 15 Largest Files in Source Code

| Rank | File Path | Lines | Size (Bytes) | Primary Responsibility |
| :---: | :--- | :---: | :---: | :--- |
| 1 | `src/App.tsx` | **1,093** | 43,780 | God root component: all state, listeners & routing |
| 2 | `src/components/clinical/HistoriaClinicaSuite.tsx` | **1,087** | 50,420 | EMR clinical form suite, NOM-004 audits & autosave |
| 3 | `src/utils/print.ts` | **772** | 28,060 | HTML string concatenation print templates |
| 4 | `src/views/PharmacyView.tsx` | **589** | 25,810 | Pharmacy inventory & dispensing dashboard |
| 5 | `src/views/UsersAdminView.tsx` | **485** | 21,127 | User & role management table |
| 6 | `src/views/ReportsView.tsx` | **470** | 18,543 | Hospital operations & clinical reports |
| 7 | `src/components/SignosVitalesTab.tsx` | **406** | 16,484 | Vital signs entry, history & triage calculations |
| 8 | `src/components/FinanzasTab.tsx` | **399** | 16,162 | Patient financial charges, payments & quotes |
| 9 | `src/views/ChatView.tsx` | **378** | 16,812 | Internal hospital staff instant messaging |
| 10 | `src/utils/historiaClinicaDocx.ts` | **347** | 13,042 | Microsoft Word (docx) file generation engine |
| 11 | `src/hooks/useAuth.ts` | **329** | 10,929 | Firebase Auth, session persistence, profile sync |
| 12 | `src/views/AppCustomizerView.tsx` | **320** | 14,864 | Visual styling, hospital logo & color customizer |
| 13 | `src/components/PatientVisitHub.tsx` | **319** | 12,397 | Patient timeline, quick status transitions & notes |
| 14 | `src/utils/resumenEngine.ts` | **318** | 12,716 | Clinical summary builder for insurance claims |
| 15 | `src/components/RecetaTab.tsx` | **316** | 12,636 | Prescription builder & medication posology |

---

## 3. Structural & Architectural Deficiencies

### 3.1 Monolithic God Component (`App.tsx`)
`App.tsx` contains 1,093 lines of highly entangled code that violates the Single Responsibility Principle:
- **19 `useState` hooks**: Managing modals (`showReceptionModal`, `showPatientEditModal`, `showPasswordModal`, `showRolePreview`, `showDeleteConfirmation`, etc.), active tabs, selected patient IDs, filters, search terms, and notifications.
- **12 simultaneous Firestore listeners**: Hooks (`usePatients`, `useMedStock`, `useUsers`, `usePharmacyRequests`, `useStaffDirectory`, `usePresence`, `useChat`, `useAnnouncements`, `useSystemControl`, `useServicePrices`, `useInsurerFormats`, `useAppConfig`) are instantiated immediately at the root level upon user login.
- **No Global Context**: Zero React Contexts are used. Data and mutation callbacks are drilled through 4 to 5 component levels.
- **State Churn & Re-renders**: Every incoming chat message, pharmacy request status change, or search keystroke forces React to re-evaluate the entire `App` component tree.

### 3.2 Lack of Client-Side Routing
The application lacks a standard router (e.g., `react-router-dom` or `@tanstack/react-router`):
- Navigation is simulated using an internal state variable: `const [activeSection, setActiveSection] = useState(...)`.
- **Consequences**:
  - The URL is perpetually fixed to `/`.
  - Clinicians cannot bookmark specific patients or clinical views (e.g., `http://hospital/pacientes/P-1002/historia-clinica`).
  - Browser Back and Forward buttons do not work; clicking "Back" exits the application completely.
  - Page refresh loses active sub-navigation state.

### 3.3 Over-Subscription of Real-Time Firestore Listeners
Every connected client maintains up to 12 active Firestore `onSnapshot` connections simultaneously, regardless of role or active screen:
- A receptionist on the Reception desk is actively receiving real-time Firestore updates for Pharmacy stock (`medStock`), clinical price lists, hospital announcements, and user profiles.
- This creates unnecessary network traffic, excessive Firestore read quota consumption, battery drain on mobile tablets, and CPU churn.

### 3.4 Unsafe Patient Data Bridges (`AcheSwiftLauncher.tsx`)
In `src/components/clinical/AcheSwiftLauncher.tsx` (lines 36-55):
- The application transfers full patient records (Name, Age, Gender, DOB, Diagnosis, Vital Signs, Insurance Policy #) by serializing raw JSON into `localStorage.setItem('ache_swift_patient_payload', ...)` and `sessionStorage`.
- It also writes hardcoded Firebase project credentials and anonymous authentication tokens to `localStorage.setItem('hc_firebase_config_v1', ...)`.
- **Risk**: Storing unencrypted Protected Health Information (PHI) in client `localStorage` is accessible to third-party browser extensions and scripts, violating NOM-024 and HIPAA privacy guidelines.

### 3.5 Dirty Workspace & Root Clutter
The root project directory contains over 25 obsolete migration and fix scripts from prior development cycles (`fix_app.mjs`, `fix_aseguradoras.mjs`, `fix_fetch.mjs`, `update_app3.mjs`, `full_app_tsx.txt`, `app_tsx_backup.txt`, `tmp_hc_filled.docx`, `test_qualitas.pdf`, etc.):
- Two of these files (`update_aseguradoras.mjs`, `update_chubbFill.mjs`) have invalid unicode escapes that cause ESLint parser crashes.
- A sensitive Firebase private key `serviceAccountKey.json` resides directly in the root directory.

---

## 4. Performance & Bundle Optimization Analysis

### 4.1 Bundle Decomposition
Production build analysis reveals an uncompressed client payload of **2,232.88 kB**:
1. `dist/assets/index-QMvWeJEU.js`: **1,286.33 kB** (Main Application Logic + Firebase SDK + React Core)
2. `dist/assets/vendor-xlsx-JXVFgm9T.js`: **421.19 kB** (SheetJS / Excel parser)
3. `dist/assets/vendor-pdf-CgWrUVrP.js`: **420.05 kB** (PDF-Lib engine)
4. `dist/assets/vendor-docs-DhHRJx3f.js`: **80.77 kB** (Docx / PizZip / Docxtemplater)
5. `dist/assets/vendor-icons-BibtoDvf.js`: **24.15 kB** (Lucide React icons)
6. `dist/assets/index-ZVfnYrBN.css`: **82.49 kB** (Tailwind CSS)

### 4.2 Critical Performance Deficiencies
1. **Zero Route-Based Code Splitting (`React.lazy`)**:
   Every view is imported statically at the top of `App.tsx`.
2. **Eager Loading of Heavy Export Libraries**:
   Libraries like `docx`, `docxtemplater`, `pizzip`, `pdf-lib`, `pptxgenjs`, and `xlsx` are bundled into chunks that load upfront on initial app boot, rather than dynamically imported only when a user clicks "Exportar PDF" or "Descargar Excel".
3. **Vite Warning Masking**:
   In `vite.config.ts`, `chunkSizeWarningLimit: 1200` was explicitly set to suppress the default 500 kB chunk warning instead of resolving bundle splitting.
4. **Development CPU Churn**:
   `vite.config.ts` has `server.watch.usePolling: true` with a 1-second interval, leading to excessive background CPU consumption in local development environments.

---

## 5. Concrete Actionable Recommendations

### Phase 1: Linting, React 19 Compliance & Workspace Hygiene (Immediate)
1. **Resolve ESLint 28 `set-state-in-effect` Violations**:
   - Refactor hooks (`useUsers`, `usePatients`, `useMedStock`, `useChat`, `useCie10Catalog`, etc.) to initialize state conditionally or compute derived values during render rather than firing synchronous `setState` in `useEffect`.
2. **Fix Impure Render & Ref Violations**:
   - Move `onTimeoutRef.current = onTimeout` and `onSoftLockRef.current = onSoftLock` into `useEffect` or `useLayoutEffect`.
   - Compute `isNoticePeriod` and `isSuspended` in `useSystemControl` using a stable timestamp or memoized clock state.
3. **Clean Root Directory & Exclude Legacy Scripts**:
   - Move or delete the 25+ loose `.mjs`, `.cjs`, `.txt`, `.docx` files from the project root.
   - Secure `serviceAccountKey.json` outside the client repository.
   - Update `eslint.config.js` to strictly ignore all non-source scripts.

### Phase 2: Architecture & State Management Refactoring (Structural)
1. **Implement React Context Architecture**:
   - Create dedicated context providers:
     - `AuthContext`: Authentication, user profile, role preview, permissions.
     - `PatientContext`: Active patient list, selected patient, patient CRUD, status mutations.
     - `PharmacyContext`: Inventory stock, pending requests, dispensing actions.
     - `ThemeContext`: Dark/light mode, custom branding colors, fonts.
     - `NotificationContext`: Toast alerts, system banners, suspension notices.
2. **Decompose `App.tsx`**:
   - Split `App.tsx` from 1,093 lines into modular container components:
     - `AppShell.tsx`: Global layout, navigation bars, header.
     - `ModalContainer.tsx`: Centralized modal manager.
     - `ClinicalSection.tsx`: Emergency / inpatient clinical workflow.
3. **Introduce Client-Side Routing**:
   - Install and configure `react-router-dom` (or `@tanstack/react-router`).
   - Define canonical REST-like URLs (`/inicio`, `/urgencias/:patientId/:tab`, `/farmacia`, `/pacientes`, `/reportes`, `/usuarios`, `/comunicacion`, `/configuracion`).

### Phase 3: Performance, Lazy Loading & Lazy Subscriptions (Performance)
1. **Route-Level Code Splitting**:
   - Wrap all views and heavy modal suites in `React.lazy()` and `<Suspense fallback={<LoadingSpinner />}>`.
2. **Dynamic Utility Imports**:
   - Convert `PdfExportService.ts`, `historiaClinicaDocx.ts`, and `AnalyticsExportTools.ts` to use dynamic `import('pdf-lib')`, `import('docx')`, and `import('xlsx')` on demand.
   - Reduces initial JavaScript load by over **1.2 MB**, dropping entry bundle to < 350 kB.
3. **On-Demand Firestore Listeners**:
   - Mount Firestore `onSnapshot` listeners only when their respective views/components are active.

### Phase 4: TypeScript Strict Configuration
1. Update `tsconfig.app.json`:
   ```json
   {
     "compilerOptions": {
       "strict": true,
       "noImplicitAny": true,
       "strictNullChecks": true,
       "strictFunctionTypes": true,
       "noImplicitThis": true,
       "useUnknownInCatchVariables": true
     }
   }
   ```
2. Integrate runtime data validation using **Zod** for Firestore documents, ensuring strict type boundaries between cloud data and UI components.

---
*Report generated by Explorer 1 — Teamwork Architecture & Codebase Auditor.*