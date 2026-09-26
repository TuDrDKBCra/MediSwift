# Handoff Report: Survey 1 — Routing, Auth & Patient/Queue Data Models
**Agent**: `explorer_survey7_1`  
**Working Directory**: `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey7_1`  
**Recipient**: `parent` (`6f36267f-06be-4816-af8d-d85a7fbd5411`)  
**Date**: 2026-09-18  

---

## 1. Observation

1. **Routing Framework Absence**:
   - In `package.json`, `dependencies` lists `"react": "^19.2.6"`, `"react-dom": "^19.2.6"`, and various utilities, but **does not contain** `react-router` or `react-router-dom`.
   - In `src/main.tsx` lines 10-16:
     ```tsx
     createRoot(document.getElementById('root')!).render(
       <StrictMode>
         <ThemeProvider>
           <App />
         </ThemeProvider>
       </StrictMode>,
     )
     ```
   - In `src/App.tsx` lines 101-119, navigation is handled by a custom state hook `useAppNavigation` (`activeSection`, `activeTab`, `selectedPatientId`, `pushHistory`, `goBack`, `goForward`).
   - Deep-linking is checked in `src/hooks/useAppNavigation.ts` line 17:
     ```ts
     const value = new URLSearchParams(window.location.search).get('modulo');
     ```

2. **Global Auth Guard Behavior**:
   - In `src/App.tsx` lines 384-399, the application wraps everything inside `<AppSecurityBoundary ...>`.
   - In `src/components/layout/AppSecurityBoundary.tsx` lines 54-78:
     ```tsx
     const showSplash = !minSplashElapsed || (isLoadingSession && !isAuthenticated);
     if (showSplash) {
       return <SplashScreen />;
     }

     if (!isAuthenticated || !profile || !role || !effectiveRole || !uiProfile) {
       return (
         <LoginScreen
           onLogin={onLogin}
           onDemoLogin={onDemoLogin}
           error={loginError ?? profileError ?? authError}
           loading={loginLoading || isLoadingSession}
         />
       );
     }
     ```
   - Any request to `/kiosco/:id` will currently evaluate `isAuthenticated === false` and unconditionally render `<LoginScreen />` or `<SplashScreen />`.

3. **Firestore Security Rules & Collection Permissions**:
   - In `firestore.rules` lines 49-54:
     ```
     match /patients/{patientId} {
       allow read: if isActiveUser();
       allow create: if clinicalWriter();
       allow update: if clinicalWriter();
       allow delete: if false;
     ```
   - `isActiveUser()` in line 17-21 requires `request.auth != null` and `userData().activo == true`.
   - Firestore security rules evaluate at the whole document level; there are no field-level read masks. Unauthenticated clients attempting to read `/patients/{id}` directly will receive a Firestore permission-denied error. If `/patients` were opened to public read, all confidential clinical notes (`historiaClinicaNom004`, `notaMedica`), diagnoses, vital signs, and CURP would be exposed to anonymous callers.

4. **Patient and Queue Data Models**:
   - `src/types.ts` lines 8-20 and 39-114:
     - `Patient` contains demographic fields (`id`, `folioPrefijo`, `folioNumero`, `primerNombre`, `apellidoPaterno`, `nombre`), queue status (`estado: PatientEstado`), triage (`prioridad: 'Rojo' | 'Amarillo' | 'Verde'`), bed/location assignment (`camaId`, `camaLabel`, `areaId`, `habitacion`), clinical fields (`notaMedica`, `historiaClinicaNom004`, `signosVitales`, `solicitudes`, `receta`), and financial fields (`finanzas`).
   - `src/constants/patientStatus.ts` lines 30-147:
     - State machine steps: `Registrado` (step 1), `Pendiente de autorización` (step 2), `En toma de signos vitales` (step 3), `En consulta` (step 4), `En espera de medicamentos` (step 5), `Alta`, and holding state `En sala de espera`.
   - `src/types/beds.ts` lines 29-49 and `src/hooks/useBeds.ts`:
     - `HospitalBed` models physical rooms and beds across clinical areas (`urgencias`, `choque`, `obs_adultos`, `obs_pediatria`, `piso`, `uci`).

5. **Test Suite Execution**:
   - Ran command `npm test` (`npx tsx scripts/test-e2e-suite.mjs`).
   - Result: 65 of 65 tests passed (100% success rate across all 18 modules).
   - Ran `npm run build`: `tsc -b` identified pre-existing linter errors in `HomeDashboard.tsx`, `printAcheSwiftHcRn.ts`, `printAcheSwiftInterconsulta.ts`, and `printOfficialClinical.ts` regarding unused variables and an undeclared symbol.

---

