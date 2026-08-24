# Handoff Report — Explorer 2: R2 Security & Database Evaluation

## 1. Observation
- **Service Account Key Exposure:** File `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\serviceAccountKey.json` contains a live Google Cloud private RSA key (`private_key_id: "83b7f974de82bd41ac612e72823e386750096eef"`, `client_email: "firebase-adminsdk-fbsvc@mediswift-hospital.iam.gserviceaccount.com"`).
- **Public Clinical Data Leak:** File `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\index.html` at line 3985 embeds `<script type="application/json" id="recovered_hc_backup">{"version":1,"exportedAt":"2026-08-02T05:44:18.206...` containing complete unencrypted patient medical histories, diagnostics, and personal info, served statically without authentication.
- **Unrestricted Firestore Rules:** `firestore.rules` lines 11-54 assign `allow read, write: if isSignedIn();` or `allow read: if isSignedIn(); allow write: if isSignedIn();` to all collections (`/users/{userId}`, `/patients/{patientId}`, `/settings/{docId}`, `/meds/{medId}`, `/staff/{staffId}`, `/chat_messages/{msgId}`, `/announcements/{annId}`, `/pharmacy_requests/{requestId}`).
- **Insecure Admin Auto-Creation:** `src/hooks/useAuth.ts` lines 125-128 contains `const isBootstrapAccount = !BOOTSTRAP_EMAIL || email === BOOTSTRAP_EMAIL; if (isBootstrapAccount) { return createProfile(firebaseUser, 'administradora', 'Administradora del sistema'); }`. If `VITE_BOOTSTRAP_ADMIN_EMAIL` is missing or empty, any newly created user becomes administrator.
- **Demo Account Elevation:** `src/hooks/useAuth.ts` lines 130-132 creates any demo login (`isDemoEmail(email)`) with `role: 'administradora'` with full access to live Firestore.
- **Global Unpartitioned Listeners:** `src/hooks/usePatients.ts` line 35 runs `onSnapshot(collection(db, 'patients'), ...)` listening to all patients without limits or pagination. `src/hooks/useChat.ts` line 28 runs `onSnapshot(query(collection(db, 'chat_messages'), orderBy('createdAt', 'asc')), ...)` exposing all hospital chats.
- **Incomplete User Deletion:** `src/hooks/useUsers.ts` lines 115-117 deletes only Firestore document `doc(db, 'users', uid)` leaving the Firebase Auth identity active.

## 2. Logic Chain
1. **From Observation 1 (`serviceAccountKey.json`):** Direct possession of the private key grants Firebase Admin SDK access that bypasses all security rules, giving root access to the entire GCP project and Firestore database.
2. **From Observation 2 (`public/ache-swift/index.html`):** Static files in `public/` are served by Vite and Firebase Hosting with zero authentication. Therefore, anyone on the internet can read patient Protected Health Information (PHI), violating LFPDPPP Articles 3, 9, 19, and 20.
3. **From Observation 3 (`firestore.rules`):** Because rules check only `request.auth != null` and never check user roles, any logged-in user can overwrite `/users/{uid}` to elevate themselves to `administradora`, modify diagnoses in `/patients/{id}`, alter controlled medication stock in `/meds/{id}`, or eavesdrop on `/chat_messages`.
4. **From Observation 4 & 5 (`useAuth.ts`):** Client-side bootstrap and demo logic assigns `administradora` role directly to users without backend validation, creating multiple privilege escalation pathways.
5. **From Observation 6 (`usePatients.ts`, `useChat.ts`):** Loading entire collections on every client via `onSnapshot` causes memory bloat, high egress costs, race conditions on concurrent writes, and eavesdropping on private chats.
6. **From Observation 7 (`useUsers.ts`):** Deleting a user in Firestore without deleting the account in Firebase Auth creates orphaned credentials that can still generate valid Firebase Auth tokens.

## 3. Caveats
- No live network penetration tests were performed against the Firebase project endpoints (all analysis was static and code-level).
- The exact number of historical patient records in production Firestore could not be queried live without invoking external network requests; however, local backups and scripts indicate high record density.
- No other caveats.

## 4. Conclusion
MedicaCiudad presents severe vulnerabilities (P0) in its cloud security layer: exposed service account credentials, open Firestore security rules with zero server-side RBAC, a public PHI data leak in static hosting files, and unpartitioned, non-paginated database queries. The system requires immediate credential rotation, removal of public backup files, deployment of hardened Firestore security rules with server-verified claims, and restructuring of the patient data model into subcollections before any production usage.

## 5. Verification Method
1. **Inspect Service Account Key:** View `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\serviceAccountKey.json` to verify the presence of RSA private key.
2. **Inspect Public HTML Backup:** Run `Select-String -Path 'public/ache-swift/index.html' -Pattern 'recovered_hc_backup'` to confirm line 3985 contains unencrypted patient records.
3. **Inspect Firestore Rules:** View `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\firestore.rules` lines 11-54 to verify all collections lack role and user isolation checks.
4. **Inspect Auth Hooks:** View `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\hooks\useAuth.ts` lines 125-132 to verify admin bootstrap and demo role promotion logic.
5. **Full Analysis Artifact:** Complete audit findings and hardened rules are documented in `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_m1_2\analysis.md`.
