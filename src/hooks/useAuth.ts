import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  reauthenticateWithCredential,
  setPersistence,
  browserLocalPersistence,
  inMemoryPersistence,
  EmailAuthProvider,
  getIdTokenResult,
  type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth } from '../lib/firebase';
import type { UserProfile, UserRole } from '../types/auth';
import type { PlatformAdminRecord } from '../types/tenant';
import {
  usernameToInstitutionalEmail,
  emailToUsername,
} from '../constants/institution';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { createTenantStorage, normalizeInstitutionId } from '../services/tenantStorage';

export type ConnectionStatus = 'connecting' | 'connected' | 'error';

const AUTH_SYNC_CHANNEL = 'mediswift_auth_sync';

interface ResolvedAuthClaims {
  isSuperAdmin: boolean;
  claimInstitutionId: string | null;
  platformAdminData: Partial<PlatformAdminRecord> | null;
}

function broadcastAuthEvent(type: 'LOGIN' | 'LOGOUT', data?: unknown) {
  try {
    if ('BroadcastChannel' in window) {
      const ch = new BroadcastChannel(AUTH_SYNC_CHANNEL);
      ch.postMessage({ type, data, timestamp: Date.now() });
      ch.close();
    }
  } catch (e) {
    console.warn('[AuthSync] Error broadcasting auth event', e);
  }
}

import { getLockedOriginTenantId } from '../utils/bootBrandingSync';

function applyProfileTenantIsolation(profile: UserProfile): void {
  const lockedOriginId = getLockedOriginTenantId();
  if (lockedOriginId) {
    if (normalizeInstitutionId(tenantService.getActiveTenant().id) !== lockedOriginId) {
      tenantService.setActiveTenant(lockedOriginId);
    }
    return;
  }
  if (profile.isDemoAccount) {
    tenantService.setActiveTenant('mediswift-flagship');
    return;
  }
  const targetInstitutionId = normalizeInstitutionId(profile.institutionId || profile.tenantId);
  if (profile.isSuperAdmin) {
    const currentId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    if (
      !tenantService.getExplicitUserSelection() &&
      targetInstitutionId &&
      currentId === 'mediswift-flagship' &&
      targetInstitutionId !== 'mediswift-flagship'
    ) {
      tenantService.setActiveTenant(targetInstitutionId);
    }
    return;
  }
  if (targetInstitutionId) {
    const currentId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    if (currentId !== targetInstitutionId) {
      tenantService.setActiveTenant(targetInstitutionId);
    }
  }
}

function persistSharedSession(profile: UserProfile | null, updateActivity = true) {
  try {
    if (profile) {
      const activeClinicId = normalizeInstitutionId(
        profile.isSuperAdmin
          ? tenantService.getActiveTenant().id
          : (profile.institutionId || tenantService.getActiveTenant().id),
      );
      const sessionData = {
        uid: profile.uid,
        username: profile.username,
        nombre: profile.nombre,
        role: profile.role,
        email: profile.email,
        institutionId: activeClinicId,
        tenantId: activeClinicId,
        isSuperAdmin: profile.isSuperAdmin === true,
        cedula: profile.cedulaProfesional || '',
        especialidad: profile.especialidad || '',
        timestamp: Date.now(),
      };
      const json = JSON.stringify(sessionData);
      const scopedStorage = createTenantStorage(activeClinicId);
      scopedStorage.setJSON('auth_user', sessionData);
      if (updateActivity) {
        scopedStorage.setItem('last_activity', String(Date.now()));
      }

      sessionStorage.setItem('mediswift_auth_user', json);
      sessionStorage.setItem('hc_staff_authenticated', 'true');
      sessionStorage.setItem('mediswift_session_tenant_id', activeClinicId);
      sessionStorage.setItem('ache_swift_session_clinic_id', activeClinicId);
      if (updateActivity) {
        sessionStorage.setItem('mediswift_last_activity', String(Date.now()));
      }

      localStorage.setItem('mediswift_auth_user', json);
      localStorage.setItem('hc_staff_authenticated', 'true');
      if (updateActivity) {
        localStorage.setItem('mediswift_last_activity', String(Date.now()));
      }
      broadcastAuthEvent('LOGIN', sessionData);
    } else {
      const activeClinicId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const scopedStorage = createTenantStorage(activeClinicId);
      scopedStorage.removeItem('auth_user');
      scopedStorage.removeItem('last_activity');

      localStorage.removeItem('mediswift_auth_user');
      sessionStorage.removeItem('mediswift_auth_user');
      localStorage.removeItem('hc_staff_authenticated');
      sessionStorage.removeItem('hc_staff_authenticated');
      localStorage.removeItem('mediswift_last_activity');
      sessionStorage.removeItem('mediswift_last_activity');
      localStorage.removeItem('ache_swift_patient_payload');
      sessionStorage.removeItem('ache_swift_patient_payload');
    }
  } catch (e) {
    console.warn('[AuthSync] Error writing shared session storage', e);
  }
}

