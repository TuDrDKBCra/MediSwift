import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('c:/Users/Jose/Desktop/Proyectos/MedicaCiudad');

console.log('================================================================');
console.log(' EMPIRICAL CHALLENGER 1: R1 & R3 ADVERSARIAL VERIFICATION SUITE');
console.log('================================================================\n');

let passedTests = 0;
let failedTests = 0;

function runTest(name, fn) {
  try {
    process.stdout.write(`[TEST] ${name} ... `);
    fn();
    console.log('✅ PASS');
    passedTests++;
  } catch (err) {
    console.log('❌ FAIL');
    console.error(`       Error: ${err.message}`);
    failedTests++;
  }
}

// -----------------------------------------------------------------------------
// R1: AUTHENTICATION, BOOTSTRAP, PERSISTENCE, BROADCASTCHANNEL & USER ADMIN
// -----------------------------------------------------------------------------

console.log('\n--- SECTION 1: R1 AUTHENTICATION, BOOTSTRAP & PERSISTENCE ---');

const useAuthPath = path.join(ROOT, 'src/hooks/useAuth.ts');
const useAuthContent = fs.readFileSync(useAuthPath, 'utf8');

const useUsersPath = path.join(ROOT, 'src/hooks/useUsers.ts');
const useUsersContent = fs.readFileSync(useUsersPath, 'utf8');

const institutionPath = path.join(ROOT, 'src/constants/institution.ts');
const institutionContent = fs.readFileSync(institutionPath, 'utf8');

const permissionsPath = path.join(ROOT, 'src/constants/permissions.ts');
const permissionsContent = fs.readFileSync(permissionsPath, 'utf8');

runTest('R1.1: Permanent Local Persistence & Keys in useAuth.ts', () => {
  // browserLocalPersistence must be set
  assert.ok(useAuthContent.includes('setPersistence(auth, browserLocalPersistence)'), 'Missing setPersistence with browserLocalPersistence');
  
  // Storage keys for shared session must include mediswift_auth_user, hc_staff_authenticated, mediswift_last_activity
  assert.ok(useAuthContent.includes("sessionStorage.setItem('mediswift_auth_user'"), 'Missing sessionStorage mediswift_auth_user');
  assert.ok(useAuthContent.includes("localStorage.setItem('mediswift_auth_user'"), 'Missing localStorage mediswift_auth_user');
  assert.ok(useAuthContent.includes("sessionStorage.setItem('hc_staff_authenticated', 'true')"), 'Missing sessionStorage hc_staff_authenticated');
  assert.ok(useAuthContent.includes("localStorage.setItem('hc_staff_authenticated', 'true')"), 'Missing localStorage hc_staff_authenticated');
  assert.ok(useAuthContent.includes("sessionStorage.setItem('mediswift_last_activity'"), 'Missing sessionStorage mediswift_last_activity');
  assert.ok(useAuthContent.includes("localStorage.setItem('mediswift_last_activity'"), 'Missing localStorage mediswift_last_activity');

  // Clear keys on logout
  assert.ok(useAuthContent.includes("localStorage.removeItem('mediswift_auth_user')"), 'Missing localStorage removal of mediswift_auth_user');
  assert.ok(useAuthContent.includes("sessionStorage.removeItem('mediswift_auth_user')"), 'Missing sessionStorage removal of mediswift_auth_user');
  assert.ok(useAuthContent.includes("localStorage.removeItem('hc_staff_authenticated')"), 'Missing localStorage removal of hc_staff_authenticated');
  assert.ok(useAuthContent.includes("sessionStorage.removeItem('hc_staff_authenticated')"), 'Missing sessionStorage removal of hc_staff_authenticated');
  assert.ok(useAuthContent.includes("localStorage.removeItem('ache_swift_patient_payload')"), 'Missing localStorage removal of ache_swift_patient_payload');
});

runTest('R1.2: BroadcastChannel Event Sync (mediswift_auth_sync)', () => {
  assert.ok(useAuthContent.includes("const AUTH_SYNC_CHANNEL = 'mediswift_auth_sync'"), 'AUTH_SYNC_CHANNEL constant mismatch');
  assert.ok(useAuthContent.includes("new BroadcastChannel(AUTH_SYNC_CHANNEL)"), 'BroadcastChannel instance creation missing');
  assert.ok(useAuthContent.includes("broadcastAuthEvent('LOGIN'"), 'Missing LOGIN broadcast event');
  assert.ok(useAuthContent.includes("broadcastAuthEvent('LOGOUT')"), 'Missing LOGOUT broadcast event');
  assert.ok(useAuthContent.includes("ch.onmessage"), 'Missing BroadcastChannel message listener for cross-tab sync');
  assert.ok(useAuthContent.includes("signOut(auth)"), 'Missing remote logout trigger in BroadcastChannel listener');
});

