import type { ConnectionStatus } from '../../hooks/useAuth';
import type { ThemeMode } from '../../hooks/useThemeMode';
import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS } from '../../constants/navigation';
import type { UserProfile } from '../../types/auth';
import { ROLE_LABELS } from '../../constants/permissions';
import { logoUrl } from '../../assets/brand';
import { Sun, Moon, Plus, Menu, LogOut } from '../../constants/icons';

interface Props {
  connectionStatus: ConnectionStatus;
  connectionError: string | null;
  patientCount: number;
  themeMode: ThemeMode;
  activeSection: AppSection;
  allowedSections: AppSection[];
  profile: UserProfile;
  canCreatePatient: boolean;
  onSectionChange: (s: AppSection) => void;
  onToggleSidebar: () => void;
  onNewPatient: () => void;
  onToggleTheme: () => void;
  onLogout: () => void;
}

export function Header({
  connectionStatus,
  connectionError,
  patientCount,
  themeMode,
  activeSection,
  allowedSections,
  profile,
  canCreatePatient,
  onSectionChange,
  onToggleSidebar,
  onNewPatient,
  onToggleTheme,
  onLogout,
}: Props) {
  const statusLabel =
    connectionStatus === 'connected' ? 'En línea' : connectionStatus === 'connecting' ? 'Conectando' : 'Offline';

  const visibleSections = APP_SECTIONS.filter((s) => allowedSections.includes(s.id));

  return (
    <header className="h-12 bg-mdc-navy text-white flex items-center justify-between px-3 lg:px-5 shrink-0 border-b border-slate-700" role="banner">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {(activeSection === 'urgencias' && allowedSections.includes('urgencias')) && (
          <button
            onClick={onToggleSidebar}
            className="p-2 rounded hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-mdc-teal lg:hidden"
            aria-label="Lista de pacientes"
          >
            <Menu className="w-5 h-5" strokeWidth={1.75} />
          </button>
        )}

        <img src={logoUrl} alt="Médica de la Ciudad" className="h-8 sm:h-9 w-auto object-contain bg-white rounded px-1" />
        <div className="min-w-0 border-l border-slate-600 pl-2 sm:pl-3 hidden sm:block">
          <h1 className="text-xs sm:text-sm font-bold tracking-wide truncate">HIS — Médica de la Ciudad</h1>
          <p className="text-[10px] text-slate-400 truncate hidden sm:block">Mexicali, B.C.</p>
        </div>
      </div>

      <nav className="hidden md:flex items-center gap-0.5 text-xs" aria-label="Módulos del sistema">
        {visibleSections.map((s) => {
          const Icon = s.icon;
          const active = activeSection === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSectionChange(s.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded transition min-h-[32px] ${
                active ? 'bg-mdc-blue text-white font-semibold' : 'text-slate-400 hover:text-white hover:bg-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
              {s.label}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <div className="hidden lg:flex flex-col items-end text-[10px] leading-tight mr-1 max-w-[140px]">
          <span className="font-semibold truncate w-full text-right">{profile.nombre}</span>
          <span className="text-mdc-teal truncate w-full text-right">{ROLE_LABELS[profile.role]}</span>
        </div>

        <button
          onClick={onToggleTheme}
          className="p-2 rounded hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-mdc-teal min-h-[36px] min-w-[36px]"
          aria-label={themeMode === 'dark' ? 'Modo claro' : 'Modo oscuro'}
        >
          {themeMode === 'dark' ? (
            <Sun className="w-5 h-5 text-mdc-gold" strokeWidth={1.75} />
          ) : (
            <Moon className="w-5 h-5 text-slate-300" strokeWidth={1.75} />
          )}
        </button>

        <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-300 px-2" title={connectionError ?? undefined} role="status">
          <span className={`w-1.5 h-1.5 rounded-full ${connectionStatus === 'connected' ? 'bg-emerald-400' : connectionStatus === 'connecting' ? 'bg-amber-400' : 'bg-red-400'}`} />
          {statusLabel} · {patientCount}
        </div>

        {activeSection === 'urgencias' && canCreatePatient && (
          <button onClick={onNewPatient} className="bg-mdc-teal hover:opacity-90 text-white text-xs font-bold px-2 sm:px-3 py-2 rounded min-h-[36px] flex items-center gap-1">
            <Plus className="w-4 h-4" strokeWidth={2} />
            <span className="hidden sm:inline">Ingreso</span>
          </button>
        )}

        <button
          onClick={onLogout}
          className="p-2 rounded hover:bg-slate-700 text-slate-300 hover:text-white min-h-[36px] min-w-[36px]"
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
        >
          <LogOut className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </div>
    </header>
  );
}