async function resolveSuperAdminAndClaims(firebaseUser: User): Promise<ResolvedAuthClaims> {
  let hasSuperAdminClaim = false;
  let claimInstitutionId: string | null = null;

  try {
    const tokenResult = await getIdTokenResult(firebaseUser);
    const claims = tokenResult.claims as Record<string, unknown>;
    hasSuperAdminClaim = claims.superadmin === true && claims.active === true;

    if (typeof claims.institutionId === 'string' && claims.institutionId.trim()) {
      claimInstitutionId = normalizeInstitutionId(claims.institutionId);
    } else if (typeof claims.tenantId === 'string' && claims.tenantId.trim()) {
      claimInstitutionId = normalizeInstitutionId(claims.tenantId);
    }
  } catch (err) {
    console.warn('[useAuth] No se pudieron leer Custom Claims del token:', err);
  }

  // Respaldo preventivo contra `/platform_admins/{uid}` (evita bloqueo previo a Cloud Functions)
  let hasPlatformAdminDoc = false;
  let platformAdminData: Partial<PlatformAdminRecord> | null = null;
  try {
    const adminDb = tenantDatabaseBridge.getGlobalPlatformFirestore('platform_admins');
    const adminSnap = await getDoc(doc(adminDb, 'platform_admins', firebaseUser.uid));
    if (adminSnap.exists()) {
      const raw = adminSnap.data() as Partial<PlatformAdminRecord>;
      if (raw.active === true) {
        hasPlatformAdminDoc = true;
        platformAdminData = raw;
      }
    }
  } catch {
    // Lectura denegada o inexistente para cuentas estándar
  }

  return {
    isSuperAdmin: hasSuperAdminClaim || hasPlatformAdminDoc,
    claimInstitutionId,
    platformAdminData,
  };
}

function normalizeEmployeeProfile(
  firebaseUser: User,
  raw: Partial<UserProfile>,
  institutionId: string,
  isSuperAdmin: boolean,
): UserProfile {
  const email = (raw.email || firebaseUser.email || '').toLowerCase();
  const normalizedInstId = normalizeInstitutionId(raw.institutionId || raw.tenantId || institutionId);
  const role: UserRole = raw.role || 'recepcionista';

  return {
    ...raw,
    uid: firebaseUser.uid,
    email: raw.email || firebaseUser.email || email,
    username: raw.username || emailToUsername(email),
    nombre: raw.nombre || firebaseUser.displayName || emailToUsername(email) || 'Usuario',
    role,
    institutionId: normalizedInstId,
    tenantId: normalizedInstId,
    isSuperAdmin: isSuperAdmin === true,
    activo: raw.activo !== false,
  };
}

