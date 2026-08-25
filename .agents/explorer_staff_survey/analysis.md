# Staff Administration & Subaccount Management Investigation

## Executive Summary

This investigation provides a comprehensive architectural survey and gap analysis of the staff configuration, subaccount administration, identity selection, and digital signature systems within the **MedicaCiudad (Medi-Swift)** healthcare application. 

Currently, the application maintains two parallel entity models: **`users`** (authenticated Firebase Auth accounts managed via `UsersAdminView.tsx`) and **`staff`** (subaccount directory members stored in Firestore `staff` collection and used for shift/identity tagging). However, the existing **`AccountSettingsModal.tsx`** offers only a rudimentary read-only list with a basic "add" button, lacking essential CRUD capabilities (editing, deactivating, deleting, role-specific license assignment), multi-tab organization, shift scheduling, and real-time synchronization with digital signature engines.

Below is the complete technical analysis and target architecture for implementing full Staff & Subaccount Administration inside Account Settings.

---

## 1. Current State Assessment: Dual Architecture (`users` vs `staff`)

The codebase contains two related entities that handle personnel:

| Attribute | `UserProfile` (`users/{uid}`) | `StaffMember` (`staff/{id}`) |
| :--- | :--- | :--- |
| **Primary Location** | `src/types/auth.ts` | `src/types/comms.ts` |
| **Storage Collection** | Firestore `users` (keyed by Firebase Auth `uid`) | Firestore `staff` (keyed by UUID) |
| **Authentication** | Direct Firebase Auth login (email/username + password) | Shift/operator selection on top of an authenticated session |
| **Management UI** | `UsersAdminView.tsx` (Admin-only full view) | `AccountSettingsModal.tsx` (Directorio mini-panel) |
| **Fields Available** | `uid`, `email`, `username`, `nombre`, `role`, `especialidad`, `cedulaProfesional`, `telefono`, `area`, `activo`, `canDeleteStaff`, `isDemoAccount`, `createdAt`, `updatedAt` | `id`, `nombre`, `role`, `area`, `activo`, `pinHash` |
| **Missing Fields** | N/A | `cedulaProfesional`, `especialidad`, `turno`, `telefono`, `email`, `isQuickSwitch`, `createdAt`, `updatedAt` |
| **Current CRUD State**| Full Create, Edit, Delete, Toggle Active in `UsersAdminView.tsx` | **Only Create (`addStaff`)** via `useStaffDirectory.ts`; **No Edit, No Delete, No Toggle Active in UI** |

### Interaction & Gaps:
1. **Separation of Concerns**: `users` represents master login credentials, while `staff` represents operational subaccounts / shift personnel (e.g. Dra. Betzabé, reception staff, triage nurses).
2. **Current Disconnection**: While `useStaffDirectory.ts` connects to Firestore `staff` collection with real-time `onSnapshot`, `AccountSettingsModal.tsx` only renders a compact 120px scroll box with `s.nombre` and `ROLE_LABELS[s.role]`, providing no mechanism to update, deactivate, or delete a staff member.
3. **Session Identity Deactivation**: In `App.tsx`, `const [sessionIdentity] = useState<SessionIdentity | null>(null);` is currently static, and `handleChangeIdentity` alerts `"La identidad de empleado está desactivada"`.

---

## 2. Existing `AccountSettingsModal.tsx` Structure & Deficiencies

### Code Analysis of `src/components/AccountSettingsModal.tsx`:
- **Layout**: Single un-tabbed vertical form (`max-w-lg`) mixing user profile fields, session identity display, staff directory list, and system control actions.
- **Section Breakdown**:
  1. **Session Identity**: Read-only box showing `identity.staffNombre` and `identity.area`.
  2. **Account Profile**: Inputs for `nombre`, `telefono`, and `area`. **Missing**: Inputs for `cedulaProfesional` and `especialidad` (even though `useAuth.updateOwnProfile` accepts them).
  3. **Directorio de personal**: Displayed only when `canManageStaff` (`canPerform(profile.role, 'manageStaff')`) is true.
     - Inputs: `newStaffName` (text), `newStaffRole` (select), `newStaffArea` (text).
     - Action: Single `+ Agregar` button calling `onAddStaff`.
     - List: Simple `<ul>` rendering text only. **Zero action buttons (no Edit, no Toggle Active/Deactivate, no Delete)**.
  4. **Control del sistema**: Developer suspension announcement form.

