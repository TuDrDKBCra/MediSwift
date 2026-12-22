import { useState, useEffect, useRef, type FormEvent, type KeyboardEvent } from 'react';
import { BrandLogo } from './BrandLogo';
import { MediSwiftLogo } from './MediSwiftLogo';
import {
  User,
  KeyRound,
  Eye,
  EyeOff,
  Shield,
  Loader2,
  Lock,
  CheckCircle,
  AlertTriangle,
  Download,
  Share2,
} from '../constants/icons';
import { getDemoLoginConfig } from '../constants/demo';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { useTenant } from '../hooks/useTenant';
import { isOriginLockedToSingleTenant } from '../utils/bootBrandingSync';
import { Building2, ChevronDown } from 'lucide-react';

interface Props {
  onLogin: (username: string, password: string) => Promise<void>;
  onDemoLogin?: () => Promise<void>;
  error: string | null;
  loading: boolean;
}

export function LoginScreen({ onLogin, onDemoLogin, error, loading }: Props) {
  const demo = getDemoLoginConfig();
  const [username, setUsername] = useState(() => {
    try {
      return localStorage.getItem('mediswift_remembered_username') || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberUser, setRememberUser] = useState(() => {
    try {
      return localStorage.getItem('mediswift_remember_preference') !== 'false';
    } catch {
      return true;
    }
  });
  const [capsLockActive, setCapsLockActive] = useState(false);
  const { canInstall, install, isIos, installed } = usePwaInstall();
  const { activeTenant, fleet, switchTenant } = useTenant();
  const [_showClinicPicker, _setShowClinicPicker] = useState(false);
  const usernameInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (username.trim()) {
      passwordInputRef.current?.focus();
    } else {
      usernameInputRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    try {
      if (rememberUser && username.trim()) {
        localStorage.setItem('mediswift_remembered_username', username.trim());
        localStorage.setItem('mediswift_remember_preference', 'true');
      } else if (!rememberUser) {
        localStorage.removeItem('mediswift_remembered_username');
        localStorage.setItem('mediswift_remember_preference', 'false');
      }
    } catch {}
  }, [username, rememberUser]);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    setCapsLockActive(e.getModifierState && e.getModifierState('CapsLock'));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) return;
    if (rememberUser) {
      try {
        localStorage.setItem('mediswift_remembered_username', username.trim());
      } catch {}
    }
    await onLogin(username.trim(), password);
  };

  return (
    <div className="min-h-screen min-h-[100dvh] bg-gradient-to-br from-[#0a1829] via-[#0f2847] to-[#081524] flex flex-col justify-between items-center p-4 sm:p-6 text-slate-100 selection:bg-blue-600 selection:text-white">
      {/* Top Banner / Brand Header con Identidad Sanitaria */}
      <header className="w-full max-w-md pt-4 text-center animate-in fade-in slide-in-from-top-4 duration-300 motion-reduce:animate-none">
        <BrandLogo className="h-28 sm:h-36 lg:h-40 mx-auto mb-1 drop-shadow-md" onDark />
        <div className="mt-1 flex flex-col items-center justify-center">
          {fleet.length > 1 && !isOriginLockedToSingleTenant() ? (
            <div className="mt-1 flex flex-col items-center gap-1 w-full max-w-xs">
              <label htmlFor="login-institution-select" className="text-[10.5px] font-bold uppercase tracking-wider text-slate-300">
                Institución / Sede activa:
              </label>
              <div className="relative w-full inline-flex items-center">
                <select
                  id="login-institution-select"
                  value={activeTenant.id}
                  onChange={(e) => switchTenant(e.target.value)}
                  aria-label="Seleccionar sede hospitalaria o institución"
                  className="w-full appearance-none bg-slate-900 border border-slate-700 hover:border-slate-500 text-white text-xs font-bold rounded-xl pl-8 pr-8 py-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-lg min-h-[44px] truncate"
                >
                  {fleet.map((t) => {
                    const displayName =
                      (t.name && t.name.trim()) ||
                      (t.shortName && t.shortName.trim()) ||
                      (t.id === 'mediswift-flagship' ? 'MediSwift' : `Sede ${t.id}`);
                    return (
                      <option key={t.id} value={t.id} className="bg-slate-900 text-white font-semibold py-1">
                        {displayName} {t.clues ? `(${t.clues})` : ''}
                      </option>
                    );
                  })}
                </select>
                <Building2 className="w-3.5 h-3.5 text-blue-400 absolute left-2.5 pointer-events-none" />
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
              </div>
              {activeTenant.clues && (
                <span className="text-[10px] font-mono text-teal-400 font-bold tracking-wider mt-0.5">
                  CLUES: {activeTenant.clues}
                </span>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Building2 className="w-3.5 h-3.5 text-blue-400" />
                <span>
                  {activeTenant.name ||
                    (activeTenant.id === 'mediswift-flagship' ? 'MediSwift Clinical Platform' : 'Portal Clínico')}
                </span>
              </div>
              {activeTenant.clues ? (
                <span className="text-[10px] font-mono text-teal-400 font-bold tracking-wider mt-0.5">
                  CLUES: {activeTenant.clues}
                </span>
              ) : null}
            </>
          )}
        </div>
      </header>

      {/* Main Login Card */}
      <main className="w-full max-w-md my-4 animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-2xl shadow-2xl p-6 sm:p-8 space-y-6">
          <div className="border-b border-slate-800 pb-3">
            <h1 className="text-lg font-bold text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-blue-400" aria-hidden="true" />
              Acceso al Sistema Hospitalario
            </h1>
          </div>

          {error && (() => {
            const isInactivity = error.toLowerCase().includes('inactividad');
            return (
              <div
                className={`border text-xs sm:text-sm p-3.5 rounded-xl flex items-start gap-2.5 shadow-sm animate-in fade-in ${
                  isInactivity
                    ? 'bg-amber-950/70 border-amber-500/60 text-amber-200'
                    : 'bg-red-950/80 border-red-500/80 text-red-200'
                }`}
                role="alert"
              >
                <div
                  className={`p-1 rounded-md shrink-0 ${
                    isInactivity
                      ? 'bg-amber-900/50 text-amber-300'
                      : 'bg-red-900/50 text-red-300'
                  }`}
                  aria-hidden
                >
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="leading-relaxed font-medium">{error}</div>
                  {!isInactivity && (
                    <div className="text-[11px] text-red-300/80 leading-normal mt-1">
                      Verifique que el teclado no haya puesto la primera letra en mayúscula ni agregado un espacio al final.
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Campo: Nombre de Usuario */}
            <div>
              <label htmlFor="login-username" className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Nombre de usuario
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" aria-hidden="true" />
                </div>
                <input
                  ref={usernameInputRef}
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 text-sm sm:text-base bg-slate-800/90 border border-slate-600 text-white placeholder:text-slate-500 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition min-h-[46px]"
                  placeholder=""
                />
              </div>
            </div>

            {/* Campo: Contraseña */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  Contraseña
                </label>
                {capsLockActive && (
                  <span role="status" aria-live="polite" className="text-[11px] font-bold text-amber-400 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" /> Bloq Mayús activo
                  </span>
                )}
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                </div>
                <input
                  ref={passwordInputRef}
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onKeyUp={handleKeyDown}
                  className="w-full pl-10 pr-12 py-3 text-sm sm:text-base bg-slate-800/90 border border-slate-600 text-white placeholder:text-slate-500 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition min-h-[46px]"
                  placeholder=""
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 min-w-[44px] min-h-[44px] px-3 flex items-center justify-center text-slate-400 hover:text-slate-200 transition cursor-pointer rounded-r-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            {/* Checkbox: Recordar Usuario */}
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2.5 min-h-[44px] text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberUser}
                  onChange={(e) => setRememberUser(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-blue-600 focus:ring-blue-500"
                />
                <span>Recordar mi usuario en este equipo</span>
              </label>
            </div>

            {/* Botón de Ingreso */}
            <button
              type="submit"
              disabled={loading || !username.trim() || !password.trim()}
              className="w-full mt-2 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white font-extrabold py-3.5 rounded-xl shadow-lg transition flex items-center justify-center gap-2 min-h-[48px] text-sm sm:text-base cursor-pointer disabled:cursor-not-allowed border border-blue-600"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  <span>Iniciando sesión…</span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Entrar al sistema</span>
                </>
              )}
            </button>
          </form>

          {!installed && (
            <div className="pt-3 border-t border-slate-800">
              <p className="text-sm text-slate-200 font-semibold mb-1">
                Descargar {activeTenant.shortName || activeTenant.name || 'esta app'} como Web App
              </p>
              <p className="text-xs text-slate-400 mb-3 leading-relaxed">
                {canInstall
                  ? 'Instálela en el escritorio de su PC o en la pantalla de inicio de su celular con el icono exclusivo de esta institución.'
                  : isIos
                    ? 'En Safari: toque Compartir y luego Agregar a pantalla de inicio.'
                    : 'Desde Chrome o Edge: haga clic en el icono de instalar en la barra de direcciones (o Menú > Instalar aplicación).'}
              </p>
              {canInstall ? (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="w-full border border-blue-500/40 hover:border-blue-400 bg-blue-500/5 hover:bg-blue-500/10 text-blue-300 font-bold py-2.5 rounded-xl transition text-xs flex items-center justify-center gap-2 min-h-[44px] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={2} aria-hidden />
                  Descargar e instalar Web App
                </button>
              ) : isIos ? (
                <p className="text-blue-400 text-xs font-semibold inline-flex items-center justify-center gap-2 w-full">
                  <Share2 className="w-3.5 h-3.5" strokeWidth={2} aria-hidden />
                  Compartir &gt; Agregar a inicio
                </p>
              ) : null}
            </div>
          )}

          {/* Modo Demostración */}
          {demo.enabled && onDemoLogin && (
            <div className="pt-3 border-t border-slate-800">
              <button
                type="button"
                disabled={loading}
                onClick={() => onDemoLogin()}
                className="w-full border border-blue-500/40 hover:border-blue-400 bg-blue-500/5 hover:bg-blue-500/10 text-blue-300 font-bold py-2.5 rounded-xl transition text-xs flex items-center justify-center gap-2 min-h-[44px] disabled:opacity-50 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Explorar en modo demostración (Demo)</span>
              </button>
            </div>
          )}

          {/* Sello discreto de plataforma */}
          <div className="pt-3 border-t border-slate-800/80 flex items-center justify-center gap-2 opacity-70 hover:opacity-100 transition-opacity">
            <span className="text-[11px] font-medium tracking-wide text-slate-400">
              Impulsado por
            </span>
            <MediSwiftLogo height={18} onDark variant="full" alt="MediSwift" />
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full max-w-md pb-2 text-center text-[11px] text-slate-400 space-y-1">
        <p className="flex items-center justify-center gap-1.5 font-medium">
          <Shield className="w-3.5 h-3.5 text-blue-400" />
          Sistema seguro para Urgencias y Hospitalización
        </p>
      </footer>
    </div>
  );
}