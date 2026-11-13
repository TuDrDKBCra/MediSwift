import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updatePassword,
  reauthenticateWithCredential,
  setPersistence,
  browserLocalPersistence,
  inMemoryPersistence,
  EmailAuthProvider,
  type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import type { UserProfile, UserRole } from '../types/auth';
import {
  DEFAULT_BOOTSTRAP_ADMIN_EMAIL,
  isInstitutionalEmail,
  usernameToInstitutionalEmail,
  emailToUsername,
} from '../constants/institution';
import { isDemoEmail } from '../constants/demo';
import { stripUndefined } from '../utils/firestore';
import { tenantService } from '../services/tenantService';
import { buildDemoProfile, DEMO_TENANT_ID, DEMO_UID, endDemoSession, isDemoSession } from '../lib/demoSession';

export type ConnectionStatus = 'connecting' | 'connected' | 'error';

const rawBootstrap =
  (import.meta.env.VITE_BOOTSTRAP_ADMIN_EMAIL as string | undefined)?.trim() || DEFAULT_BOOTSTRAP_ADMIN_EMAIL;
const BOOTSTRAP_EMAIL = isInstitutionalEmail(rawBootstrap)
  ? rawBootstrap.toLowerCase()
  : DEFAULT_BOOTSTRAP_ADMIN_EMAIL;

const AUTH_SYNC_CHANNEL = 'mediswift_auth_sync';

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

function applyProfileTenantIsolation(profile: UserProfile): void {
  if (profile.isDemoAccount) {
    tenantService.setActiveTenant(DEMO_TENANT_ID);
    return;
  }
  if (profile.tenantId && profile.tenantId.trim()) {
    const currentId = tenantService.getActiveTenant().id;
    if (currentId !== profile.tenantId.trim()) {
      tenantService.setActiveTenant(profile.tenantId.trim());
    }
  }
}

