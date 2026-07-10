import { useState, type FormEvent } from 'react';
import { logoUrl } from '../assets/brand';
import { Stethoscope } from '../constants/icons';

interface Props {
  onLogin: (email: string, password: string) => Promise<void>;
  error: string | null;
  loading: boolean;
}

export function LoginScreen({ onLogin, error, loading }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onLogin(email, password);
  };

  return (
    <div className="min-h-screen min-h-[100dvh] bg-gradient-to-br from-mdc-navy via-slate-900 to-mdc-navy flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <img
            src={logoUrl}
            alt="Médica de la Ciudad"
            className="h-16 mx-auto mb-4 bg-white rounded-lg px-3 py-2 shadow-lg"
          />
          <div className="flex items-center justify-center gap-2 text-mdc-teal mb-2">
            <Stethoscope className="w-5 h-5" strokeWidth={1.75} />
            <span className="text-xs font-bold uppercase tracking-widest">HIS Urgencias</span>
          </div>
          <h1 className="text-xl font-bold text-white">Médica de la Ciudad</h1>
          <p className="text-sm text-slate-400 mt-1">Mexicali, B.C.</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl shadow-2xl p-6 sm:p-8 space-y-5"
        >
          <div>
            <h2 className="text-lg font-bold text-mdc-navy">Iniciar sesión</h2>
            <p className="text-sm text-slate-500 mt-1">
              Acceso personalizado según su rol en el hospital
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg" role="alert">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="login-email" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Correo institucional
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 text-base border border-slate-300 rounded-lg focus:ring-2 focus:ring-mdc-blue focus:border-mdc-blue min-h-[48px]"
              placeholder="nombre@medicadelaciudad.com"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Contraseña
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 text-base border border-slate-300 rounded-lg focus:ring-2 focus:ring-mdc-blue focus:border-mdc-blue min-h-[48px]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-mdc-blue hover:bg-mdc-blue-dark disabled:opacity-60 text-white font-bold py-3.5 rounded-lg transition min-h-[48px] text-base"
          >
            {loading ? 'Verificando…' : 'Entrar al sistema'}
          </button>

          <p className="text-xs text-slate-400 text-center leading-relaxed">
            Compatible con computadora, tablet y móvil. Cada usuario ve solo los módulos de su área.
          </p>
        </form>
      </div>
    </div>
  );
}