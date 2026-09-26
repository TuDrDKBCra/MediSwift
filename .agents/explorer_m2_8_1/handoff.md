# Handoff Report: Milestone 2 — Patient Kiosk & Real-time Traceability

**Agent**: explorer_m2_8_1  
**Milestone**: M2 (Public Patient Kiosk & Real-time Traceability)  
**Date**: 2026-09-18T06:45:30-07:00  
**Target Recipient**: Orchestrator (parent) / worker_m2  

---

## 1. Observation

### 1.1 Current Test Script Execution
Executing `node scripts/verify-r2-kiosk.mjs` yields:
```
=== VERIFYING PILLAR 2: PUBLIC PATIENT KIOSK ===

  ✓ [R2.1] Public Kiosk Route Matching: Correctly matches /kiosco/:id and query fallbacks while rejecting protected routes
  ✓ [R2.2] Auth Redirect Bypass (AC R2): Public kiosk route loads without triggering global authentication redirect
  ✓ [R2.3] Zero Clinical Data Leakage: Strictly excludes all clinical notes, diagnoses, CIE-10, vital signs, prescriptions, and financial balances
  ✓ [R2.4] Waiting Room Name Masking: Masks full surname (e.g. "Carlos R. M.") to protect patient identity on public displays
  ✓ [R2.5] Queue & Tracing Public Projection: Accurately projects display folio, priority semaphore, step number, and queue position
  ✓ [R2.6] Adversarial Kiosk Resilience: Resiliently handles null patient objects and unusual URL path variations without crashing

  Mode: CONTRACT_HARNESS
  Summary: 6/6 checks passed (2ms)
  Result: PASSED
```

In `scripts/verify-all-pillars.mjs`, Pillar R1 runs in `[LIVE MODULE]` mode, while Pillar R2 reports:
```
┌────────────────────────────────────────────────────────────────────────────┐
│ R2: Public Patient Kiosk & Real-time Queue Tracing       [ PASS ]          │
│ Status: [IN PROGRESS: CONTRACT HARNESS] | Time: 127ms | Checks: 6/6 passed │
└────────────────────────────────────────────────────────────────────────────┘
```

### 1.2 Inspection of Test Harness Mechanism (`scripts/verify-r2-kiosk.mjs`)
Lines 158–178 of `scripts/verify-r2-kiosk.mjs`:
```javascript
  // Check if real implementation exists
  const liveSanitizerPath = path.join(ROOT_DIR, 'src', 'utils', 'kioskSanitizer.ts');
  let routeMatcher = isKioskRoute;
  let sanitizer = sanitizeForPublicKiosk;

  if (fs.existsSync(liveSanitizerPath)) {
    try {
      const liveModule = await import(`file://${liveSanitizerPath}`);
      if (typeof liveModule.isKioskRoute === 'function') {
        routeMatcher = liveModule.isKioskRoute;
      }
      if (typeof liveModule.sanitizeForPublicKiosk === 'function') {
        sanitizer = liveModule.sanitizeForPublicKiosk;
      }
      implementationMode = 'LIVE';
    } catch (e) {
      if (options.verbose) {
        console.warn(`[R2] Error importing live sanitizer, falling back to contract harness: ${e.message}`);
      }
    }
  }