### Deficiencies to Address:
1. **Missing Tab Navigation**: Account Settings should have clear segmented navigation:
   - **Pestaña 1: Mi Perfil y Credenciales** (Personal account info, Cédula Profesional, Specialty, Phone, Hospital Area).
   - **Pestaña 2: Gestión de Personal y Subcuentas** (Full subaccount roster with CRUD, filtering, search, badges, and quick-switch flags).
   - **Pestaña 3: Control y Seguridad** (Password change, role simulation, system announcements/control).
2. **Missing Subaccount Actions**:
   - `onUpdateStaff(id, patch)`
   - `onToggleStaffStatus(id, activo)`
   - `onDeleteStaff(id)`
   - `onSelectIdentity(staffMember)`
3. **Missing Validation**: Medical roles (`medico`, `cirujano`, `especialista`, `enfermeria`) must require `cedulaProfesional`, and specialist roles must require `especialidad`.

---

## 3. Comprehensive Data Model for Staff Subaccounts

### Proposed Extended `StaffMember` Interface (`src/types/comms.ts`):

```typescript
export interface StaffMember {
  id: string;
  nombre: string;
  role: UserRole;
  cedulaProfesional?: string;
  especialidad?: string;
  area?: string;
  turno?: 'matutino' | 'vespertino' | 'nocturno' | 'jornada_acumulada' | 'rotatorio';
  telefono?: string;
  email?: string;
  activo: boolean;
  isQuickSwitch?: boolean;
  pinHash?: string;
  createdAt?: string;
  updatedAt?: any;
}
```

### Role Validation Requirements:
- **`requiresCedulaProfesional(role)`**: Returns `true` for `medico`, `cirujano`, `especialista`, `enfermeria` (`src/constants/permissions.ts`).
- **Specialty Required**: For `especialista` and `cirujano`.
- **Shift Assignment (`turno`)**:
  - `matutino`: 07:00 – 15:00
  - `vespertino`: 15:00 – 22:00
  - `nocturno`: 22:00 – 07:00
  - `jornada_acumulada`: Fines de semana / Festivos (24h / 12h)
  - `rotatorio`: Turnos variables

---

## 4. Proposed Architecture for "Gestión de Personal y Subcuentas"

```
+--------------------------------------------------------------------------------+
| Configuración de Cuenta & Administración de Personal                           |
+--------------------------------------------------------------------------------+
| [ Mi Perfil & Credenciales ]  [ Gestión de Personal & Subcuentas ]  [ Seguridad ]
+--------------------------------------------------------------------------------+
| Subcuentas Activas (8)                    [ + Dar de alta nuevo personal ]     |
| [ Buscar personal... ] [ Filtro por Rol: Todos v ] [ Filtro por Turno: Todos v]|
+--------------------------------------------------------------------------------+
| Nombre & Especialidad     | Rol         | Cédula      | Turno   | Estado | Acciones|
|---------------------------+-------------+-------------+---------+--------+---------|
| Dra. Betzabé Gómez M.     | Médico Urg. | 12851652    | Matutino| Activo | [Editar]|
| Enf. Mariana Torres       | Enfermería  | 9845123     | Vesp.   | Activo | [Desact]|
| Lic. Roberto Sánchez      | Recepción   | —           | Noct.   | Inactiv| [Elimin]|
+--------------------------------------------------------------------------------+
```

### Key Functional Features:
1. **Dedicated Subaccount Modal / Inline Form**:
   - Quick-add & Edit modal with fields: `nombre`, `role`, `cedulaProfesional` (dynamic based on role), `especialidad` (dynamic), `area`, `turno`, `telefono`, `isQuickSwitch`, `activo`.
2. **Deactivation vs Deletion**:
   - Deactivating preserves historical clinical signatures and audit trails while hiding the user from active shift selectors.
   - Deletion includes a strict confirmation dialog (`ConfirmationModal`).
3. **Quick-Switch Identity**:
   - Allows marking key personnel (e.g. Betzabé, on-duty ER physicians) as quick-switch identities in the top header menu.

---

## 5. Real-Time Synchronization & Application-Wide Propagation

Changes in the staff directory immediately propagate across all hospital modules:

