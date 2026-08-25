# BRIEFING — 2026-08-25T07:04:45Z

## Mission
Implement Milestone 2: Staff & Subaccount Administration (CRUD) in Account Settings and ensure real-time identity propagation across IdentitySelectModal, clinicalPdfEngine, and digital signature footers.

## 🔒 My Identity
- Archetype: worker_m2
- Roles: implementer, qa, specialist
- Working directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m2
- Original parent: 296dea13-c8a9-4a3b-957c-ca27d0e21b39
- Milestone: M2: Staff & Subaccount Administration (CRUD)

## 🔒 Key Constraints
- Dual account model: Firebase Auth Master accounts (`users/{uid}`) vs Clinical subaccounts (`staff/{id}`).
- Full CRUD in `useStaffDirectory.ts` (addStaff, updateStaff, toggleActive, deleteStaff).
- Sync via Firestore `/staff` collection + LocalStorage (`mediswift_staff_directory_v2`) + BroadcastChannel (`mediswift_staff_sync`).
- Dedicated "Gestión de Personal y Subcuentas" panel inside `AccountSettingsModal.tsx`.
- Update `IdentitySelectModal.tsx` with active subaccounts and quick-switch options.
- Update `clinicalPdfEngine.ts` and digital signature footers to dynamically use active doctor's Cédula Profesional and Specialty.
- Clean build (`npm run build`) and E2E tests pass (`node scripts/test-e2e-suite.mjs`).

## Current Parent
- Conversation ID: 296dea13-c8a9-4a3b-957c-ca27d0e21b39
- Updated: 2026-08-25T07:04:45Z

## Task Summary
- **What to build**: Staff Data Model (`src/types/staff.ts`), Staff directory hook with full CRUD (`src/hooks/useStaffDirectory.ts`), Account Settings Modal enhancement (`src/components/modals/AccountSettingsModal.tsx` or `src/components/AccountSettingsModal.tsx`), helper modals if needed, identity selection updates (`src/components/modals/IdentitySelectModal.tsx` or `src/components/IdentitySelectModal.tsx`), and digital signature injection in `src/utils/clinicalPdfEngine.ts`.
- **Success criteria**: Full CRUD operational, real-time sync across tabs, identity switcher reflecting active staff, signature footers populated, clean TS compilation & passing tests.
- **Interface contracts**: PROJECT.md § Staff Directory ↔ Clinical Signatures & Auth
- **Code layout**: PROJECT.md § Code Layout

## Change Tracker
- **Files modified**:
  - `src/types/staff.ts`: Created full StaffMember schema, roles, turnos, default seed, helpers.
  - `src/types/comms.ts`: Re-exported StaffMember and roles from types/staff.
  - `src/hooks/useStaffDirectory.ts`: Full reactive CRUD (addStaff, updateStaff, toggleActive, deleteStaff), Firestore sync, LocalStorage, BroadcastChannel.
  - `src/components/modals/StaffAdminModals.tsx`: Add/Edit staff modal with Cédula/Especialidad validation, delete confirmation modal.
  - `src/components/modals/AccountSettingsModal.tsx` & `src/components/AccountSettingsModal.tsx`: Tabbed management modal with statistics glance bar, filters, search, and action menus.
  - `src/components/modals/IdentitySelectModal.tsx` & `src/components/IdentitySelectModal.tsx`: Enhanced identity selector with Quick-Switch badges, shift filters, and rich staff preview.
  - `src/utils/clinicalPdfEngine.ts` & `src/services/clinicalEngine/clinicalPdfEngine.ts`: NOM-004 PDF generator and dynamic signature resolution with Cédula and Specialty.
  - `src/utils/print.ts`: Enhanced physicianFromProfile to support UserProfile, StaffMember, and SessionIdentity.
  - `src/components/modals/AppModalsContainer.tsx` & `src/App.tsx`: Wired CRUD callbacks down from useStaffDirectory to AccountSettingsModal.
  - `scripts/test-e2e-suite.mjs`: Added M17 suite with 4 automated test cases (TC-52 to TC-55).
- **Build status**: PASS (`npm run build` completed in 3.42s)
- **Pending issues**: None

## Quality Status
- **Build/test result**: PASS (56/56 tests passing, 100% success rate)
- **Lint status**: Clean
- **Tests added/modified**: M17 (TC-52, TC-53, TC-54, TC-55)

## Loaded Skills
- None