runTest('R1.3: Admin Auto-Bootstrap on Clean/New Databases', () => {
  assert.ok(useAuthContent.includes('isBootstrap'), 'Missing bootstrap admin detection');
  assert.ok(useAuthContent.includes('createUserWithEmailAndPassword(auth, targetEmail, password)'), 'Missing bootstrap fallback creation');
  assert.ok(useAuthContent.includes("code === 'auth/user-not-found' || code === 'auth/invalid-credential'"), 'Missing bootstrap error code catching');
  assert.ok(useAuthContent.includes("createProfile(firebaseUser, 'administradora'"), 'Missing admin role assignment for bootstrap profile');
});

runTest('R1.4: Inactive User Deactivation Logic (activo: false)', () => {
  // In loadOrCreateProfile: if user exists but activo === false, return null
  assert.ok(useAuthContent.includes('if (data.activo === false) return null;'), 'Missing inactive user guard in profile loader');
  
  // In onAuthStateChanged: if profile loaded is null, force immediate signOut and error
  assert.ok(useAuthContent.includes('await signOut(auth);'), 'Missing signOut on inactive or missing role profile');
  assert.ok(useAuthContent.includes('setProfileError('), 'Missing profile error message setting');
});

runTest('R1.5: Secondary Firebase App Instance for User Creation', () => {
  // In useUsers.ts: creating staff should not terminate current admin session
  assert.ok(useUsersContent.includes('initializeApp(firebaseConfig, `Secondary-${Date.now()}`)'), 'Missing secondary app initialization');
  assert.ok(useUsersContent.includes('deleteApp(secondary)'), 'Missing deleteApp cleanup for secondary app');
  assert.ok(useUsersContent.includes('createUserWithEmailAndPassword(secondaryAuth'), 'Missing createUser on secondaryAuth');
  assert.ok(useUsersContent.includes("code === 'auth/email-already-in-use'"), 'Missing email already in use fallback');
});

runTest('R1.6: Professional License (Cédula) Enforcement for Medical Roles', () => {
  assert.ok(permissionsContent.includes('requiresCedulaProfesional'), 'Missing requiresCedulaProfesional helper');
  assert.ok(useUsersContent.includes('requiresCedulaProfesional(data.role)'), 'Missing cedula validation in useUsers profile converter');
});

// -----------------------------------------------------------------------------
// R3: CLINICAL MODULES, SOLICITUDES REORGANIZATION & CONSENTIMIENTO AS OPTION 2
// -----------------------------------------------------------------------------

console.log('\n--- SECTION 2: R3 CLINICAL MODULES & SOLICITUDES REORGANIZATION ---');

const solicitudesPath = path.join(ROOT, 'src/components/SolicitudesTab.tsx');
const solicitudesContent = fs.readFileSync(solicitudesPath, 'utf8');

const consentPath = path.join(ROOT, 'src/components/ConsentimientoTab.tsx');
const consentContent = fs.readFileSync(consentPath, 'utf8');

const catalogsPath = path.join(ROOT, 'src/constants/catalogs.ts');
const catalogsContent = fs.readFileSync(catalogsPath, 'utf8');

const urgenciasPath = path.join(ROOT, 'src/components/layout/UrgenciasWorkspace.tsx');
const urgenciasContent = fs.readFileSync(urgenciasPath, 'utf8');

const hisNavPath = path.join(ROOT, 'src/components/layout/HisModuleNav.tsx');
const hisNavContent = fs.readFileSync(hisNavPath, 'utf8');

runTest('R3.1: SolicitudesTab 3-Option Navigation Hierarchy & Order', () => {
  // Check SubTab type definition
  assert.ok(
    solicitudesContent.includes("export type SolicitudSubTab = 'ordenes' | 'consentimiento' | 'interconsulta';"),
    'SolicitudSubTab type definition mismatch or wrong order'
  );

  // Check sub-navigation selector buttons
  const opt1Match = solicitudesContent.indexOf("setActiveSubTab('ordenes')");
  const opt2Match = solicitudesContent.indexOf("setActiveSubTab('consentimiento')");
  const opt3Match = solicitudesContent.indexOf("setActiveSubTab('interconsulta')");

  assert.ok(opt1Match !== -1, 'Option 1 (ordenes) button missing');
  assert.ok(opt2Match !== -1, 'Option 2 (consentimiento) button missing');
  assert.ok(opt3Match !== -1, 'Option 3 (interconsulta) button missing');

  // Verify exact sequential order in JSX: Option 1 < Option 2 < Option 3
  assert.ok(
    opt1Match < opt2Match && opt2Match < opt3Match,
    `Option ordering violation: opt1=${opt1Match}, opt2=${opt2Match}, opt3=${opt3Match}`
  );

  // Verify labels
  assert.ok(solicitudesContent.includes('1. Órdenes Diagnósticas'), 'Option 1 label mismatch');
  assert.ok(solicitudesContent.includes('2. Consentimiento'), 'Option 2 label mismatch');
  assert.ok(solicitudesContent.includes('3. Interconsulta'), 'Option 3 label mismatch');
});

