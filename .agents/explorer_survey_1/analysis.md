# MedicaCiudad — Plan A: Survey & Modularization Architecture for src/App.tsx

**Agent**: Survey Explorer 1 (`explorer_survey_1`)  
**Target File**: `src/App.tsx` (Current: 1,091 LOC, 43.6 KB)  
**Target Goal**: Modularization reducing `App.tsx` to <400 LOC (projected ~200 LOC) with 100% reactivity preservation and zero functional regressions.  
**Date**: 2026-08-23  

---

## 1. Executive Summary & Baseline Metrics

`src/App.tsx` currently functions as a monolithic top-level orchestrator holding multiple distinct responsibilities:
1. **Authentication & Session Lifecycle**: Firebase Auth binding, session loading, profile resolution, demo login, logout handling, inactivity timers (20 min hard logout, soft lock listeners).
2. **Role Preview & Simulation**: Admin role masquerade with `sessionStorage` persistence (`mediswift_role_preview`), profile overlay (`uiProfile`), and role permissions re-evaluation.
3. **Global Routing & Section Switching**: Multi-module switching (`AppSection`) across 10 distinct views with role access validation.
4. **Clinical Workspace & Tab Orchestration**: Urgencias patient selection, sidebar responsive toggling, patient filtering/search, and clinical tab routing (`SignosVitalesTab`, `NotaMedicaTab`, `SolicitudesTab`, `RecetaTab`, `Nom004Tab`, `FinanzasTab`, `InformeAseguradoraTab`).
5. **Clinical Business Logic**: Patient saving validation (e.g. mandatory `nota_alta` before hospital discharge), automatic clinical event appending, offline/online fallback messaging.
6. **Pharmacy & Inventory Workflows**: Multi-step pharmacy request dispatching, stock decrementing, acceptance, and stock import.
7. **Modals Management**: 8 modal dialogs rendered conditionally at the bottom of the JSX tree.
8. **Banners & Toast Notifications**: Offline status, demo banner, role preview banner, maintenance suspension notices, broadcast announcements, connection error banner, and transient toast alerts.

### Baseline Metrics
- **Current Lines of Code**: 1,091 lines.
- **Top-Level `useState` Variables**: 18 state hooks.
- **Custom / External Hooks Called**: 16 hooks.
- **Rendered Modals**: 8 dialogs.
- **Vite Build Bundle Size**: `index.js` chunk is currently **1,286.72 kB** (>1200 kB Vite warning threshold).

---

## 2. Complete Inventory of State, Hooks, Effects & Handlers in `src/App.tsx`

### 2.1 Hooks Invoked

| Hook | Source / Module | Return Values / Methods | Role / Responsibility in App |
|---|---|---|---|
| `useTheme()` | `src/contexts/ThemeContext.tsx` | `{ mode, isDark, toggleTheme, theme }` | App-wide color palette, dark mode class switching. |
| `useAppConfig()` | `src/hooks/useAppConfig.ts` | `{ config: appConfig }` | Institutional preferences (`defaultLanding`, `showPatientCounter`). |
| `useAuth()` | `src/hooks/useAuth.ts` | `{ user, profile, role, status, authError, profileError, login, logout, changePassword, updateOwnProfile, isAuthenticated, isLoadingSession }` | Firebase auth state, user profile from Firestore, credentials management. |
| `useServicePrices(!!user)` | `src/hooks/useServicePrices.ts` | `{ activePrices }` | Catalog of billable medical and hospital services. |
| `usePatients(user)` | `src/hooks/usePatients.ts` | `{ patients, loading, syncError, savePatient, deletePatient }` | Firestore real-time synchronization of patient records. |
| `useMedStock(user)` | `src/hooks/useMedStock.ts` | `{ medStock, loading: medStockLoading, updateMed, decrementMedStock, importMeds }` | Pharmacy medications inventory and batch movements. |
| `useInactivityTimeout(...)` | `src/hooks/useInactivityTimeout.ts` | `void` | 20-minute inactivity timer triggering automatic logout. |
| `useUsers(isAdminAccount)` | `src/hooks/useUsers.ts` | `{ users: allUsers }` | User administration directory and role preview selector. |
| `usePharmacyRequests(...)` | `src/hooks/usePharmacyRequests.ts` | `{ requests: pharmacyRequests, pendingCount: pharmacyPending, createRequest, markAccepted, markDispatched }` | Medication requisition queue and fulfillment tracking. |
| `useStaffDirectory(!!user)` | `src/hooks/useStaffDirectory.ts` | `{ staff, addStaff }` | Directory of medical and administrative staff. |
| `usePresence(user, profile, null)` | `src/hooks/usePresence.ts` | `{ presenceList }` | Online presence and active user indicators for chat. |
| `useChat(user, senderName)` | `src/hooks/useChat.ts` | `{ messages, threadWith, sendMessage, markThreadAsRead, unreadCount, unreadByPeer }` | Internal hospital messaging and notifications. |
| `useAnnouncements(!!user)` | `src/hooks/useAnnouncements.ts` | `{ announcements, latest, broadcast, removeAnnouncement }` | Hospital-wide broadcasts and emergency bulletins. |
| `useSystemControl(!!user)` | `src/hooks/useSystemControl.ts` | `{ control, scheduleSuspension, cancelSuspension, isNoticePeriod, isSuspended }` | Maintenance and system suspension coordinator. |
| `useSessionSecurity(...)` | `src/hooks/useSessionSecurity.ts` | `sessionSecurity` (`showWarning, secondsLeft, hardLogoutMinutes, stayLoggedIn, logoutNow`) | Warning modal before session termination. |
| `useCustomShortcuts(shortcutHandlers)` | `src/hooks/useCustomShortcuts.ts` | `{ shortcuts, isConfigOpen, setIsConfigOpen, saveShortcut, resetDefaults }` | Configurable keyboard hotkeys listener. |

