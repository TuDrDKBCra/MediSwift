import { useState, type FormEvent } from 'react';
import { BrandLogo } from './BrandLogo';
import { Stethoscope } from '../constants/icons';
import {
  INSTITUTIONAL_EMAIL_DOMAIN,
  INSTITUTIONAL_EMAIL_PATTERN_ATTR,
  institutionalEmailPlaceholder,
} from '../constants/institution';
import { getDemoLoginConfig } from '../constants/demo';
import { BRAND_NAME, BRAND_LOCATION, BRAND_TAGLINE } from '../constants/brandMeta';
import { Download, Share2 } from '../constants/icons';
import { usePwaInstall } from '../hooks/usePwaInstall';

interface Props {
  onLogin: (email: string, password: string) => Promise<void>;
  onDemoLogin?: () => Promise<void>;
  error: string | null;
  loading: boolean;
}

export function LoginScreen({ onLogin, onDemoLogin, error, loading }: Props) {
  const demo = getDemoLoginConfig();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { canInstall, install, isIos, installed } = usePwaInstall();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onLogin(email, password);
  };

  return (
    <div className="min-h-screen min-h-[100dvh] bg-gradient-to-br from-[#0f1f33] via-[#1a2e4a] to-[#0d2847] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <BrandLogo className="h-20 mx-auto mb-5" onDark />
          <div className="flex items-center justify-center gap-2 text-mdc-teal mb-2">
            <Stethoscope className="w-5 h-5" strokeWidth={1.75} />
            <span className="text-xs font-bold uppercase tracking-widest text-teal-300">{BRAND_TAGLINE}</span>
          </div>
          <h1 className="text-2xl font-bold text-white">{BRAND_NAME}</h1>
          <p className="text-sm text-slate-300 mt-1">{BRAND_LOCATION}</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-slate-900/90 backdrop-blur border border-slate-600 rounded-2xl shadow-2xl p-6 sm:p-8 space-y-5"
        >
          <div>
            <h2 className="text-lg font-bold text-white">Iniciar sesión</h2>
            <p className="text-sm text-slate-300 mt-1">
              Acceso personalizado según su rol en el hospital
            </p>
          </div>

          {error && (
            <div className="bg-red-950/80 border border-red-500 text-red-100 text-sm px-4 py-3 rounded-lg" role="alert">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="login-email" className="block text-sm font-semibold text-slate-100 mb-1.5">
              Correo institucional
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 text-base bg-slate-800 border border-slate-500 text-white placeholder:text-slate-400 rounded-lg focus:ring-2 focus:ring-mdc-teal focus:border-mdc-teal min-h-[48px]"
              placeholder={institutionalEmailPlaceholder()}
              pattern={INSTITUTIONAL_EMAIL_PATTERN_ATTR}
              title={`Solo correos @${INSTITUTIONAL_EMAIL_DOMAIN}`}
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Use su cuenta institucional @{INSTITUTIONAL_EMAIL_DOMAIN}
            </p>
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-semibold text-slate-100 mb-1.5">
              Contraseña
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 text-base bg-slate-800 border border-slate-500 text-white rounded-lg focus:ring-2 focus:ring-mdc-teal focus:border-mdc-teal min-h-[48px]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-mdc-teal hover:bg-teal-500 disabled:opacity-60 text-mdc-navy font-bold py-3.5 rounded-lg transition min-h-[48px] text-base"
          >
            {loading ? 'Verificando…' : 'Entrar al sistema'}
          </button>

          <p className="text-xs text-slate-400 text-center leading-relaxed">
            Compatible con computadora, tablet y móvil. Cada usuario ve solo los módulos de su área.
          </p>
        </form>

        {!installed && (canInstall || isIos) && (
          <div className="mt-4 bg-slate-900/70 border border-mdc-teal/40 rounded-2xl p-5 text-center">
            <p className="text-sm text-slate-200 font-semibold mb-1">Usar como app</p>
            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              {canInstall
                ? 'Instálela en la pantalla de inicio. Se abre a pantalla completa, como una app de Android.'
                : 'En Safari: toque Compartir y luego Agregar a pantalla de inicio.'}
            </p>
            {canInstall ? (
              <button
                type="button"
                onClick={() => void install()}
                className="w-full border-2 border-mdc-teal text-mdc-teal hover:bg-mdc-teal hover:text-mdc-navy font-bold py-3 rounded-lg transition min-h-[48px] inline-flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" strokeWidth={2} aria-hidden />
                Instalar en este teléfono
              </button>
            ) : (
              <p className="text-mdc-teal text-sm font-semibold inline-flex items-center justify-center gap-2">
                <Share2 className="w-4 h-4" strokeWidth={2} aria-hidden />
                Compartir → Agregar a inicio
              </p>
            )}
          </div>
        )}

        {demo.enabled && onDemoLogin && (
          <div className="mt-4 bg-slate-900/70 border border-mdc-teal/40 rounded-2xl p-5 text-center">
            <p className="text-sm text-slate-200 font-semibold mb-1">Explorar sin registro previo</p>
            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Acceso de demostración con permisos completos para recorrer todos los módulos del HIS.
            </p>
            <button
              type="button"
              disabled={loading}
              onClick={() => onDemoLogin()}
              className="w-full border-2 border-mdc-teal text-mdc-teal hover:bg-mdc-teal hover:text-mdc-navy font-bold py-3 rounded-lg transition min-h-[48px] disabled:opacity-50"
            >
              {loading ? 'Entrando…' : 'Entrar en modo demostración'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}