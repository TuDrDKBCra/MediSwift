import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  reauthenticateWithCredential,
  setPersistence,
  browserSessionPersistence,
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

function persistSharedSession(profile: UserProfile | null) {
  try {
    if (profile) {
      const sessionData = {
        uid: profile.uid,
        username: profile.username,
        nombre: profile.nombre,
        role: profile.role,
        email: profile.email,
        cedula: profile.cedulaProfesional || '',
        especialidad: profile.especialidad || '',
        timestamp: Date.now(),
      };
      sessionStorage.setItem('mediswift_auth_user', JSON.stringify(sessionData));
      sessionStorage.setItem('hc_staff_authenticated', 'true');
      sessionStorage.setItem('mediswift_last_activity', String(Date.now()));
      sessionStorage.setItem('mediswift_session_active', '1');
      // Limpiar datos persistentes en localStorage para evitar sesiones automáticas al reabrir navegador
      localStorage.removeItem('mediswift_auth_user');
      localStorage.removeItem('hc_staff_authenticated');
      localStorage.removeItem('mediswift_last_activity');
      broadcastAuthEvent('LOGIN', sessionData);
    } else {
      localStorage.removeItem('mediswift_auth_user');
      sessionStorage.removeItem('mediswift_auth_user');
      sessionStorage.removeItem('mediswift_session_active');
      localStorage.removeItem('hc_staff_authenticated');
      sessionStorage.removeItem('hc_staff_authenticated');
      localStorage.removeItem('ache_swift_patient_payload');
      sessionStorage.removeItem('ache_swift_patient_payload');
      broadcastAuthEvent('LOGOUT');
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
    isDemoAccount: isDemoAccount || undefined,
    createdAt: new Date().toISOString(),
  };
  await setDoc(ref, { ...profile, updatedAt: serverTimestamp() });
  return profile;
}

async function loadOrCreateProfile(firebaseUser: User): Promise<UserProfile | null> {
  const ref = doc(db, 'users', firebaseUser.uid);
  const email = (firebaseUser.email ?? '').toLowerCase();

  const snap = await getDoc(ref);

  if (snap.exists()) {
    const data = snap.data() as UserProfile;
    if (data.activo === false) return null;
    return {
      ...data,
      uid: firebaseUser.uid,
      username: data.username || emailToUsername(data.email || email),
    };
  }

  // Primer ingreso: crear perfil automáticamente
  const isBootstrapAccount = !BOOTSTRAP_EMAIL || email === BOOTSTRAP_EMAIL;
  if (isBootstrapAccount) {
    return createProfile(firebaseUser, 'administradora', 'Administradora del sistema');
  }

  if (isDemoEmail(email)) {
    return createProfile(firebaseUser, 'administradora', 'Exploración — Demostración', true);
  }

  return null;
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    // Asegurar que Firebase use browserSessionPersistence por defecto
    void setPersistence(auth, browserSessionPersistence).catch(console.warn);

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

      // Si no existe la marca de sesión activa en sessionStorage (ej. se reabrió pestaña o navegador),
      // forzar cierre para requerir login explícito
      const isSessionActive = sessionStorage.getItem('mediswift_session_active');
      if (!isSessionActive) {
        await signOut(auth).catch(console.warn);
        setUser(null);
        setProfile(null);
        persistSharedSession(null);
        setStatus('connected');
        setAuthReady(true);
        return;
      }

      setUser(firebaseUser);
      setStatus('connecting');
      setProfileError(null);

      try {
        const loaded = await loadOrCreateProfile(firebaseUser);
        if (!loaded) {
          setProfile(null);
          persistSharedSession(null);
          setProfileError(
            'Su cuenta no tiene rol asignado. Pida a administración que la registre en el módulo Usuarios.',
          );
          await signOut(auth);
          setUser(null);
          setStatus('connected');
          setAuthReady(true);
          return;
        }
        setProfile(loaded);
        persistSharedSession(loaded);
        setStatus('connected');
        setError(null);
      } catch (err) {
        console.error('Perfil de usuario:', err);
        setProfile(null);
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
        setUser(null);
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
          if (auth.currentUser) {
            signOut(auth).catch(console.warn);
          }
          setProfile(null);
          setUser(null);
          persistSharedSession(null);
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
      await setPersistence(auth, browserSessionPersistence);
      sessionStorage.setItem('mediswift_session_active', '1');
      await signInWithEmailAndPassword(auth, targetEmail, password);
    } catch (err: unknown) {
      sessionStorage.removeItem('mediswift_session_active');
      const code = (err as { code?: string }).code;
      let message = 'Error al iniciar sesión';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-email'
      ) {
        message = 'Nombre de usuario o contraseña incorrectos.';
      } else if (code === 'auth/too-many-requests') {
        message = 'Demasiados intentos fallidos. Espere unos minutos e intente de nuevo.';
      } else if (code === 'auth/operation-not-allowed') {
        message = 'Habilite "Correo/Contraseña" en Firebase Console → Authentication.';
      } else {
        message = (err as { message?: string }).message ?? message;
      }
      setError(message);
      throw new Error(message);
    }
  }, []);

  const logout = useCallback(async () => {
    persistSharedSession(null);
    await signOut(auth);
    setProfile(null);
    setUser(null);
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