---

### 2.2 Local State Variables (`useState`)

| State Variable | Type | Initial Value | Purpose / Usage |
|---|---|---|---|
| `loginLoading` | `boolean` | `false` | Indicates async login in progress. |
| `loginError` | `string | null` | `null` | Displays login error message on `LoginScreen`. |
| `activeSection` | `AppSection` | `appConfig.defaultLanding ?? 'inicio'` | Current primary navigation section. |
| `landingApplied` | `boolean` | `false` | Ensures `defaultLanding` runs only once on initial load. |
| `selectedPatientId`| `string | null` | `null` | ID of selected patient in Urgencias workspace. |
| `activeTab` | `string` | `'signos'` | Current clinical tab ID within patient workspace. |
| `searchQuery` | `string` | `''` | Search filter string for patient sidebar. |
| `statusFilter` | `string` | `'Todos'` | Filter by patient status ('Espera', 'Hospitalizado', etc.). |
| `showReceptionModal`| `boolean` | `false` | Controls visibility of `ReceptionModal`. |
| `showPatientEditModal`| `boolean` | `false` | Controls visibility of `PatientEditModal`. |
| `notification` | `Notification | null` | `null` | Toast notification object `{ text, type }`. |
| `isSidebarOpen` | `boolean` | `true` | Mobile sidebar open/close state. |
| `showDeleteConfirmation`| `boolean` | `false` | Controls visibility of patient delete confirmation modal. |
| `showPasswordModal` | `boolean` | `false` | Controls visibility of `ChangePasswordModal`. |
| `showAccountSettings`| `boolean` | `false` | Controls visibility of `AccountSettingsModal`. |
| `sessionIdentity` | `SessionIdentity | null` | `null` | Legacy employee identity state (disabled/null). |
| `rolePreview` | `RolePreviewState | null` | `loadStoredPreview()` | Simulated role for administrator accounts. |
| `showRolePreview` | `boolean` | `false` | Controls visibility of `AdminRolePreviewModal`. |

---

### 2.3 Derived Variables & Permission Flags (`useMemo`)

1. **Role Simulation & Identity**:
   - `isAdminAccount = profile?.role === 'administradora'`
   - `effectiveRole = isAdminAccount && rolePreview ? rolePreview.role : role`
   - `uiProfile = profile && isAdminAccount && rolePreview ? { ...profile, role: rolePreview.role, nombre: rolePreview.displayName } : profile`
   - `senderName = uiProfile?.nombre ?? profile?.nombre ?? 'Usuario'`
2. **Access Control Lists**:
   - `allowedSections = useMemo(() => effectiveRole ? getAllowedSections(effectiveRole) : [], [effectiveRole])`
   - `allowedTabs = useMemo(() => effectiveRole ? getAllowedTabs(effectiveRole) : [], [effectiveRole])`