## 2. Logic Chain

1. **Step 1 (Routing & Public Path)**:
   - Because `react-router-dom` is not used and the app is rendered directly via `<App />`, any URL path like `/kiosco/:id` is served via Vite/Firebase SPA fallback (`/index.html`) to `<App />`.
   - Because `AppSecurityBoundary` wraps `<App />`'s return statement, any unauthenticated access to `<App />` halts at `if (!isAuthenticated) return <LoginScreen />`.
   - **Inference**: To support an unauthenticated route `/kiosco/:id`, `App.tsx` must parse `window.location.pathname` (or query param/hash fallback) **before** `<AppSecurityBoundary>` and return `<PublicKioskView kioskId={kioskId} />`.

2. **Step 2 (Clinical Privacy & Zero Leakage)**:
   - Observation 3 shows Firestore rules forbid unauthenticated read on `/patients/{patientId}`, and opening `/patients` to public read would leak confidential medical records.
   - Requirement R2 mandates: "ensuring no sensitive clinical data is leaked... The Kiosk route must only expose public tracing data (status, queue number, room) and explicitly strip/omit all clinical notes or diagnoses."
   - **Inference**: A dedicated sanitizer (`sanitizeForPublicKiosk`) and public data projection contract (`PublicKioskTracingData`) must be established. The kiosk view must only consume `{ id, folio, displayName, estado, estadoLabel, estadoDescription, habitacion, camaLabel, prioridad, horaRecepcion, queuePosition, totalInQueue, stepNumber }`. Sensitive properties (`notaMedica`, `historiaClinicaNom004`, `diagnostico`, `cie10`, `signosVitales`, `receta`, `finanzas`) must never exist in the kiosk component's DOM or state.

3. **Step 3 (Queue Tracing Data Model)**:
   - Observation 4 shows `Patient` contains `folioPrefijo`, `folioNumero`, `prioridad`, `estado`, `camaLabel`, `habitacion`, and `horaRecepcion`.
   - However, `Patient` does not store an explicit 1-based `queuePosition` in line, and names are stored in full.
   - **Inference**: Queue position must be derived from active waiting patients (`isInUrgenciasQueue(p)` and `isWaitingStatus(p.estado)`) sorted by priority and arrival time. Patient names must be masked (e.g. "Juan P." or "J. P. H.") to maintain waiting room privacy.

---

## 3. Caveats

1. **Local vs Cloud Kiosk Data**: In production without Cloud Functions, creating a new Firestore collection `/public_kiosk` with `allow read: if true;` allows staff clients to write public projections whenever a patient is saved. In local or test environments, the kiosk can resolve directly from mock/cached data using `sanitizeForPublicKiosk()`.
2. **Browser History in Kiosk**: When a patient or kiosk attendant leaves the kiosk view, `window.history.pushState({}, '', '/')` should cleanly reset the view to the main application.
3. **Pre-existing Build Warnings**: As observed in Section 1.5, `npm run build` failed due to pre-existing TypeScript linter errors in `HomeDashboard.tsx` and print utilities. The implementing worker should fix these while implementing the new features.

---

## 4. Conclusion

1. **Routing Blueprint**: Intercept `/kiosco/:id` in `src/App.tsx` above `AppSecurityBoundary`. Return `<PublicKioskView kioskId={id} />` directly. This satisfies Programmatic Verification (R2) by completely bypassing global auth redirects.
2. **Data Sanitization Blueprint**: Implement `PublicKioskTracingData` in `src/types/kiosk.ts` and `sanitizeForPublicKiosk()` in `src/utils/kioskSanitizer.ts`. All clinical notes, diagnoses, vital signs, prescriptions, and financial balances are strictly stripped. Names are masked for waiting room displays.
3. **Queue & Location Tracing**: Display Folio (`displayFolio`), masked name, current workflow step (1-5), friendly status description, room/bed assignment (`camaLabel` / `habitacion`), and derived queue position.
4. Comprehensive survey documentation has been recorded in:
   `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey7_1\survey_report.md`.

---

## 5. Verification Method

To independently verify these findings:
1. **Verify Route and Auth Structure**:
   - Inspect `src/App.tsx` lines 56-120 and 384-400.
   - Inspect `src/components/layout/AppSecurityBoundary.tsx` lines 54-80.
   - Inspect `package.json` to confirm lack of `react-router-dom`.
2. **Verify Security Rules**:
   - Inspect `firestore.rules` lines 49-55.
3. **Verify Baseline Test Suite**:
   - Run: `npm test`
   - Confirm 65/65 tests pass.
4. **Verify Build Status**:
   - Run: `npm run build`
   - Inspect TypeScript compiler output (`tsc -b`).