async function readCanonicalEmployeeDoc(
  institutionId: string,
  uid: string,
): Promise<Partial<UserProfile> | null> {
  try {
    const empDb = tenantDatabaseBridge.getFirestoreForTenant(institutionId);
    const employeesPath = tenantDatabaseBridge.getInstitutionCollectionPath('employees', institutionId);
    const snap = await getDoc(doc(empDb, employeesPath, uid));
    if (!snap.exists()) return null;
    return snap.data() as Partial<UserProfile>;
  } catch (err) {
    console.warn(`[useAuth] No se pudo leer /institutions/${institutionId}/employees/${uid}:`, err);
    return null;
  }
}

async function loadVerifiedEmployeeProfile(firebaseUser: User): Promise<UserProfile | null> {
  const email = (firebaseUser.email ?? '').toLowerCase();
  const claims = await resolveSuperAdminAndClaims(firebaseUser);
  const lockedOriginId = getLockedOriginTenantId();
  if (lockedOriginId && !claims.isSuperAdmin && claims.claimInstitutionId && claims.claimInstitutionId !== lockedOriginId) {
    console.warn('[useAuth] Acceso bloqueado: el usuario pertenece a otra institución distinta a esta URL exclusiva.');
    return null;
  }
  if (!lockedOriginId && !claims.claimInstitutionId) {
    await tenantService.waitForHydration(1500);
  }
  const activeTenantId = normalizeInstitutionId(lockedOriginId || tenantService.getActiveTenant().id);
  let candidateInstitutionId = lockedOriginId || claims.claimInstitutionId || activeTenantId;

  // Si en arranque frío la sede aún apunta al neutral por defecto sin elección explícita, verificar la institución asignada en /users/{uid}
  if (
    !lockedOriginId &&
    !claims.claimInstitutionId &&
    !tenantService.getExplicitUserSelection() &&
    candidateInstitutionId === 'mediswift-flagship'
  ) {
    try {
      const usersDb = tenantDatabaseBridge.getGlobalPlatformFirestore('users');
      const userHintSnap = await getDoc(doc(usersDb, 'users', firebaseUser.uid));
      if (userHintSnap.exists()) {
        const hintData = userHintSnap.data() as Partial<UserProfile>;
        const hintedInst = normalizeInstitutionId(hintData.institutionId || hintData.tenantId || '');
        if (hintedInst && hintedInst !== 'mediswift-flagship' && hintData.activo !== false) {
          candidateInstitutionId = hintedInst;
        }
      }
    } catch {
      /* continuar con candidateInstitutionId actual */
    }
  }

  // 1. Ruta canónica: `/institutions/{institutionId}/employees/{uid}`
  const canonicalData = await readCanonicalEmployeeDoc(candidateInstitutionId, firebaseUser.uid);
  if (canonicalData) {
    if (canonicalData.activo === false) return null;
    return normalizeEmployeeProfile(
      firebaseUser,
      canonicalData,
      candidateInstitutionId,
      claims.isSuperAdmin,
    );
  }

  // En una URL exclusiva bloqueada (`/c/{slug}` o dominio dedicado), un usuario no-SuperAdmin solo puede autenticarse si existe en esa institución
  if (lockedOriginId && !claims.isSuperAdmin) {
    const usersDb = tenantDatabaseBridge.getGlobalPlatformFirestore('users');
    const legacyCheck = await getDoc(doc(usersDb, 'users', firebaseUser.uid)).catch(() => null);
    if (legacyCheck?.exists()) {
      const ld = legacyCheck.data() as Partial<UserProfile>;
      const legInst = normalizeInstitutionId(ld.institutionId || ld.tenantId || '');
      if (legInst !== lockedOriginId || ld.activo === false) {
        return null;
      }
      return normalizeEmployeeProfile(firebaseUser, ld, lockedOriginId, false);
    }
    return null;
  }

  // 2. Respaldo transicional de solo lectura en `/users/{uid}` antes de completar migración a `/institutions/{id}/employees/{uid}`
  try {
    const usersDb = tenantDatabaseBridge.getGlobalPlatformFirestore('users');
    const legacySnap = await getDoc(doc(usersDb, 'users', firebaseUser.uid));
    if (legacySnap.exists()) {
      const legacyData = legacySnap.data() as Partial<UserProfile>;
      if (legacyData.activo === false) return null;

      const resolvedInstId = normalizeInstitutionId(
        legacyData.institutionId || legacyData.tenantId || candidateInstitutionId,
      );

      if (resolvedInstId !== candidateInstitutionId) {
        const migratedData = await readCanonicalEmployeeDoc(resolvedInstId, firebaseUser.uid);
        if (migratedData) {
          if (migratedData.activo === false) return null;
          return normalizeEmployeeProfile(
            firebaseUser,
            migratedData,
            resolvedInstId,
            claims.isSuperAdmin,
          );
        }
      }

      return normalizeEmployeeProfile(
        firebaseUser,
        legacyData,
        resolvedInstId,
        claims.isSuperAdmin,
      );
    }
  } catch (err) {
    console.warn('[useAuth] No se pudo leer perfil transicional en /users:', err);
  }

  // 3. Super Administrador verificado por Custom Claim `{ superadmin: true, active: true }` o `/platform_admins/{uid}`
  if (claims.isSuperAdmin) {
    return {
      uid: firebaseUser.uid,
      email: firebaseUser.email ?? email,
      username: emailToUsername(email),
      nombre:
        claims.platformAdminData?.nombre ||
        firebaseUser.displayName ||
        'Super Administrador',
      role: 'administradora',
      institutionId: candidateInstitutionId,
      tenantId: candidateInstitutionId,
      isSuperAdmin: true,
      activo: true,
      canDeleteStaff: true,
      canDeletePatient: true,
      canAssignDoctor: true,
    };
  }

  return null;
}