3. **Patient Queries**:
   - `activePatient = patients.find((p) => p.id === selectedPatientId)`
   - `filteredPatients = patients.filter((p) => match(p, searchQuery, statusFilter))`
4. **Action Permissions**:
   - `canCreatePatient`, `canEditPatientDemographics`, `canDeletePatient`, `canChangeStatus`, `canManagePharmacy`, `canManageFormats`, `canManageServicePrices`, `canBroadcast`, `canManageStaff`, `canManageSystem`, `canManageUsers`, `canRequestPharmacy`.
   - `resolvedTab = (normalizeClinicalTab(activeTab) ?? activeTab) as ClinicalTabId`
   - `tabReadOnly = effectiveRole && resolvedTab ? !canWriteTab(effectiveRole, resolvedTab) : true`
5. **Keyboard Shortcuts**:
   - `shortcutHandlers = useMemo(...)` binding `openReception`, `searchPatients`, `goToPharmacy`, `goToChat`, `toggleTheme`.
6. **System Guards**:
   - `blockedBySuspension = isSuspended && role !== 'administradora'`
   - `connectionError = authError ?? syncError ?? profileError`

---

### 2.4 `useEffect` Hooks

1. **Section Access Guard** (Lines 215-220):
   ```ts
   useEffect(() => {
     if (!effectiveRole) return;
     if (!canAccessSection(effectiveRole, activeSection)) {
       setActiveSection(getDefaultSection(effectiveRole));
     }
   }, [effectiveRole, activeSection]);
   ```
2. **Preferred Default Landing** (Lines 222-230):
   ```ts
   useEffect(() => {
     if (!effectiveRole || landingApplied) return;
     const preferred = appConfig.defaultLanding;
     if (preferred && canAccessSection(effectiveRole, preferred)) {
       setActiveSection(preferred);
     }
     setLandingApplied(true);
   }, [effectiveRole, appConfig.defaultLanding, landingApplied]);
   ```
3. **Clinical Tab Access Guard & Normalization** (Lines 231-241):
   ```ts
   useEffect(() => {
     if (!effectiveRole) return;
     const normalized = normalizeClinicalTab(activeTab) ?? activeTab;
     if (normalized !== activeTab) {
       setActiveTab(normalized);
       return;
     }
     if (allowedTabs.length && !allowedTabs.includes(activeTab as ClinicalTabId)) {
       setActiveTab(getDefaultTab(effectiveRole) ?? allowedTabs[0]);
     }
   }, [effectiveRole, allowedTabs, activeTab]);
   ```

---

### 2.5 Callbacks & Business Handlers

1. **`applyRolePreview(preview)`**: Sets role preview, syncs with `sessionStorage` (`PREVIEW_KEY`), and redirects section if unauthorized.
2. **`handleLogout()`**: Cleans up session keys (`IDENTITY_KEY`, `LOCKED_IDENTITY_KEY`, `PREVIEW_KEY`), clears preview state, and triggers `logout()`.
3. **`triggerNotification(text, type)`**: Sets toast and schedules removal after 3,500 ms.
4. **`handleLogin(identifier, password)`**: Validates credentials and calls `login()`.
5. **`handleDemoLogin()`**: Uses `getDemoLoginConfig()` credentials.
6. **`handleSavePatient(updatedPatient)`**:
   - Validates active `profile` and `user`.
   - Validates discharge requirement: If changing status to `Alta` for a hospitalized patient, requires a `nota_alta` clinical event in `eventosClinicos`.
   - Normalizes `hospitalizado` / `esAmbulatorio` flags based on `estado`.
   - Appends initial medical history event (`historia_clinica`) when `historiaClinicaCompleta` is first flagged.
   - Saves to Firestore via `savePatient(payload, { profile, identity: sessionIdentity })`.
   - Provides offline/network resilience alerts.
7. **`handleDeletePatient(patientId)`**: Deletes patient from Firestore, clears selection, closes modal, triggers toast.
8. **`selectPatient(id)`**: Selects patient, automatically navigates to `urgencias` section and default tab, closes sidebar on mobile.
9. **`handlePharmacyRequest(patientId, patientNombre, items)`**: Sends pharmacy order via `createRequest`.
10. **`handleAcceptRequest(request)`**: Validates and updates request to `aceptada`.
11. **`handleDispatchRequest(request)`**: Decrements medication inventory with audit records and marks request `despachada`.
12. **`handlePharmacyAction(action, request)`**: Wraps async pharmacy execution in try/catch and error notifications.

