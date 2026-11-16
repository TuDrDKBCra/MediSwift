import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ThemeMode } from '../hooks/useThemeMode';
import type { UserProfile } from '../types/auth';
import type { SessionIdentity } from '../types/comms';
import type { StaffMember } from '../types/staff';
import { ROLE_LABELS } from '../constants/permissions';
import { APP_SECTIONS, SECONDARY_NAV, type AppSection } from '../constants/navigation';
import {
  LogOut,
  KeyRound,
  Settings,
  User,
  Eye,
  Palette,
  Keyboard,
  Monitor,
  ShieldCheck,
  FileText,
  Download,
  SlidersHorizontal,
  Building2,
  Stethoscope,
  RotateCcw,
} from '../constants/icons';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { ThemeToggle } from './ThemeToggle';
import type { AttentionPriority } from '../constants/attention';
import { ATTENTION_DOT_CLASS } from '../constants/attention';
import { OverlayPortal } from './ui/OverlayPortal';
import { useExclusiveOverlay } from '../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../hooks/useFocusTrap';

interface Props {
  profile: UserProfile;
  identity: SessionIdentity | null;
  staff?: StaffMember[];
  onSelectIdentity?: (
    staffId: string,
    staffNombre: string,
    area?: string,
    cedulaProfesional?: string,
    especialidad?: string,
  ) => void;
  onClearIdentity?: () => void;
  onChangeIdentity?: () => void;
  themeMode: ThemeMode;
  canOpenAppearance?: boolean;
  canOpenGeneralSettings?: boolean;
  onToggleTheme: () => void;
  onSetThemeMode?: (mode: ThemeMode) => void;
  onAccountSettings: () => void;
  onChangePassword: () => void;
  onLogout: () => void;
  onRolePreview?: () => void;
  onOpenAppearance?: () => void;
  onOpenAccessibility?: () => void;
  onOpenHospitalBranding?: () => void;
  onOpenGeneralSettings?: () => void;
  onOpenShortcuts?: () => void;
  onOpenStatus?: () => void;
  allowedSections?: AppSection[];
  onOpenModule?: (section: AppSection) => void;
  unreadMessages?: number;
  sectionAlerts?: Partial<Record<AppSection, AttentionPriority | null>>;
}