function persistSharedSession(profile: UserProfile | null, updateActivity = true) {
  try {
    if (profile) {
      const activeClinicId = tenantService.getActiveTenant().id;
      const sessionData = {
        uid: profile.uid,
        username: profile.username,
        nombre: profile.nombre,
        role: profile.role,
        email: profile.email,
        tenantId: activeClinicId,
        cedula: profile.cedulaProfesional || '',
        especialidad: profile.especialidad || '',
        timestamp: Date.now(),
      };
      const json = JSON.stringify(sessionData);
      sessionStorage.setItem('mediswift_auth_user', json);
      sessionStorage.setItem('hc_staff_authenticated', 'true');
      sessionStorage.setItem('mediswift_session_tenant_id', activeClinicId);
      sessionStorage.setItem(
        'ache_swift_session_clinic_id',
        activeClinicId === 'mediswift-flagship' ? 'mediswift-general' : activeClinicId,
      );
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

async function createProfile(
  firebaseUser: User,
  role: UserRole = 'administradora',
  nombre?: string,
  isDemoAccount = false,
): Promise<UserProfile> {
  const ref = doc(db, 'users', firebaseUser.uid);
  const email = (firebaseUser.email ?? '').toLowerCase();
  const profile: UserProfile = {
    uid: firebaseUser.uid,
    email: firebaseUser.email ?? email,
    username: emailToUsername(email),
    nombre: nombre ?? firebaseUser.displayName ?? email.split('@')[0] ?? 'Usuario',
    role,
    activo: true,
    isDemoAccount: !!isDemoAccount,
    ...(isDemoAccount ? { tenantId: 'mediswift-flagship' } : {}),
    createdAt: new Date().toISOString(),
  };
  await setDoc(ref, stripUndefined({ ...profile, updatedAt: serverTimestamp() }), { merge: true });
  return profile;
}

async function loadOrCreateProfile(firebaseUser: User): Promise<UserProfile | null> {
  const ref = doc(db, 'users', firebaseUser.uid);
  const email = (firebaseUser.email ?? '').toLowerCase();

  try {
    const snap = await getDoc(ref);

    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      if (data.activo === false) return null;
      // La cuenta demo antigua ya no entra con usuario/contraseña: el demo es el modo observador local.
      if (data.isDemoAccount === true || isDemoEmail(data.email || email)) return null;
      return {
        ...data,
        uid: firebaseUser.uid,
        username: data.username || emailToUsername(data.email || email),
      };
    }
  } catch (e) {
    console.warn('[useAuth] Could not read users doc, trying fallback profile:', e);
  }

  // Primer ingreso: crear perfil automáticamente
  const isBootstrapAccount = !BOOTSTRAP_EMAIL || email === BOOTSTRAP_EMAIL || email.startsWith('admin@');
  if (isBootstrapAccount) {
    return createProfile(firebaseUser, 'administradora', 'Administrador del sistema');
  }

  if (isDemoEmail(email)) {
    // Nunca crear perfil (ni de administración) para la cuenta demo antigua.
    return null;
  }

  // Si el usuario es institucional (@mediswift.com), crear o recuperar perfil básico
  if (isInstitutionalEmail(email)) {
    const rawName = emailToUsername(email);
    const inferredRole: UserRole = rawName.startsWith('dr') || rawName.startsWith('medico')
      ? 'medico'
      : rawName.startsWith('enf')
      ? 'enfermeria'
      : rawName.startsWith('seguros') || rawName.startsWith('coord')
      ? 'coordinadora_seguros'
      : rawName.startsWith('farm')
      ? 'farmacia'
      : rawName.startsWith('dir')
      ? 'director'
      : rawName === 'admin'
      ? 'administradora'
      : 'recepcionista';

    const formattedName = rawName.charAt(0).toUpperCase() + rawName.slice(1).replace(/[._-]/g, ' ');
    return createProfile(firebaseUser, inferredRole, formattedName);
  }

  return null;
}

/** Usuario local del modo observador: no es una sesión de Firebase Auth (no tiene token). */
export function buildDemoUser(): User {
  return {
    uid: DEMO_UID,
    email: null,
    displayName: 'Modo observador',
    isAnonymous: true,
    emailVerified: false,
    providerData: [],
    providerId: 'mediswift-demo-local',
    getIdToken: () => Promise.reject(new Error('Modo observador: sin token')),
    getIdTokenResult: () => Promise.reject(new Error('Modo observador: sin token')),
    reload: () => Promise.resolve(),
    toJSON: () => ({ uid: DEMO_UID }),
  } as unknown as User;
}

export function useAuth() {
  const [demoMode] = useState(() => isDemoSession());
  const [user, setUser] = useState<User | null>(() => (demoMode ? buildDemoUser() : null));
  const [profile, setProfile] = useState<UserProfile | null>(() => (demoMode ? buildDemoProfile() : null));
  const [status, setStatus] = useState<ConnectionStatus>(demoMode ? 'connected' : 'connecting');
  const [error, setError] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(demoMode);

  // Modo observador: sin Firebase Auth. Perfil local sin privilegios; nada se guarda fuera de la pestaña.
  useEffect(() => {
    if (!demoMode) return;
    // Desacoplar esta pestaña de la sesión persistida de otras pestañas (no cierra la sesión de nadie).
    void setPersistence(auth, inMemoryPersistence).catch(() => {});
    const demoProfile = buildDemoProfile();
    applyProfileTenantIsolation(demoProfile);
    persistSharedSession(demoProfile);
  }, [demoMode]);

  useEffect(() => {
    if (demoMode) return;
    void setPersistence(auth, browserLocalPersistence).catch(console.warn);

    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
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
      // Jamás exponer `user` a los hooks de datos antes de validar `profile` y fijar la clínica activa.
      setStatus('connecting');
      setProfileError(null);

      try {
        const loaded = await loadOrCreateProfile(firebaseUser);
        if (!loaded) {
          setProfile(null);
          setUser(null);
          persistSharedSession(null);
          setProfileError(
            'Su cuenta no tiene rol asignado. Pida a administración que lo registre en el módulo Usuarios.',
          );
          await signOut(auth);
          setStatus('connected');
          setAuthReady(true);
          return;
        }

        // Aplicar candado de clínica de sesión ANTES de exponer user/profile
        applyProfileTenantIsolation(loaded);

        const hasExistingActivity = !!lastRaw && !isNaN(lastTime) && lastTime > 0;
        persistSharedSession(loaded, !hasExistingActivity);
        setProfile(loaded);
        setUser(firebaseUser);
        setStatus('connected');
        setError(null);
      } catch (err) {
        console.error('Perfil de usuario:', err);
        setProfile(null);
        setUser(null);
        persistSharedSession(null);
        const code = (err as { code?: string }).code;
        if (code === 'permission-denied') {
          setProfileError(
            'Permisos de Firestore insuficientes. Ejecute desplegar-firebase.bat para actualizar las reglas.',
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
  }, [demoMode]);

  // Escuchar cierre de sesión iniciado en otra pestaña o desde Ache-Swift
  useEffect(() => {
    let ch: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      ch = new BroadcastChannel(AUTH_SYNC_CHANNEL);
      ch.onmessage = (ev) => {
        if (ev.data?.type === 'LOGOUT') {
          if (isDemoSession()) {
            endDemoSession();
            return;
          }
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
    if (isDemoSession()) throw new Error('Cierre el modo observador para iniciar sesión.');
    setError(null);
    setProfileError(null);
    const targetEmail = usernameToInstitutionalEmail(identifier);
    const cleanId = identifier.trim().toLowerCase();
    const isBootstrap = cleanId === 'admin' || targetEmail === BOOTSTRAP_EMAIL || targetEmail.startsWith('admin@');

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
          const code = (signInErr as { code?: string }).code;
          if (isBootstrap && (code === 'auth/user-not-found' || code === 'auth/invalid-credential')) {
            try {
              userCred = await createUserWithEmailAndPassword(auth, targetEmail, password.trim());
            } catch {
              throw signInErr;
            }
          } else {
            throw signInErr;
          }
        }
      }

      let loaded: UserProfile | null = null;
      try {
        loaded = await loadOrCreateProfile(userCred.user);
      } catch (profileErr) {
        console.warn('[useAuth] loadOrCreateProfile durante login falló, onAuthStateChanged reintentará:', profileErr);
      }

      if (loaded) {
        applyProfileTenantIsolation(loaded);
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

      let message = 'Error al iniciar sesión';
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
      throw new Error(message);
    }
  }, []);

  const logout = useCallback(async () => {
    if (isDemoSession()) {
      // Borra todo lo del observador (almacén temporal de la pestaña) y vuelve al login.
      broadcastAuthEvent('LOGOUT');
      setProfile(null);
      setUser(null);
      endDemoSession();
      return;
    }
    setProfile(null);
    setUser(null);
    broadcastAuthEvent('LOGOUT');
    persistSharedSession(null);
    await signOut(auth);
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (isDemoSession()) throw new Error('Modo observador: no disponible.');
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
      if (isDemoSession()) throw new Error('Modo observador: el perfil no se puede modificar.');
      const firebaseUser = auth.currentUser;
      if (!firebaseUser) throw new Error('No hay sesión activa.');
      const ref = doc(db, 'users', firebaseUser.uid);
      const patch: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (data.nombre !== undefined) patch.nombre = data.nombre.trim();
      if (data.telefono !== undefined) patch.telefono = data.telefono.trim() || null;
      if (data.cedulaProfesional !== undefined)
        patch.cedulaProfesional = data.cedulaProfesional.trim() || null;
      if (data.especialidad !== undefined) patch.especialidad = data.especialidad.trim() || null;
      await setDoc(ref, patch, { merge: true });
      setProfile((prev) => {
        const next = prev ? { ...prev, ...data } : null;
        persistSharedSession(next);
        return next;
      });
    },
    [],
  );

  return {
    user,
    profile,
    role: profile?.role ?? null,
    status,
    error,
    profileError,
    login,
    logout,
    changePassword,
    updateOwnProfile,
    isAuthenticated: !!user && !!profile,
    isLoadingSession: status === 'connecting' || !authReady,
  };
}