---

## 3. Detailed Modals Subsystem Analysis

`src/App.tsx` directly renders 8 modals at the bottom of the component tree:

```
App.tsx
├── <ReceptionModal />          [Lines 964-990]  (showReceptionModal && canCreatePatient)
├── <PatientEditModal />        [Lines 992-1002] (showPatientEditModal && activePatient && canEditPatientDemographics)
├── <ChangePasswordModal />     [Lines 1004-1013](showPasswordModal)
├── <AdminRolePreviewModal />   [Lines 1015-1023](showRolePreview && isAdminAccount)
├── <AccountSettingsModal />    [Lines 1025-1057](showAccountSettings)
├── <InactivityWarningModal />  [Lines 1059-1067](sessionSecurity.showWarning)
├── <ConfirmationModal />       [Lines 1069-1077](showDeleteConfirmation && activePatient)
└── <ShortcutsConfigModal />    [Lines 1079-1087](Unconditionally mounted, controlled by isOpen)
```

### Modals Extraction Strategy
These 8 modals can be encapsulated into a single dedicated subcomponent:  
`src/components/modals/AppModalsContainer.tsx`

This component receives a consolidated `modals` state and handler bundle, keeping `App.tsx` clean and decoupled.

---

## 4. Routing & View Switching Subsystem Analysis

### 4.1 Root Screen Guards
1. **Unauthenticated / Incomplete Session Guard** (Lines 535-544):
   - Renders `<LoginScreen onLogin={handleLogin} onDemoLogin={...} error={...} loading={...} />`.
2. **System Maintenance Suspension Guard** (Lines 546-548):
   - Renders `<SuspensionScreen control={control} />` for all non-administrator users.

### 4.2 Primary Navigation Structure (`AppSection`)
The main app shell contains:
- **Header**: Navigation bar, patient counter, unread chat badge, pending pharmacy badge, profile menu.
- **Banners Area**: Offline banner, demo banner, preview banner, notice banner, announcement banner, error banner, toast.
- **Main Viewport Switcher (`AppMainContent`)**:

```
activeSection
├── 'inicio'       → <HomeDashboard />
├── 'farmacia'     → <PharmacyView />
├── 'pacientes'    → <PatientsView />
├── 'reportes'     → <ReportsView />
├── 'usuarios'     → <UsersAdminView />
├── 'apariencia'   → <AppCustomizerView />
├── 'configuracion'→ <GeneralSettingsView />
├── 'comunicacion' → <ChatView />
├── 'aseguradoras' → <SegurosHub /> (+ <AseguradorasAdminView /> + <ServicePricesView />)
└── 'urgencias'    → <UrgenciasWorkspace /> (or inline PatientSidebar + PatientBanner + Clinical Tabs)
```

### 4.3 Urgencias Clinical Tabs Subsystem
When `activeSection === 'urgencias'`:
- If `activePatient` exists:
  * `<PatientBanner />`: Patient summary, status selector, demographic editor button, delete button.
  * `<HisModuleNav />`: Horizontal/vertical tab switcher with visual badge for missing initial clinical history (`missingHistoriaClinica`).
  * `<PatientVisitHub />`: Central clinical overview panel.
  * Active Clinical Tab:
    - `'signos'` → `<SignosVitalesTab />`
    - `'nota'` → `<NotaMedicaTab />`
    - `'solicitudes'` → `<SolicitudesTab />`
    - `'receta'` → `<RecetaTab />`
    - `'nom004'` → `<Nom004Tab />`
    - `'finanzas'` → `<FinanzasTab />`
    - `'informe'` / `'aseguradoras'` → `<InformeAseguradoraTab />`
- If no `activePatient`:
  * Renders Urgencias empty state prompt with "+ Nuevo ingreso" and "Ver cola de pacientes" actions.

---

## 5. Identity, Session Management & Security Subsystem

1. **Authentication Flow**:
   - `useAuth()` handles Firebase credentials and Firestore user document retrieval.
   - If session is null or loading, `<LoginScreen />` is displayed.