export function UserAccountMenu({
  profile,
  identity,
  staff = [],
  onSelectIdentity,
  onClearIdentity,
  onChangeIdentity,
  themeMode,
  canOpenAppearance,
  canOpenGeneralSettings,
  onToggleTheme,
  onSetThemeMode,
  onAccountSettings,
  onChangePassword,
  onLogout,
  onRolePreview,
  onOpenAppearance,
  onOpenAccessibility,
  onOpenHospitalBranding,
  onOpenGeneralSettings,
  onOpenShortcuts,
  onOpenStatus,
  allowedSections = [],
  onOpenModule,
  unreadMessages = 0,
  sectionAlerts = {},
}: Props) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; right: number; maxHeight: number }>({
    top: 0,
    right: 0,
    maxHeight: 480,
  });
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuPanelRef = useRef<HTMLDivElement>(null);
  const displayName = identity?.staffNombre ?? profile.nombre;
  const { canInstall, install } = usePwaInstall();

  const close = useCallback(() => setOpen(false), []);
  useExclusiveOverlay('account-menu', open, close);
  useFocusTrap(open, menuPanelRef, { onEscape: close });

  const updateCoords = useCallback(() => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const gap = 6;
    const right = Math.max(8, window.innerWidth - r.right);
    const spaceBelow = window.innerHeight - r.bottom - gap - 8;
    const spaceAbove = r.top - gap - 8;
    const openDown = spaceBelow >= 220 || spaceBelow >= spaceAbove;
    const maxHeight = Math.max(180, openDown ? spaceBelow : spaceAbove);
    const top = openDown ? r.bottom + gap : Math.max(8, r.top - maxHeight - gap);
    setCoords({ top, right, maxHeight });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updateCoords();
  }, [open, updateCoords]);

  useEffect(() => {
    if (!open) return;
    const onResize = () => updateCoords();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [open, updateCoords]);

  return (
    <div className="relative shrink-0">
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-700/80 min-h-[44px] border border-slate-500"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Menú de cuenta y configuración"
      >
        <Settings className="w-4 h-4 text-cyan-300 shrink-0" strokeWidth={1.75} />
        <div className="hidden lg:flex flex-col items-end text-[10px] leading-tight max-w-[150px]">
          <span className="font-semibold truncate w-full text-right text-white">{displayName}</span>
          <span className="text-cyan-300 truncate w-full text-right">{ROLE_LABELS[profile.role]}</span>
        </div>
      </button>

      <OverlayPortal open={open}>
        <button
          type="button"
          className="fixed inset-0 z-[60] bg-transparent"
          aria-label="Cerrar menú"
          onClick={close}
        />
        <div
          ref={menuPanelRef}
          tabIndex={-1}
          className="fixed z-[70] w-[min(18rem,calc(100vw-1rem))] overflow-y-auto overscroll-contain rounded-xl border border-slate-500 bg-slate-800 shadow-2xl py-1 text-sm text-slate-100"
          style={{ top: coords.top, right: coords.right, maxHeight: coords.maxHeight }}
          role="menu"
          aria-label="Menú de cuenta"
        >
          <div className="px-3 py-2.5 border-b border-slate-600">
            <p className="font-semibold truncate">{displayName}</p>
            <p className="text-[10px] text-cyan-300">{ROLE_LABELS[profile.role]}</p>
            {identity?.area && <p className="text-[10px] text-slate-300 mt-0.5">{identity.area}</p>}
          </div>

          {/* Identidad de Turno en el menú de cuenta */}
          <div className="p-3 border-b border-slate-600 bg-slate-900/50 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Personal en Turno
              </span>
              {identity ? (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-300">
                  Subcuenta activa
                </span>
              ) : (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-sky-500/20 text-sky-300">
                  Titular
                </span>
              )}
            </div>
            <p className="text-xs font-bold text-white truncate">
              {identity?.staffNombre || profile.nombre}
            </p>
            {identity?.especialidad && (
              <p className="text-[10px] text-cyan-300 truncate">
                {identity.especialidad}
                {identity.cedulaProfesional ? ` · Céd: ${identity.cedulaProfesional}` : ''}
              </p>
            )}

            {/* Subcuentas rápidas de guardia (1 clic) */}
            {staff && staff.filter((s) => s.activo).length > 0 && (
              <div className="pt-1 space-y-1">
                <span className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold block">
                  Cambio rápido de guardia:
                </span>
                <div className="flex flex-wrap gap-1">
                  {staff
                    .filter((s) => s.activo)
                    .slice(0, 4)
                    .map((m) => {
                      const isCur = identity?.staffId === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            if (onSelectIdentity) {
                              const area = m.area || (m.areasAsignadas && m.areasAsignadas[0]) || undefined;
                              onSelectIdentity(m.id, m.nombre, area, m.cedulaProfesional, m.especialidad);
                            }
                            close();
                          }}
                          className={`px-2 py-0.5 rounded text-[10px] font-medium border transition cursor-pointer truncate max-w-[120px] ${
                            isCur
                              ? 'bg-emerald-600 text-white border-emerald-500'
                              : 'bg-slate-700/60 hover:bg-slate-700 border-slate-600 text-slate-200'
                          }`}
                        >
                          {m.nombre.split(' ')[0]}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="flex items-center gap-1.5 pt-1.5 border-t border-slate-700/60">
              {onChangeIdentity && (
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onChangeIdentity();
                  }}
                  className="flex-1 px-2 py-1 rounded-lg bg-mdc-blue hover:bg-mdc-blue/90 text-white text-[11px] font-bold transition text-center"
                >
                  Cambiar turno
                </button>
              )}
              {identity && onClearIdentity && (
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onClearIdentity();
                  }}
                  className="px-2 py-1 rounded-lg border border-slate-500 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold transition"
                >
                  Titular
                </button>
              )}
            </div>
          </div>

          <p className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Cuenta</p>

          {onOpenAccessibility && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                onOpenAccessibility();
              }}
              className="account-menu-item"
            >
              <SlidersHorizontal className="w-4 h-4 text-cyan-400" strokeWidth={2} />
              Accesibilidad
            </button>
          )}

          {onOpenHospitalBranding && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                onOpenHospitalBranding();
              }}
              className="account-menu-item"
            >
              <Building2 className="w-4 h-4 text-teal-300" strokeWidth={2} />
              Marca del hospital
            </button>
          )}

          {canOpenAppearance && onOpenAppearance && (
            <button role="menuitem" type="button" onClick={() => { close(); onOpenAppearance(); }} className="account-menu-item">
              <Palette className="w-4 h-4 text-cyan-300" strokeWidth={1.75} />
              Apariencia
            </button>
          )}

          {onOpenShortcuts && (
            <button role="menuitem" type="button" onClick={() => { close(); onOpenShortcuts(); }} className="account-menu-item">
              <Keyboard className="w-4 h-4 text-cyan-300" strokeWidth={1.75} />
              Atajos de teclado
            </button>
          )}

          <button role="menuitem" type="button" onClick={() => { close(); onAccountSettings(); }} className="account-menu-item">
            <User className="w-4 h-4" strokeWidth={1.75} />
            Configuración de cuenta
          </button>

          <div className="px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Tema</p>
            <ThemeToggle
              mode={themeMode}
              onChange={(m) => {
                if (onSetThemeMode) onSetThemeMode(m);
                else onToggleTheme();
              }}
            />
          </div>

          {canInstall && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                void install();
              }}
              className="account-menu-item"
            >
              <Download className="w-4 h-4 text-cyan-300" strokeWidth={1.75} />
              Instalar en este dispositivo
            </button>
          )}

          {!profile.isDemoAccount && (
            <button role="menuitem" type="button" onClick={() => { close(); onChangePassword(); }} className="account-menu-item">
              <KeyRound className="w-4 h-4" strokeWidth={1.75} />
              Cambiar contraseña
            </button>
          )}

          <p className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Administración</p>

          {onRolePreview && (
            <button role="menuitem" type="button" onClick={() => { close(); onRolePreview(); }} className="account-menu-item text-amber-200">
              <Eye className="w-4 h-4" strokeWidth={1.75} />
              Vista previa de rol
            </button>
          )}

          {canOpenGeneralSettings && onOpenGeneralSettings && (
            <button role="menuitem" type="button" onClick={() => { close(); onOpenGeneralSettings(); }} className="account-menu-item">
              <Settings className="w-4 h-4 text-mdc-gold" strokeWidth={1.75} />
              Configuración general
            </button>
          )}

          {onOpenModule && allowedSections.includes('ceo_console') && (
            <button
              role="menuitem"
              type="button"
              onClick={() => {
                close();
                onOpenModule('ceo_console');
              }}
              className="account-menu-item text-emerald-300 font-bold"
            >
              <ShieldCheck className="w-4 h-4 text-[#7CB342]" strokeWidth={1.75} />
              Consola CEO MediSwift
            </button>
          )}

          {onOpenModule &&
            SECONDARY_NAV.filter((id) => allowedSections.includes(id)).map((id) => {
              const s = APP_SECTIONS.find((x) => x.id === id);
              if (!s) return null;
              const Icon = s.icon;
              const badge = id === 'comunicacion' && unreadMessages > 0;
              const alertPriority = sectionAlerts[id] ?? null;
              return (
                <button
                  key={id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    close();
                    onOpenModule(id);
                  }}
                  className="account-menu-item relative"
                >
                  <Icon className="w-4 h-4 text-cyan-300" strokeWidth={1.75} />
                  <span className="flex-1">{s.label}</span>
                  {badge ? (
                    <span className="min-w-[18px] h-[18px] rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center px-1">
                      {unreadMessages > 9 ? '9+' : unreadMessages}
                    </span>
                  ) : null}
                  {alertPriority ? (
                    <span
                      className={`w-2 h-2 rounded-full ${ATTENTION_DOT_CLASS[alertPriority]}`}
                      aria-hidden
                    />
                  ) : null}
                </button>
              );
            })}

          {onOpenStatus && (
            <>
              <p className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Sistema</p>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  close();
                  onOpenStatus();
                }}
                className="account-menu-item text-sky-300"
              >
                <ShieldCheck className="w-4 h-4 text-sky-400" strokeWidth={1.75} />
                Estado de Plataforma
              </button>
            </>
          )}

          <div className="border-t border-slate-600 mt-1 pt-1">
            <button role="menuitem" type="button" onClick={() => { close(); onLogout(); }} className="account-menu-item text-red-300 hover:bg-red-950/40">
              <LogOut className="w-4 h-4" strokeWidth={1.75} />
              Cerrar sesión
            </button>
          </div>
        </div>
      </OverlayPortal>

      <style>{`
        .account-menu-item {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.625rem 0.75rem;
          min-height: 44px;
          text-align: left;
          cursor: pointer;
        }
        .account-menu-item:hover { background: rgb(51 65 85); }
        .account-menu-item:focus-visible {
          outline: 2px solid #67e8f9;
          outline-offset: -2px;
        }
      `}</style>
    </div>
  );
}