```
Because `src/utils/kioskSanitizer.ts` does not exist on disk, `implementationMode` remains `'CONTRACT_HARNESS'` and tests pass using the embedded fallback harness in the test script rather than production code.

### 1.3 State of Source Code in `src/`
- `find_by_name` on `*kiosk*` and `grep_search` on `kiosco` in `src/`: 0 results found.
- The following target files are completely absent:
  - `src/types/kiosk.ts` (Does NOT exist)
  - `src/utils/kioskSanitizer.ts` (Does NOT exist)
  - `src/views/PublicKioskView.tsx` (Does NOT exist)
- Inspection of `src/App.tsx` (lines 383–400):
```tsx
  return (
    <AppSecurityBoundary
      isAuthenticated={isAuthenticated}
      isLoadingSession={isLoadingSession}
      loginLoading={loginLoading}
      profile={profile}
      role={role}
      effectiveRole={effectiveRole}
      uiProfile={uiProfile}
      authError={authError}
      profileError={profileError}
      loginError={loginError}
      onLogin={handleLogin}
      onDemoLogin={getDemoLoginConfig().enabled ? handleDemoLogin : undefined}
      control={control}
      isSuspended={isSuspended}
    >
      <BedProvider>
...
```
`AppSecurityBoundary.tsx` (lines 70–79):
```tsx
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
Any unauthenticated user visiting `/kiosco/:id` or `?modulo=kiosco&id=...` is immediately forced into `LoginScreen`, violating Acceptance Criteria R2 until route interception is placed before `AppSecurityBoundary`.

### 1.4 Firestore Rules & Data Access
In `firestore.rules` (lines 49–54):
```
    match /patients/{patientId} {
      allow read: if isActiveUser();
      allow create: if clinicalWriter();
      allow update: if clinicalWriter();
      allow delete: if false;
```
Direct unauthenticated Firestore reads to `/patients/{id}` are denied by security rules. Therefore, `PublicKioskView.tsx` must implement resilient data fetching: attempting Firestore, checking local storage (`'mediswift_patients'`, `'cola_recepcion'`, `'hc_historial'`), and providing seeded demo fallback data (e.g., `PAT-2026-9812`, `PAT-7712`).

---

## 2. Logic Chain

1. **Test Status vs Production Reality**:
   - `scripts/verify-r2-kiosk.mjs` checks whether `src/utils/kioskSanitizer.ts` exists (Observation 1.2). Since it does not exist, the script falls back to its internal definitions and reports `CONTRACT_HARNESS` (Observation 1.1).
   - Therefore, the passing test does NOT indicate Milestone 2 is complete in the app; Milestone 2 is currently 0% implemented in `src/`.

2. **AC R2 Requirement**:
   - AC R2 requires: *"The public kiosk route loads successfully in a test environment without triggering the global authentication redirect"* and *"The Kiosk route must only expose public tracing data (status, queue number, room) and explicitly strip/omit all clinical notes or diagnoses."*
   - In `src/App.tsx`, all UI rendering is wrapped inside `<AppSecurityBoundary>` (Observation 1.3). If an unauthenticated user opens `/kiosco/:id`, `AppSecurityBoundary` renders `<LoginScreen>`, violating AC R2.
   - To fix this, `src/App.tsx` must inspect `isKioskRoute(window.location.pathname, window.location.search)` before returning `<AppSecurityBoundary>` and render `<PublicKioskView kioskId={kioskRoute.kioskId} />`.

3. **Data Sanitization & Privacy Constraint**:
   - The test in `scripts/verify-r2-kiosk.mjs` (Check R2.3) specifies a strict list of forbidden keys:
     `['notaMedica', 'historiaClinicaNom004', 'diagnostico', 'cie10', 'signosVitales', 'receta', 'solicitudes', 'finanzas', 'curp', 'telefono', 'motivoConsulta', 'alergias', 'antecedentes']`
     and checks that serialized output does not contain any medical terms (e.g. `apendicitis`, `k35.8`, `ketorolaco`, `ceftriaxona`, `penicilina`, `18450`, `13450`, `ramc850412`, `686-555`).
   - Therefore, `sanitizeForPublicKiosk` must NEVER use object spread (`...patient`). It must create a clean allowlisted object containing only safe public tracing fields.

4. **Name Masking & Folio Projection**:
   - Check R2.4 requires `maskPatientName` to convert full names into masked surnames (e.g., "Carlos Eduardo Ramírez Mendoza" -> "Carlos R. M." or "Ana Soto" -> "Ana S.").
   - Check R2.5 requires `displayFolio` format `${folioPrefijo}-${folioNumero}` (e.g., "URG-109" or "URG-042"), priority semaphore ("Rojo" | "Amarillo" | "Verde"), queue position, and step number (1–6).

5. **Transitioning to LIVE MODULE**:
   - Creating `src/utils/kioskSanitizer.ts` with named exports `isKioskRoute` and `sanitizeForPublicKiosk` (as well as `maskPatientName`, `getStatusDetails`, `evaluateAuthBoundary`) will cause `scripts/verify-r2-kiosk.mjs` and `scripts/verify-all-pillars.mjs` to dynamically import the module and flip to `Mode: LIVE` / `[LIVE MODULE]`.

---

## 3. Caveats

1. **Pre-existing TypeScript Build Errors**:
   - `npm run build` (`tsc -b`) currently fails due to pre-existing unused variable errors in unrelated files (`src/components/layout/HomeDashboard.tsx`, `src/utils/printAcheSwiftHcRn.ts`, etc.).
   - These are documented in `PROJECT.md` under Milestone 5 (F20). Worker M2 must ensure that all new files in M2 (`src/types/kiosk.ts`, `src/utils/kioskSanitizer.ts`, `src/views/PublicKioskView.tsx`) have zero TypeScript errors and no unused imports/variables.
2. **Node.js Type Stripping**:
   - Node v24 is being used. Dynamic `import('file://.../kioskSanitizer.ts')` works natively with type stripping. To avoid any syntax issues with native type stripping, `kioskSanitizer.ts` should avoid TypeScript `enum` or `namespace` constructs, using union types or `const` objects instead.
3. **Firestore Security Rules**:
   - Because Firestore security rules forbid unauthenticated reads to `/patients`, `PublicKioskView` must handle Firestore rejection gracefully without throwing uncaught promises, falling back to local storage and sample fixtures.

---

## 4. Conclusion & Concrete Action Plan for Worker M2

Worker M2 needs to implement four precise items:

### Item 1: Create `src/types/kiosk.ts`
```typescript
/**
 * MediSwift Hospital Information System (HIS)
 * Public Patient Kiosk & Real-time Traceability Domain Models (Milestone 2)
 */

export type KioskPriority = 'Rojo' | 'Amarillo' | 'Verde';

export interface KioskStatusDetail {
  step: number;
  label: string;
  desc: string;
}

export interface PublicKioskTracingData {
  id: string;
  displayFolio: string;
  maskedName: string;
  estado: string;
  estadoLabel: string;
  estadoDescription: string;
  habitacion?: string;
  camaLabel?: string;
  prioridad?: KioskPriority;
  horaRecepcion?: string;
  queuePosition?: number;
  totalInQueue?: number;
  stepNumber: number;
}

export interface KioskRouteMatch {
  isKiosk: boolean;
  kioskId?: string;
}

export interface KioskQueueContext {
  queuePosition?: number;
  totalInQueue?: number;
}

export interface AuthBoundaryEvaluation {
  allowAccess: boolean;
  componentToRender: 'PublicKioskView' | 'LoginScreen' | 'MainApp';
  triggeredAuthRedirect: boolean;
}
```

### Item 2: Create `src/utils/kioskSanitizer.ts`
Implement exact logic matching `scripts/verify-r2-kiosk.mjs`:
- `isKioskRoute(pathname = '', search = ''): KioskRouteMatch`:
  Matches `/kiosco/:id` (and `/kiosco`), as well as query parameter `?modulo=kiosco&id=...` and hash routing fallback.
- `evaluateAuthBoundary(routeInfo: KioskRouteMatch, isAuthenticated: boolean): AuthBoundaryEvaluation`:
  Returns `allowAccess: true, componentToRender: 'PublicKioskView', triggeredAuthRedirect: false` when `routeInfo.isKiosk === true`.
- `maskPatientName(patient: any): string`:
  Masks full surname (e.g. "Carlos R. M." or "Ana S.").
- `getStatusDetails(estado?: string): KioskStatusDetail`:
  Maps hospital states ('Registrado', 'Pendiente de autorización', 'En toma de signos vitales', 'En sala de espera', 'En consulta', 'En espera de medicamentos', 'Alta') to step 1–6, label, and description.
- `sanitizeForPublicKiosk(patient: any, queueContext?: KioskQueueContext): PublicKioskTracingData | null`:
  Returns `null` if patient is null/undefined.
  Constructs allowlisted object with zero clinical leakage (omitting all notes, CIE-10, vital signs, prescriptions, finances, contact info).

### Item 3: Create `src/views/PublicKioskView.tsx`
Create a high-impact, professional waiting room / kiosk component:
- Supports single-patient lookup (`/kiosco/:id` or input form) and general waiting queue board (`/kiosco`).
- Visual Elements:
  - Hospital Médica de la Ciudad / MediSwift branded header with live clock.
  - Large Folio badge (e.g. `URG-042`).
  - Masked Name (`Carlos R. M.`).
  - Priority triage badge (Rojo / Amarillo / Verde).
  - 6-Step visual progress tracker with status label and active pulse.
  - Queue position badge ("Turno en fila: #3 de 11").
  - Room/bed assignment ("Ubicación: Observación Adultos / Cama OBS-03").
  - Reception time and waiting room instructions.
  - General Queue Board table for waiting room TV monitors when no ID is selected.
  - Fast folio search bar for patients to check their status.
  - Privacy indicator ("Vista pública protegida: Sin datos clínicos expuestos").
  - Link/button to return to staff login.

### Item 4: Update `src/App.tsx`
Import `isKioskRoute` and `PublicKioskView`:
```tsx
import { isKioskRoute } from './utils/kioskSanitizer';
import { PublicKioskView } from './views/PublicKioskView';
```
In `App()` before `<AppSecurityBoundary ...>`:
```tsx
  // Public Kiosk Route Interception (Milestone 2 - AC R2: bypasses AppSecurityBoundary)
  const kioskRoute = useMemo(() => {
    if (typeof window === 'undefined') return { isKiosk: false };
    const pathname = window.location.pathname;
    const search = window.location.search;
    const hash = window.location.hash ? window.location.hash.replace(/^#/, '') : '';

    const pathMatch = isKioskRoute(pathname, search);
    if (pathMatch.isKiosk) return pathMatch;

    if (hash) {
      const hashMatch = isKioskRoute(hash, '');
      if (hashMatch.isKiosk) return hashMatch;
    }

    return { isKiosk: false };
  }, []);

  if (kioskRoute.isKiosk) {
    return <PublicKioskView kioskId={kioskRoute.kioskId} />;
  }
```

---

## 5. Verification Method

To independently verify the implementation:

1. **Verify Pillar 2 in LIVE Mode**:
   ```bash
   node scripts/verify-r2-kiosk.mjs
   ```
   **Expected**: 6/6 checks pass, output must indicate `Mode: LIVE` (NOT `CONTRACT_HARNESS`).

2. **Verify All Pillars**:
   ```bash
   node scripts/verify-all-pillars.mjs --pillar=r2
   ```
   **Expected**: Pillar R2 displays `[LIVE MODULE]` and `[ PASS ]`.

3. **Verify Master Harness**:
   ```bash
   node scripts/verify-all-pillars.mjs
   ```
   **Expected**: Pillar R1 `[LIVE MODULE]` PASS, Pillar R2 `[LIVE MODULE]` PASS, overall status `PASS`.

4. **Invalidation Conditions**:
   - If `src/utils/kioskSanitizer.ts` does not export `isKioskRoute` or `sanitizeForPublicKiosk`, `verify-r2-kiosk.mjs` falls back to `CONTRACT_HARNESS` mode.
   - If any sensitive key (`notaMedica`, `signosVitales`, `diagnostico`, etc.) is leaked in `sanitizeForPublicKiosk`, check `R2.3` will fail.
   - If `/kiosco/:id` redirects to `LoginScreen` in `src/App.tsx`, check `R2.2` will fail.