```
                      +-----------------------------+
                      | Firestore 'staff' Collection |
                      +--------------+--------------+
                                     |
                         onSnapshot in useStaffDirectory
                                     |
           +-------------------------+-------------------------+
           |                         |                         |
           v                         v                         v
+--------------------+    +--------------------+    +--------------------+
| Identity Selectors |    | Digital Signatures |    | Clinical Audit Log |
| Header / Workstation|   | Notes, Rx, NOM-004 |    | & Presence / Comms |
+--------------------+    +--------------------+    +--------------------+
```

### A. Digital Signature Engines & Footers:
1. **`NotaMedicaTab.tsx` & NOM-004 Expediente PDF (`clinicalPdfEngine.ts`)**:
   - Draws signature line, full physician name (`medNombre`), professional license (`medCed = "Cédula Profesional: " + profile.cedulaProfesional`), and specialty (`medEsp = "Especialidad: " + profile.especialidad`).
   - When a staff subaccount is active (`sessionIdentity` / `uiProfile`), its `nombre`, `cedulaProfesional`, and `especialidad` take precedence over generic account defaults.
2. **`RecetaTab.tsx` & `printRecetaMedica` (`src/utils/print.ts`)**:
   - Calls `physicianFromProfile(effectiveProfile)` to generate the signature footer on double half-letter prescription prints (Original & Copia Farmacia).
3. **Insurer Forms (`qualitasFill.ts`, `chubbFill.ts`, `historiaClinicaDocx.ts`)**:
   - `physicianFields(effectiveProfile)` populates doctor fields (`Text146`–`Text151` in Quálitas PDF; header/footer replacement in Word `.docx`).

### B. Audit Trail in `usePatients.ts`:
- Every patient record save records:
  ```typescript
  lastModifiedBy: audit.identity?.staffNombre ?? audit.profile.nombre,
  lastModifiedStaffId: audit.identity?.staffId ?? null,
  lastModifiedRole: audit.profile.role,
  lastModifiedUid: user.uid,
  lastModifiedAt: new Date().toISOString()
  ```

### C. Presence & Communications:
- `usePresence.ts` publishes `staffNombre` and `staffId` to the hospital-wide presence registry.
- `useChat.ts` stamps outgoing messages with the active staff operator name (`senderName`).

---

## 6. Persistence Mechanisms & Offline Resilience

1. **Firestore Collections**:
   - `/staff/{id}`: Subaccounts and staff roster documents.
   - `/users/{uid}`: Primary authenticated accounts.
2. **Session / Local Storage**:
   - `sessionStorage.getItem('mediswift_session_identity')`: Current active workstation operator.
   - `sessionStorage.getItem('mediswift_auth_user')`: Authenticated session token and credentials cache.
3. **Multi-Tab / Multi-Window Sync**:
   - `BroadcastChannel('mediswift_auth_sync')`: Notifies open windows and Ache-Swift instances of auth and identity events.

---

## 7. Existing Tests & Verification Coverage

### Current Suite Status:
- `scripts/test-e2e-suite.mjs` executes **52/52 passing tests** across 15 modules (Tiers 1-4).
- **Relevant Existing Test Modules**:
  - `M01`: Authentication, Session, and RBAC Permissions (`TC-01` to `TC-05`).
  - `M06`: Medical Prescription & Physician Printing (`TC-25` to `TC-29`).
  - `M08`: Insurer Report Physician Auto-fill (`TC-35` to `TC-38`).
  - `M04`: NOM-004 Clinical Note & Word DOCX Physician Header/Footer Replacement (`TC-20`).

### Target Test Suite Enhancements for Staff Administration:
1. **TC-STAFF-01 (CRUD Validation)**: Test adding, editing, deactivating, and deleting a `StaffMember` in `useStaffDirectory`.
2. **TC-STAFF-02 (Medical Role Validation)**: Verify that medical staff without a Cédula Profesional are rejected during creation/update.
3. **TC-STAFF-03 (Signature Propagation)**: Verify that when active identity changes to a staff member (e.g. Betzabé), `physicianFromProfile` and `clinicalPdfEngine` use her Cédula and specialty.
4. **TC-STAFF-04 (Audit Trail Reflection)**: Verify that `savePatient` writes the correct `lastModifiedStaffId` and `lastModifiedBy`.
