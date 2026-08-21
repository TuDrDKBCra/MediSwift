import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';

const firebaseConfig = {
  apiKey: 'AIzaSyDXdYJitkWce4HGzw-o0Pw9dZuuyoKTVuA',
  authDomain: 'mediswift-hospital.firebaseapp.com',
  projectId: 'mediswift-hospital',
  storageBucket: 'mediswift-hospital.firebasestorage.app',
  messagingSenderId: '286501352631',
  appId: '1:286501352631:web:fc414c9599c0d210b2c932',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

try {
  const cred = await signInWithEmailAndPassword(auth, 'demo@mediswift.com', 'Demo-446339f2!');
  console.log('Login OK:', cred.user.uid, cred.user.email);
} catch (e) {
  console.error('Login error:', e.message);
}