2. **Role Preview (Admin Masquerading)**:
   - Administradora can test the interface as any hospital role (`medico`, `enfermeria`, `recepcionista`, `coordinadora_seguros`, `farmacia`, `director`, `cirujano`, `especialista`).
   - Managed with `sessionStorage` key `mediswift_role_preview`.
   - Sets `effectiveRole` and `uiProfile`, allowing immediate recalculation of `allowedSections`, `allowedTabs`, and action permissions.
3. **Session Inactivity & Security Timers**:
   - `useInactivityTimeout` listens to DOM events (`mousemove`, `keydown`, `touchstart`, `scroll`) and automatically executes hard logout after 20 minutes.
   - `useSessionSecurity` provides pre-logout warning countdown modal.
4. **Maintenance Lockout**:
   - `useSystemControl` reads real-time status from Firestore.
   - If `isSuspended` is active, non-administrators are intercepted by `<SuspensionScreen />`.

---

## 6. Concrete Modularization Strategy (<400 LOC Target)

To achieve the Plan A objective of reducing `src/App.tsx` from **1,091 LOC to <400 LOC** (targeting **~180–220 LOC**) with **zero regression** and **100% reactivity preservation**, we propose decomposing `App.tsx` into 4 focused custom hooks and 4 clean layout subcomponents.

### 6.1 Architecture Overview

```
src/
├── App.tsx                                  (< 200 LOC orchestrator)
│
├── hooks/
│   ├── useRoleSimulation.ts                 (~85 LOC: role preview, effectiveRole, uiProfile, permissions)
│   ├── useAppNavigation.ts                  (~120 LOC: activeSection, activeTab, patient selection & filters, effects)
│   ├── usePatientWorkflows.ts               (~110 LOC: patient save with discharge validation, delete, notifications)
│   ├── usePharmacyWorkflows.ts              (~70 LOC: pharmacy request, accept, dispatch, audit tracking)
│   └── useAppShortcuts.ts                   (~40 LOC: keyboard shortcut bindings)
│
└── components/
    ├── layout/
    │   ├── AppSecurityBoundary.tsx          (~50 LOC: unauthenticated & suspension screens guard)
    │   ├── AppBanners.tsx                   (~80 LOC: all banners, status notices, toast container)
    │   ├── AppMainContent.tsx               (~160 LOC: view switching across sections)
    │   └── UrgenciasWorkspace.tsx           (~180 LOC: patient banner, HisModuleNav, visit hub, clinical tabs)
    │
    └── modals/
        └── AppModalsContainer.tsx           (~140 LOC: 8 modal dialogs rendered cleanly)
```

---

### 6.2 Module Specifications & TypeScript Signatures

#### A. `useRoleSimulation.ts`
```ts
export interface RoleSimulationState {
  isAdminAccount: boolean;
  rolePreview: RolePreviewState | null;
  showRolePreview: boolean;
  setShowRolePreview: React.Dispatch<React.SetStateAction<boolean>>;
  effectiveRole: UserRole | null;
  uiProfile: UserProfile | null;
  senderName: string;
  applyRolePreview: (preview: RolePreviewState | null) => void;
  clearRolePreview: () => void;
  permissions: {
    canCreatePatient: boolean;
    canEditPatientDemographics: boolean;
    canDeletePatient: boolean;
    canChangeStatus: boolean;
    canManagePharmacy: boolean;
    canManageFormats: boolean;
    canManageServicePrices: boolean;
    canBroadcast: boolean;
    canManageStaff: boolean;
    canManageSystem: boolean;
    canManageUsers: boolean;
    canRequestPharmacy: boolean;
  };
}
```

#### B. `useAppNavigation.ts`
```ts
export interface AppNavigationState {
  activeSection: AppSection;
  setActiveSection: (s: AppSection) => void;
  activeTab: string;
  setActiveTab: (t: string) => void;
  selectedPatientId: string | null;
  setSelectedPatientId: (id: string | null) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  statusFilter: string;
  setStatusFilter: (f: string) => void;
  isSidebarOpen: boolean;
  setIsSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  allowedSections: AppSection[];
  allowedTabs: ClinicalTabId[];
  filteredPatients: Patient[];
  activePatient: Patient | undefined;
  resolvedTab: ClinicalTabId;
  tabReadOnly: boolean;
  selectPatient: (id: string) => void;
}
```

