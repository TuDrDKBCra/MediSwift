import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ThemeMode } from '../hooks/useThemeMode';
import type { UserProfile } from '../types/auth';
import type { SessionIdentity } from '../types/comms';
import type { StaffMember } from '../types/staff';
import { ROLE_LABELS } from '../constants/permissions';
import { APP_SECTIONS, SECONDARY_NAV, type AppSection } from '../constants/navigation';
import { BRAND_SHORT } from '../constants/brandMeta';
import {
  LogOut,
  KeyRound,
  Settings,
  User,
  Eye,
  Palette,
  Keyboard,
  ShieldCheck,
  Download,
  SlidersHorizontal,
  Building2,
  ChevronDown,
  X,
} from '../constants/icons';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { useTenant } from '../hooks/useTenant';
import { useAppConfig } from '../hooks/useAppConfig';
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

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-700 dark:focus-visible:outline-sky-300';

const MENU_ITEM_CLASS = `w-full flex items-center gap-2.5 px-3 py-2 min-h-[44px] text-left text-xs font-medium text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] transition cursor-pointer ${FOCUS_RING}`;

function getInitials(name: string): string {
  const cleaned = name
    .replace(/^(dr\.?|dra\.?|enf\.?|lic\.?)\s+/i, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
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
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; right: number; maxHeight: number }>({
    top: 0,
    right: 0,
    maxHeight: 480,
  });
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuPanelRef = useRef<HTMLDivElement>(null);
  const installHelpRef = useRef<HTMLDivElement>(null);

  const { activeTenant } = useTenant();
  const { config: appConfig } = useAppConfig();
  const { canInstall, install, installed, isIos } = usePwaInstall();

  const institutionShort =
    (activeTenant.isNeutral
      ? activeTenant.shortName
      : activeTenant.id !== 'medicaciudad'
        ? activeTenant.shortName
        : appConfig.hospitalDisplayName || activeTenant.shortName) || BRAND_SHORT;

  const displayName = identity?.staffNombre ?? profile.nombre;
  const triggerLabel = profile.isDemoAccount
    ? 'Exploración — Demostración'
    : identity?.staffNombre || profile.nombre;
  const initials = getInitials(profile.isDemoAccount ? 'Demo' : displayName);

  const close = useCallback(() => setOpen(false), []);
  const closeInstallHelp = useCallback(() => setInstallHelpOpen(false), []);

  useExclusiveOverlay('account-menu', open, close);
  useFocusTrap(open, menuPanelRef, { onEscape: close });

  useExclusiveOverlay('pwa-install-help', installHelpOpen && !canInstall, closeInstallHelp);
  useFocusTrap(installHelpOpen && !canInstall, installHelpRef, { onEscape: closeInstallHelp });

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
        className={`flex items-center gap-2 px-1.5 xl:px-2.5 py-1 rounded-xl bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] min-h-[44px] min-w-[44px] lg:min-h-[38px] lg:min-w-[38px] xl:min-w-0 justify-center border border-[var(--ms-border)] text-[var(--ms-text)] transition cursor-pointer text-xs font-medium ${FOCUS_RING}`}
        aria-expanded={open}
        aria-haspopup="menu"
        title={`Cuenta y configuración: ${triggerLabel}`}
      >
        <span
          className="w-7 h-7 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)]"
          aria-hidden="true"
        >
          {initials}
        </span>
        <span className="sr-only xl:hidden">Cuenta: {triggerLabel}</span>
        <span className="hidden xl:inline truncate max-w-[130px]">{triggerLabel}</span>
        <ChevronDown
          className={`hidden xl:block w-3.5 h-3.5 text-[var(--ms-muted)] transition-transform duration-150 shrink-0 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      <OverlayPortal open={open}>
        <button
          type="button"
          className="fixed inset-0 z-[110] bg-transparent"
          aria-label="Cerrar menú"
          onClick={close}
        />
        <div
          ref={menuPanelRef}
          tabIndex={-1}
          className="fixed z-[120] w-[min(19rem,calc(100vw-1rem))] overflow-y-auto overscroll-contain rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] shadow-2xl py-1 text-sm"
          style={{ top: coords.top, right: coords.right, maxHeight: coords.maxHeight }}
          role="menu"
          aria-label="Menú de cuenta"
        >
          <div className="px-3.5 py-2.5 border-b border-[var(--ms-border)]">
            <p className="font-semibold text-sm truncate text-[var(--ms-text)]">{displayName}</p>
            <p className="text-xs text-[var(--ms-muted)]">{ROLE_LABELS[profile.role]}</p>
            {identity?.area && (
              <p className="text-[11px] text-[var(--ms-muted)] mt-0.5">{identity.area}</p>
            )}
          </div>

          {/* Identidad de Turno en el menú de cuenta */}
          <div className="p-3 border-b border-[var(--ms-border)] bg-[var(--ms-surface-alt)] space-y-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--ms-muted)]">
                Personal en Turno
              </span>
              {identity ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  Subcuenta activa
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-300">
                  Titular
                </span>
              )}
            </div>
            <p className="text-xs font-semibold text-[var(--ms-text)] truncate">
              {identity?.staffNombre || profile.nombre}
            </p>
            {identity?.especialidad && (
              <p className="text-[11px] text-[var(--ms-muted)] truncate">
                {identity.especialidad}
                {identity.cedulaProfesional ? ` · Céd: ${identity.cedulaProfesional}` : ''}
              </p>
            )}

            {/* Subcuentas rápidas de guardia */}
            {staff && staff.filter((s) => s.activo).length > 0 && (
              <div className="pt-1 space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-[var(--ms-muted)] font-medium block">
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
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition cursor-pointer truncate max-w-[120px] min-h-[44px] ${FOCUS_RING} ${
                            isCur
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-[var(--ms-surface)] hover:bg-[var(--ms-bg-canvas)] border-[var(--ms-border)] text-[var(--ms-text)]'
                          }`}
                        >
                          {m.nombre.split(' ')[0]}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="flex items-center gap-1.5 pt-1.5 border-t border-[var(--ms-border)]">
              {onChangeIdentity && (
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onChangeIdentity();
                  }}
                  className={`his-btn-primary !min-h-[44px] !py-1.5 !px-2.5 !text-xs flex-1 ${FOCUS_RING}`}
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
                  className={`px-3 py-1.5 min-h-[44px] rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] hover:bg-[var(--ms-bg-canvas)] text-[var(--ms-text)] text-xs font-medium transition cursor-pointer ${FOCUS_RING}`}
                >
                  Titular
                </button>
              )}
            </div>
          </div>

          <p className="px-3.5 pt-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-[var(--ms-muted)]">
            Cuenta
          </p>

          {onOpenAccessibility && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                onOpenAccessibility();
              }}
              className={MENU_ITEM_CLASS}
            >
              <SlidersHorizontal className="w-4 h-4 text-[var(--ms-muted)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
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
              className={MENU_ITEM_CLASS}
            >
              <Building2 className="w-4 h-4 text-[var(--ms-muted)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Marca del hospital
            </button>
          )}

          {canOpenAppearance && onOpenAppearance && (
            <button
              role="menuitem"
              type="button"
              onClick={() => {
                close();
                onOpenAppearance();
              }}
              className={MENU_ITEM_CLASS}
            >
              <Palette className="w-4 h-4 text-[var(--ms-muted)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Apariencia
            </button>
          )}

          {onOpenShortcuts && (
            <button
              role="menuitem"
              type="button"
              onClick={() => {
                close();
                onOpenShortcuts();
              }}
              className={MENU_ITEM_CLASS}
            >
              <Keyboard className="w-4 h-4 text-[var(--ms-muted)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Atajos de teclado
            </button>
          )}

          <button
            role="menuitem"
            type="button"
            onClick={() => {
              close();
              onAccountSettings();
            }}
            className={MENU_ITEM_CLASS}
          >
            <User className="w-4 h-4 text-[var(--ms-muted)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            Configuración de cuenta
          </button>

          <div className="px-3.5 py-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--ms-muted)] mb-1.5">
              Tema
            </p>
            <ThemeToggle
              mode={themeMode}
              onChange={(m) => {
                if (onSetThemeMode) onSetThemeMode(m);
                else onToggleTheme();
              }}
            />
          </div>

          {!installed && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                if (canInstall) {
                  void install();
                } else {
                  setInstallHelpOpen(true);
                }
              }}
              className={MENU_ITEM_CLASS}
            >
              <Download className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="flex-1">Instalar App</span>
            </button>
          )}

          {!profile.isDemoAccount && (
            <button
              role="menuitem"
              type="button"
              onClick={() => {
                close();
                onChangePassword();
              }}
              className={MENU_ITEM_CLASS}
            >
              <KeyRound className="w-4 h-4 text-[var(--ms-muted)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Cambiar contraseña
            </button>
          )}

          <p className="px-3.5 pt-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-[var(--ms-muted)] border-t border-[var(--ms-border)] mt-1">
            Administración
          </p>

          {onRolePreview && (
            <button
              role="menuitem"
              type="button"
              onClick={() => {
                close();
                onRolePreview();
              }}
              className={`${MENU_ITEM_CLASS} text-amber-700 dark:text-amber-300`}
            >
              <Eye className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Vista previa de rol
            </button>
          )}

          {canOpenGeneralSettings && onOpenGeneralSettings && (
            <button
              role="menuitem"
              type="button"
              onClick={() => {
                close();
                onOpenGeneralSettings();
              }}
              className={MENU_ITEM_CLASS}
            >
              <Settings className="w-4 h-4 text-[var(--ms-muted)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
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
              className={`${MENU_ITEM_CLASS} text-emerald-700 dark:text-emerald-300 font-semibold`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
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
                  className={`${MENU_ITEM_CLASS} relative`}
                >
                  <Icon className="w-4 h-4 text-[var(--ms-muted)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="flex-1">{s.label}</span>
                  {badge ? (
                    <span className="min-w-[20px] h-[20px] rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[11px] font-semibold flex items-center justify-center px-1.5 tabular-nums">
                      {unreadMessages > 99 ? '99+' : unreadMessages}
                    </span>
                  ) : null}
                  {alertPriority ? (
                    <span
                      className={`w-2 h-2 rounded-full ${ATTENTION_DOT_CLASS[alertPriority]}`}
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })}

          {onOpenStatus && (
            <>
              <p className="px-3.5 pt-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-[var(--ms-muted)] border-t border-[var(--ms-border)] mt-1">
                Sistema
              </p>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  close();
                  onOpenStatus();
                }}
                className={`${MENU_ITEM_CLASS} text-sky-700 dark:text-sky-300`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                Estado de Plataforma
              </button>
            </>
          )}

          <div className="border-t border-[var(--ms-border)] mt-1 pt-1">
            <button
              role="menuitem"
              type="button"
              onClick={() => {
                close();
                onLogout();
              }}
              className={`${MENU_ITEM_CLASS} text-red-700 dark:text-red-300 hover:bg-red-500/10`}
            >
              <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Cerrar sesión
            </button>
          </div>
        </div>
      </OverlayPortal>

      {/* Diálogo de ayuda PWA (Safari iOS / Chrome / Edge) */}
      <OverlayPortal open={installHelpOpen && !canInstall}>
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
          <button
            type="button"
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs"
            aria-label="Cerrar guía de instalación"
            onClick={closeInstallHelp}
          />
          <div
            ref={installHelpRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Cómo instalar esta Web App"
            className="relative z-10 w-full max-w-sm rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] shadow-2xl p-5 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-[var(--ms-surface-alt)] border border-[var(--ms-border)]">
                  <Download className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                </span>
                <h2 className="text-sm font-semibold text-[var(--ms-text)]">
                  Instalar {institutionShort}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeInstallHelp}
                className={`p-1.5 rounded-lg text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs text-[var(--ms-muted)] leading-relaxed">
              {isIos
                ? 'En Safari toque el botón Compartir y seleccione "Agregar a pantalla de inicio". Se guardará con el icono exclusivo de esta institución.'
                : 'En Chrome o Edge haga clic en el icono de instalar en la barra de direcciones (arriba a la derecha) o en Menú > Guardar y compartir > Instalar página como aplicación.'}
            </p>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={closeInstallHelp}
                className={`his-btn-primary !min-h-[44px] !px-4 !py-2 !text-xs ${FOCUS_RING}`}
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      </OverlayPortal>
    </div>
  );
}