export function useAuthState() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    void setPersistence(auth, browserLocalPersistence).catch(console.warn);

    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        tenantDatabaseBridge.setVerifiedSessionContext(null);
        setUser(null);
        setProfile(null);
        persistSharedSession(null);
        setStatus('connected');
        setProfileError(null);
        setAuthReady(true);
        return;
      }

      const SESSION_TIMEOUT_MS = 20 * 60 * 1000;
      const lastRaw =
        localStorage.getItem('mediswift_last_activity') ||
        sessionStorage.getItem('mediswift_last_activity');
      const lastTime = lastRaw ? parseInt(lastRaw, 10) : 0;
      const now = Date.now();

      if (lastTime > 0 && now - lastTime >= SESSION_TIMEOUT_MS) {
        console.warn(
          `[useAuth] Sesión expirada por inactividad prolongada (${Math.round((now - lastTime) / 60000)} min transcurridos). Cerrando sesión automáticamente...`,
        );
        try {
          sessionStorage.setItem(
            'mediswift_session_expired_message',
            'Su sesión ha expirado por inactividad. Por seguridad hospitalaria, ingrese nuevamente.',
          );
        } catch {}
        tenantDatabaseBridge.setVerifiedSessionContext(null);
        setUser(null);
        setProfile(null);
        persistSharedSession(null);
        await signOut(auth);
        setStatus('connected');
        setProfileError(null);
        setAuthReady(true);
        return;
      }

      // P0 AISLAMIENTO DE SESIÓN (0ms DATA LEAK):
      // Jamás exponer `verifiedUser` / `user` antes de validar el empleado en `/institutions/{institutionId}/employees/{uid}` y fijar la clínica activa.
      setStatus('connecting');
      setProfileError(null);

      try {
        const loaded = await loadVerifiedEmployeeProfile(firebaseUser);
        if (!loaded) {
          tenantDatabaseBridge.setVerifiedSessionContext(null);
          setProfile(null);
          setUser(null);
          persistSharedSession(null);
          setProfileError(
            'Su cuenta no tiene un perfil activo asignado en esta institución. Pida a administración que lo registre en el módulo Usuarios.',
          );
          await signOut(auth);
          setStatus('connected');
          setAuthReady(true);
          return;
        }

        // Aplicar candado de clínica de sesión ANTES de exponer user/profile
        applyProfileTenantIsolation(loaded);
        tenantDatabaseBridge.setVerifiedSessionContext({
          uid: firebaseUser.uid,
          institutionId: normalizeInstitutionId(
            loaded.institutionId || loaded.tenantId || tenantService.getActiveTenant().id,
          ),
          isSuperAdmin: loaded.isSuperAdmin === true,
        });

        const hasExistingActivity = !!lastRaw && !isNaN(lastTime) && lastTime > 0;
        persistSharedSession(loaded, !hasExistingActivity);
        setProfile(loaded);
        setUser(firebaseUser);
        setStatus('connected');
        setError(null);
      } catch (err) {
        console.error('Perfil de usuario:', err);
        tenantDatabaseBridge.setVerifiedSessionContext(null);
        setProfile(null);
        setUser(null);
        persistSharedSession(null);
        const code = (err as { code?: string }).code;
        if (code === 'permission-denied') {
          setProfileError(
            'Permisos de Firestore insuficientes. Verifique las reglas de seguridad institucionales.',
          );
        } else {
          setProfileError('No se pudo cargar su perfil. Verifique conexión a internet y Firebase.');
        }
        await signOut(auth);
        setStatus('error');
      } finally {
        setAuthReady(true);
      }
    });

    return unsub;
  }, []);

  // Escuchar cierre de sesión iniciado en otra pestaña o desde Ache-Swift
  useEffect(() => {
    let ch: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      ch = new BroadcastChannel(AUTH_SYNC_CHANNEL);
      ch.onmessage = (ev) => {
        if (ev.data?.type === 'LOGOUT') {
          tenantDatabaseBridge.setVerifiedSessionContext(null);
          setProfile(null);
          setUser(null);
          persistSharedSession(null);
          if (auth.currentUser) {
            signOut(auth).catch(console.warn);
          }
        }
      };
    }

    return () => {
      if (ch) ch.close();
    };
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    setError(null);
    setProfileError(null);
    const targetEmail = usernameToInstitutionalEmail(identifier);

    try {
      try {
        await setPersistence(auth, browserLocalPersistence);
      } catch (persistErr) {
        console.warn('[useAuth] browserLocalPersistence no disponible, usando inMemoryPersistence:', persistErr);
        try {
          await setPersistence(auth, inMemoryPersistence);
        } catch {}
      }

      let userCred;
      try {
        userCred = await signInWithEmailAndPassword(auth, targetEmail, password);
      } catch (signInErr: unknown) {
        if (password !== password.trim()) {
          try {
            userCred = await signInWithEmailAndPassword(auth, targetEmail, password.trim());
          } catch {
            // Continuar con el flujo de error original
          }
        }
        if (!userCred) {
          throw signInErr;
        }
      }

      let loaded: UserProfile | null = null;
      try {
        loaded = await loadVerifiedEmployeeProfile(userCred.user);
      } catch (profileErr) {
        console.warn('[useAuth] loadVerifiedEmployeeProfile durante login falló, onAuthStateChanged reintentará:', profileErr);
      }

      if (loaded) {
        applyProfileTenantIsolation(loaded);
        tenantDatabaseBridge.setVerifiedSessionContext({
          uid: userCred.user.uid,
          institutionId: normalizeInstitutionId(
            loaded.institutionId || loaded.tenantId || tenantService.getActiveTenant().id,
          ),
          isSuperAdmin: loaded.isSuperAdmin === true,
        });
        persistSharedSession(loaded);
        setProfile(loaded);
        setUser(userCred.user);
        setStatus('connected');
      }
      return loaded;
    } catch (err: unknown) {
      console.error('[useAuth] Error al iniciar sesión:', err);
      const code = (err as { code?: string }).code;
      const rawMsg = (err as { message?: string }).message || '';
      const isNetworkOrFetch =
        code === 'auth/network-request-failed' ||
        rawMsg.toLowerCase().includes('network') ||
        rawMsg.toLowerCase().includes('fetch') ||
        rawMsg.toLowerCase().includes('failed to fetch');

      let message: string;
      if (isNetworkOrFetch) {
        message = 'Error de conexión con Firebase. Verifique su conexión de red o desactive temporalmente VPN / bloqueador de anuncios.';
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-email'
      ) {
        message = 'Nombre de usuario o contraseña incorrectos.';
      } else if (code === 'auth/too-many-requests') {
        message = 'Demasiados intentos fallidos. Espere unos minutos e intente de nuevo.';
      } else if (code === 'auth/operation-not-allowed') {
        message = 'El acceso por usuario/contraseña no está habilitado. Contacte a sistemas.';
      } else if (code === 'auth/user-disabled') {
        message = 'Esta cuenta está deshabilitada. Contacte a administración.';
      } else {
        const detail = code ? ` [${code}]` : rawMsg ? ` [${rawMsg.slice(0, 50)}]` : '';
        message = `No se pudo iniciar sesión${detail}. Verifique sus datos e intente de nuevo.`;
      }
      setError(message);
      throw new Error(message, { cause: err });
    }
  }, []);

  const logout = useCallback(async () => {
    tenantDatabaseBridge.setVerifiedSessionContext(null);
    setProfile(null);
    setUser(null);
    broadcastAuthEvent('LOGOUT');
    persistSharedSession(null);
    await signOut(auth);
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const firebaseUser = auth.currentUser;
      if (!firebaseUser?.email) {
        throw new Error('No hay sesión activa.');
      }
      if (newPassword.length < 6) {
        throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
      }
      const credential = EmailAuthProvider.credential(firebaseUser.email, currentPassword);
      await reauthenticateWithCredential(firebaseUser, credential);
      await updatePassword(firebaseUser, newPassword);
    },
    [],
  );

  const updateOwnProfile = useCallback(
    async (data: {
      nombre?: string;
      telefono?: string;
      cedulaProfesional?: string;
      especialidad?: string;
    }) => {
      const firebaseUser = auth.currentUser;
      if (!firebaseUser) throw new Error('No hay sesión activa.');
      const instId = normalizeInstitutionId(
        profile?.institutionId || tenantService.getActiveTenant().id,
      );
      const patch: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (data.nombre !== undefined) patch.nombre = data.nombre.trim();
      if (data.telefono !== undefined) patch.telefono = data.telefono.trim() || null;
      if (data.cedulaProfesional !== undefined)
        patch.cedulaProfesional = data.cedulaProfesional.trim() || null;
      if (data.especialidad !== undefined) patch.especialidad = data.especialidad.trim() || null;

      const empDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const employeesPath = tenantDatabaseBridge.getInstitutionCollectionPath('employees', instId);
      const canonicalRef = doc(empDb, employeesPath, firebaseUser.uid);
      await setDoc(canonicalRef, patch, { merge: true });

      setProfile((prev) => {
        const next = prev ? { ...prev, ...data } : null;
        persistSharedSession(next);
        return next;
      });
    },
    [profile?.institutionId],
  );

  const isLoadingSession = status === 'connecting' || !authReady;
  const isAuthenticated = !!user && !!profile;
  const verifiedUser = !isLoadingSession && isAuthenticated ? user : null;
  const role = profile?.role ?? null;
  const institutionId = profile?.institutionId ?? null;
  const isSuperAdmin = profile?.isSuperAdmin === true;

  return useMemo(
    () => ({
      user,
      verifiedUser,
      profile,
      role,
      institutionId,
      isSuperAdmin,
      status,
      error,
      profileError,
      login,
      logout,
      changePassword,
      updateOwnProfile,
      isAuthenticated,
      isLoadingSession,
    }),
    [
      user,
      verifiedUser,
      profile,
      role,
      institutionId,
      isSuperAdmin,
      status,
      error,
      profileError,
      login,
      logout,
      changePassword,
      updateOwnProfile,
      isAuthenticated,
      isLoadingSession,
    ],
  );
}

export type AuthContextValue = ReturnType<typeof useAuthState>;

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
