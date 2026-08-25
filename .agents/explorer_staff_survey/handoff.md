# Handoff Report — Staff Administration & Subaccount Survey

## 1. Observation

### Codebase Elements Inspected:
1. **`src/types/auth.ts` (lines 38-53, 55-65)**:
   ```typescript
   export interface UserProfile {
     uid: string;
     email: string;
     username?: string;
     nombre: string;
     role: UserRole;
     especialidad?: string;
     cedulaProfesional?: string;
     telefono?: string;
     area?: string;
     activo: boolean;
     canDeleteStaff?: boolean;
     isDemoAccount?: boolean;
     createdAt?: string;
     updatedAt?: string;
   }
   ```
2. **`src/types/comms.ts` (lines 3-10, 54-58)**:
   ```typescript
   export interface StaffMember {
     id: string;
     nombre: string;
     role: UserRole;
     area?: string;
     activo: boolean;
     pinHash?: string;
   }
   export interface SessionIdentity {
     staffId: string;
     staffNombre: string;
     area?: string;
   }
   ```
3. **`src/components/AccountSettingsModal.tsx` (lines 15-21, 87-121)**:
   ```typescript
   interface Props {
     theme: Theme;
     profile: UserProfile;
     identity: SessionIdentity | null;
     staff: StaffMember[];
     onClose: () => void;
     onSaveProfile: (patch: { nombre?: string; telefono?: string; area?: string }) => Promise<void>;
     onAddStaff: (data: { nombre: string; role: UserProfile['role']; area?: string }) => Promise<void>;
     onChangeIdentity: () => void;
     onScheduleSuspension?: (message: string) => Promise<void>;
     onCancelSuspension?: () => Promise<void>;
     systemMessage?: string;
   }
   ```
   - Lines 87-121 render an un-tabbed panel with inputs only for `newStaffName`, `newStaffRole`, and `newStaffArea`, with a single `+ Agregar` button calling `onAddStaff`. The list renders only `{s.nombre}` and `{ROLE_LABELS[s.role]}` with no edit, toggle active, or delete capabilities.
4. **`src/hooks/useStaffDirectory.ts` (lines 1-51)**:
   - Contains `addStaff`, `updateStaff`, `staffForRole`, `setStaffPin`.
   - Missing: `deleteStaff` and explicit `toggleActiveStaff`.
5. **`src/constants/permissions.ts` (lines 7-17, 222-225)**:
   - `requiresCedulaProfesional(role)` is `true` for `medico`, `cirujano`, `especialista`, `enfermeria`.
   - `requiresStaffIdentity` currently returns `false`.
6. **`src/services/clinicalEngine/clinicalPdfEngine.ts` (lines 243-247) & `src/utils/print.ts` (lines 26-33)**:
   - Signature lines for clinical notes, prescriptions, and NOM-004 PDFs depend on `profile.nombre`, `profile.cedulaProfesional`, and `profile.especialidad`.
7. **`scripts/test-e2e-suite.mjs`**:
   - 52/52 tests passing across 15 modules.

---

## 2. Logic Chain

1. **Premise (Obs 1 & 2)**: The system distinguishes between authenticated users (`UserProfile`) and operational staff subaccounts (`StaffMember`).
2. **Deduction (Obs 3 & 4)**: `AccountSettingsModal.tsx` currently only supports adding staff via `onAddStaff` and viewing a text list. It lacks full CRUD capabilities (editing existing staff, toggling active/inactive status, and deleting records).
3. **Deduction (Obs 1, 2 & 5)**: `StaffMember` in `src/types/comms.ts` is missing critical clinical fields (`cedulaProfesional`, `especialidad`, `turno`, `telefono`, `email`, `isQuickSwitch`), which are mandatory for doctors and specialists under NOM-004 Mexican healthcare standards (`requiresCedulaProfesional`).
4. **Deduction (Obs 6)**: Digital signatures on prescriptions (`RecetaTab`), clinical notes (`NotaMedicaTab`), and insurer reports (`qualitasFill`, `chubbFill`) currently read from `profile`. When staff subaccounts (e.g. Dra. Betzabé) are actively selected, the active staff credentials must dynamically flow into `physicianFromProfile` and `clinicalPdfEngine`.
5. **Conclusion**: `AccountSettingsModal.tsx` must be refactored into a tabbed interface ("Mi Perfil", "Gestión de Personal y Subcuentas", "Seguridad / Sistema") with comprehensive CRUD controls, extended data fields, and real-time synchronization with `useStaffDirectory`, `IdentitySelectModal`, and clinical signature footers.

---

## 3. Caveats

- **Firebase Rules**: Ensure Firestore security rules for collection `/staff` allow authenticated staff managers (`role: administradora` or `director`) to perform write, update, and delete operations.
- **Offline / Local Fallback**: In demo mode or when offline, staff updates should mutate local state smoothly to avoid blocking UI tests.
- **Identity Quick-Switching**: When an account switches active identity, only the identity metadata (display name, cédula, specialty) should switch; RBAC permission boundaries of the host session must remain secure.

---

## 4. Conclusion

The staff administration architecture requires four synchronized enhancements:
1. **Data Model Extension**: Extend `StaffMember` in `src/types/comms.ts` with `cedulaProfesional`, `especialidad`, `turno`, `telefono`, `email`, and `isQuickSwitch`.
2. **Hook Enhancement**: Add `deleteStaff` and status toggling to `useStaffDirectory.ts`.
3. **UI / UX Overhaul**: Upgrade `AccountSettingsModal.tsx` into a multi-tab administrative suite with full CRUD (Add, Edit, Deactivate, Delete), filtering by role and shift, and validation for medical licenses.
4. **Signature & Identity Synchronization**: Ensure active subaccount data flows seamlessly to the header identity switcher, patient audit trails (`usePatients`), and digital signature footers (`NotaMedicaTab`, `RecetaTab`, `Nom004Tab`, `clinicalPdfEngine`).

---

## 5. Verification Method

To independently verify these findings:
1. **Inspect Target Files**:
   - `src/components/AccountSettingsModal.tsx`
   - `src/hooks/useStaffDirectory.ts`
   - `src/types/comms.ts`
   - `src/views/UsersAdminView.tsx`
2. **Execute Baseline Test Suite**:
   ```bash
   node --experimental-strip-types scripts/test-e2e-suite.mjs
   ```
   Confirm all 52 test cases pass cleanly.
3. **Verify Build**:
   ```bash
   npm run build
   ```
