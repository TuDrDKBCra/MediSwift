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
    } catch (e) {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberUser, setRememberUser] = useState(() => {
    try {
      return localStorage.getItem('mediswift_remember_preference') !== 'false';
    } catch (e) {
      return true;
    }
  });
  const [capsLockActive, setCapsLockActive] = useState(false);
  const { canInstall, install, isIos, installed } = usePwaInstall();
  const { activeTenant, fleet, switchTenant } = useTenant();
  const [showClinicPicker, setShowClinicPicker] = useState(false);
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
    } catch (e) {}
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
      } catch (e) {}
    }
    await onLogin(username.trim(), password);
  };

  return (
    <div className="min-h-screen min-h-[100dvh] bg-gradient-to-br from-[#0a1829] via-[#0f2847] to-[#081524] flex flex-col justify-between items-center p-4 sm:p-6 text-slate-100 selection:bg-blue-600 selection:text-white">
      {/* Top Banner / Brand Header con Identidad Sanitaria */}
      <header className="w-full max-w-md pt-4 text-center animate-in fade-in slide-in-from-top-4 duration-300">
        <BrandLogo className="h-28 sm:h-36 lg:h-40 mx-auto mb-1 drop-shadow-md" onDark />
        <div className="mt-1 flex flex-col items-center justify-center">
          {fleet.length > 1 ? (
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
                  className="w-full appearance-none bg-slate-900 border border-slate-700 hover:border-slate-500 text-white text-xs font-bold rounded-xl pl-8 pr-8 py-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-lg min-h-[38px] truncate"
                >
                  {fleet.map((t) => {
                    const displayName =
                      (t.name && t.name.trim()) ||
                      (t.shortName && t.shortName.trim()) ||
                      (t.id === 'medicaciudad' ? 'MediSwift Sede Hospitalaria' : `Sede ${t.id}`);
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
                <span>{activeTenant.name || 'MediSwift Clinical Platform'}</span>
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
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-blue-400" />
              Acceso al Sistema Hospitalario
            </h2>
          </div>

          {error && (
            <div
              className="bg-red-950/80 border border-red-500/80 text-red-200 text-xs sm:text-sm p-3.5 rounded-xl flex items-start gap-2.5 shadow-sm animate-in fade-in"
              role="alert"
            >
              <div className="p-1 rounded-md bg-red-900/50 text-red-300 shrink-0" aria-hidden>
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <div className="leading-relaxed font-medium">{error}</div>
                <div className="text-[11px] text-red-300/80 leading-normal">
                  Verifique que el teclado no haya puesto la primera letra en mayúscula ni agregado un espacio al final.
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (!username.trim() || !password.trim() || loading) return;
                      void onLogin(username.trim(), password);
                    }}
                    disabled={loading || !username.trim() || !password.trim()}
                    className="inline-flex items-center justify-center min-h-[40px] px-3 py-1.5 rounded-lg bg-red-800/80 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-50"
                  >
                    Reintentar
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        if ('serviceWorker' in navigator) {
                          const regs = await navigator.serviceWorker.getRegistrations();
                          for (const r of regs) await r.unregister();
                        }
                        if ('caches' in window) {
                          const keys = await caches.keys();
                          for (const k of keys) await caches.delete(k);
                        }
                        localStorage.clear();
                        sessionStorage.clear();
                      } catch {}
                      window.location.reload();
                    }}
                    className="inline-flex items-center justify-center min-h-[40px] px-3 py-1.5 rounded-lg border border-red-500/50 hover:bg-red-900/40 text-red-200 text-xs font-semibold cursor-pointer"
                  >
                    Limpiar caché
                  </button>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Campo: Nombre de Usuario */}
            <div>
              <label htmlFor="login-username" className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Nombre de usuario
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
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
                  placeholder="Usuario en minúsculas sin espacios"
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
                  <span className="text-[11px] font-bold text-amber-400 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Bloq Mayús activo
                  </span>
                )}
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <KeyRound className="w-4 h-4" />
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
                  placeholder="Contraseña de acceso"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-200 transition cursor-pointer"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Checkbox: Recordar Usuario */}
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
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
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Validando credenciales…</span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  <span>Entrar al sistema</span>
                </>
              )}
            </button>
          </form>

          {!installed && (canInstall || isIos) && (
            <div className="pt-3 border-t border-slate-800">
              <p className="text-sm text-slate-200 font-semibold mb-1">Usar como app</p>
              <p className="text-xs text-slate-400 mb-3 leading-relaxed">
                {canInstall
                  ? 'Instálela en la pantalla de inicio. Se abre a pantalla completa, como una app.'
                  : 'En Safari: toque Compartir y luego Agregar a pantalla de inicio.'}
              </p>
              {canInstall ? (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="w-full border border-blue-500/40 hover:border-blue-400 bg-blue-500/5 hover:bg-blue-500/10 text-blue-300 font-bold py-2.5 rounded-xl transition text-xs flex items-center justify-center gap-2 min-h-[40px] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={2} aria-hidden />
                  Instalar en este dispositivo
                </button>
              ) : (
                <p className="text-blue-400 text-xs font-semibold inline-flex items-center justify-center gap-2 w-full">
                  <Share2 className="w-3.5 h-3.5" strokeWidth={2} aria-hidden />
                  Compartir → Agregar a inicio
                </p>
              )}
            </div>
          )}

          {/* Modo Demostración */}
          {demo.enabled && onDemoLogin && (
            <div className="pt-3 border-t border-slate-800">
              <button
                type="button"
                disabled={loading}
                onClick={() => onDemoLogin()}
                className="w-full border border-blue-500/40 hover:border-blue-400 bg-blue-500/5 hover:bg-blue-500/10 text-blue-300 font-bold py-2.5 rounded-xl transition text-xs flex items-center justify-center gap-2 min-h-[40px] disabled:opacity-50 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Explorar en modo demostración (Demo)</span>
              </button>
            </div>
          )}

          {/* MediSwift oficial en el interior del login (siempre el logotipo con letras completas) */}
          <div className="pt-3 border-t border-slate-800/80 flex items-center justify-center">
            <MediSwiftLogo height={26} onDark variant="full" alt="MediSwift Clinical Platform" />
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full max-w-md pb-2 text-center text-[11px] text-slate-400 space-y-1">
        <p className="flex items-center justify-center gap-1.5 font-medium">
          <Shield className="w-3.5 h-3.5 text-blue-400" />
          Sistema seguro para Urgencias y Hospitalización · Expediente Clínico Oficial
        </p>
      </footer>
    </div>
  );
}