runTest('R3.2: Props Passed to ConsentimientoTab inside SolicitudesTab', () => {
  assert.ok(solicitudesContent.includes('<ConsentimientoTab'), 'ConsentimientoTab is not rendered in SolicitudesTab');
  assert.ok(solicitudesContent.includes('patient={patient}'), 'Missing patient prop in ConsentimientoTab invocation');
  assert.ok(solicitudesContent.includes('theme={theme}'), 'Missing theme prop in ConsentimientoTab invocation');
  assert.ok(solicitudesContent.includes('readOnly={readOnly}'), 'Missing readOnly prop in ConsentimientoTab invocation');
  assert.ok(solicitudesContent.includes('profile={profile}'), 'Missing profile prop in ConsentimientoTab invocation');
  assert.ok(solicitudesContent.includes('onSave={onSave}'), 'Missing onSave prop in ConsentimientoTab invocation');
});

runTest('R3.3: MODULOS_HIS Sanitization (Strictly Pure Clinical Medical Rail)', () => {
  // Catalogs MODULOS_HIS definition
  const modulosRegex = /export const MODULOS_HIS\s*=\s*\[([\s\S]*?)\]\s*as const;/;
  const match = catalogsContent.match(modulosRegex);
  assert.ok(match, 'MODULOS_HIS definition not found in catalogs.ts');
  
  const modulosBody = match[1];
  
  // Must contain only medical modules: signos, nota, solicitudes, receta, nom004
  assert.ok(modulosBody.includes("id: 'signos'"), "Missing 'signos' in MODULOS_HIS");
  assert.ok(modulosBody.includes("id: 'nota'"), "Missing 'nota' in MODULOS_HIS");
  assert.ok(modulosBody.includes("id: 'solicitudes'"), "Missing 'solicitudes' in MODULOS_HIS");
  assert.ok(modulosBody.includes("id: 'receta'"), "Missing 'receta' in MODULOS_HIS");
  assert.ok(modulosBody.includes("id: 'nom004'"), "Missing 'nom004' in MODULOS_HIS");

  // Adversarial check: MUST NOT contain financial or billing tabs
  assert.ok(!modulosBody.includes("'finanzas'"), "Forbidden financial module 'finanzas' found in MODULOS_HIS!");
  assert.ok(!modulosBody.includes("'informe'"), "Forbidden insurance module 'informe' found in MODULOS_HIS!");
  assert.ok(!modulosBody.includes("'cobranza'"), "Forbidden module 'cobranza' found in MODULOS_HIS!");
  assert.ok(!modulosBody.includes("'seguros'"), "Forbidden module 'seguros' found in MODULOS_HIS!");
  assert.ok(!modulosBody.includes("'tarifario'"), "Forbidden module 'tarifario' found in MODULOS_HIS!");

  // Verify HIS_MODULE_GROUPS contains only 'clinica'
  assert.ok(catalogsContent.includes("export type HisModuleGroup = 'clinica';"), "HisModuleGroup contains non-clinical groups");
});

runTest('R3.4: UrgenciasWorkspace Routing & Patient Clinical Rail Isolation', () => {
  // In UrgenciasWorkspace.tsx, verify activeTab switch cases only render medical components
  assert.ok(urgenciasContent.includes("activeTab === 'signos'"), "Missing 'signos' routing");
  assert.ok(urgenciasContent.includes("activeTab === 'nota'"), "Missing 'nota' routing");
  assert.ok(urgenciasContent.includes("activeTab === 'solicitudes'"), "Missing 'solicitudes' routing");
  assert.ok(urgenciasContent.includes("activeTab === 'receta'"), "Missing 'receta' routing");
  assert.ok(urgenciasContent.includes("activeTab === 'nom004'"), "Missing 'nom004' routing");

  // Consentimiento shortcut routes into SolicitudesTab with initialSubTab="consentimiento"
  assert.ok(
    urgenciasContent.includes("activeTab === 'consentimiento'") &&
    urgenciasContent.includes('initialSubTab="consentimiento"'),
    'Missing consent forwarding to SolicitudesTab'
  );

  // Adversarial check: No FinanzasTab or InformeAseguradoraTab rendered directly in UrgenciasWorkspace
  assert.ok(!urgenciasContent.includes('<FinanzasTab'), "Forbidden <FinanzasTab> rendered in UrgenciasWorkspace!");
  assert.ok(!urgenciasContent.includes('<InformeAseguradoraTab'), "Forbidden <InformeAseguradoraTab> rendered in UrgenciasWorkspace!");
  assert.ok(!urgenciasContent.includes('activeTab === \'finanzas\''), "Forbidden 'finanzas' tab active in UrgenciasWorkspace!");
  assert.ok(!urgenciasContent.includes('activeTab === \'informe\''), "Forbidden 'informe' tab active in UrgenciasWorkspace!");
});

// -----------------------------------------------------------------------------
// SUMMARY
// -----------------------------------------------------------------------------

console.log('\n================================================================');
console.log(` RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`);
console.log('================================================================\n');

if (failedTests > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
