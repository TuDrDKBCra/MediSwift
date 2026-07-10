import { useEffect, useState } from 'react';
import { signInAnonymously, onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '../lib/firebase';

export type ConnectionStatus = 'connecting' | 'connected' | 'error';

export function useFirebaseAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        setStatus('connected');
        setError(null);
      }
    });

    signInAnonymously(auth).catch((err: { code?: string; message?: string }) => {
      console.error('Firebase Auth:', err);
      setStatus('error');
      if (err.code === 'auth/operation-not-allowed') {
        setError('Habilita "Autenticación anónima" en Firebase Console → Authentication → Sign-in method');
      } else {
        setError(err.message ?? 'Error de conexión con Firebase');
      }
    });

    return unsub;
  }, []);

  return { user, status, error };
}