#### C. `usePatientWorkflows.ts`
```ts
export interface PatientWorkflowsState {
  notification: Notification | null;
  triggerNotification: (text: string, type?: Notification['type']) => void;
  handleSavePatient: (updatedPatient: Partial<Patient> & { id: string }) => Promise<void>;
  handleDeletePatient: (patientId: string) => Promise<void>;
}
```

#### D. `AppModalsContainer.tsx`
Encapsulates all 8 modals with strict typing. Renders only the active modal to minimize DOM complexity:
- `ReceptionModal`
- `PatientEditModal`
- `ChangePasswordModal`
- `AdminRolePreviewModal`
- `AccountSettingsModal`
- `InactivityWarningModal`
- `ConfirmationModal`
- `ShortcutsConfigModal`

#### E. `AppBanners.tsx`
Consolidates all status and alert banners:
- `OfflineBanner`
- Demo Mode Banner
- Role Preview Banner (with exit button)
- `ServiceNoticeBanner`
- `AnnouncementBanner`
- Connection Error Banner
- Toast Notification (`role="status" aria-live="polite"`)

#### F. `AppMainContent.tsx` & `UrgenciasWorkspace.tsx`
Handles clean routing between top-level views and clinical tabs while preserving exact prop wiring and event handlers.

---

## 7. Zero-Regression & Props Compatibility Guarantee

| Feature / Subsystem | Current Mechanism in App.tsx | Preserved In Refactored Architecture | Compatibility Verification |
|---|---|---|---|
| **Discharge validation (`nota_alta`)** | Checks hospitalized status and requires `nota_alta` event in `eventosClinicos`. | Preserved in `usePatientWorkflows.ts` `handleSavePatient`. | Attempting discharge without note throws warning toast. |
| **Initial HC event auto-creation** | Appends `historia_clinica` event when `historiaClinicaCompleta` is set. | Preserved in `usePatientWorkflows.ts`. | Creating or saving initial HC appends event. |
| **Role simulation persistence** | Writes to `sessionStorage` key `mediswift_role_preview`. | Preserved in `useRoleSimulation.ts`. | Switching role in modal persists across reloads. |
| **Section & tab access enforcement** | `useEffect`s redirect if active section/tab is not allowed for role. | Preserved in `useAppNavigation.ts`. | Simulating `recepcionista` auto-redirects from restricted views. |
| **Pharmacy dispatch & stock decrement** | Decrements inventory per item with audit info and marks request dispatched. | Preserved in `usePharmacyWorkflows.ts`. | Dispatching request decrements stock and updates history. |
| **Keyboard shortcuts** | Binds hotkeys for reception, patient search, pharmacy, chat, theme. | Preserved in `useAppShortcuts.ts`. | Hotkeys trigger identical actions. |
| **Inactivity auto-logout** | 20-minute inactivity timer and warning modal. | Preserved in `AppSecurityBoundary.tsx`. | Inactivity triggers modal and logout. |

---

## 8. Expected Impact on LOC & Bundle Performance

| Component | Current LOC | Post-Modularization LOC | LOC Delta |
|---|---|---|---|
| `src/App.tsx` | **1,091** | **~190** | **-901 (-82.5%)** |
| `src/hooks/useAppNavigation.ts` | 0 | ~120 | +120 |
| `src/hooks/useRoleSimulation.ts` | 0 | ~85 | +85 |
| `src/hooks/usePatientWorkflows.ts` | 0 | ~110 | +110 |
| `src/hooks/usePharmacyWorkflows.ts`| 0 | ~70 | +70 |
| `src/components/layout/AppSecurityBoundary.tsx` | 0 | ~50 | +50 |
| `src/components/layout/AppBanners.tsx` | 0 | ~80 | +80 |
| `src/components/layout/AppMainContent.tsx` | 0 | ~160 | +160 |
| `src/components/layout/UrgenciasWorkspace.tsx` | 0 | ~180 | +180 |
| `src/components/modals/AppModalsContainer.tsx` | 0 | ~140 | +140 |

**Net Result**: `src/App.tsx` goes from a 1,091-line monolith to a sleek, readable ~190-line orchestrator that cleanly coordinates domain hooks and layout boundaries.
