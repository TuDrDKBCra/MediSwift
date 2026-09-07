import { Activity } from '../../constants/icons';

interface Props {
  onClick: () => void;
  isOpen: boolean;
}

export function FloatingWidgetFab({ onClick, isOpen }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`fixed z-40 right-4 flex items-center gap-2 rounded-full px-3.5 py-2.5 shadow-xl font-semibold text-xs transition-all duration-200 active:scale-95 ${
        isOpen
          ? 'bg-cyan-500 text-slate-950 ring-4 ring-cyan-500/30'
          : 'bg-slate-900/90 hover:bg-slate-800 text-cyan-400 border border-cyan-500/40 shadow-cyan-950/50 backdrop-blur'
      }`}
      style={{
        bottom: 'calc(4.25rem + env(safe-area-inset-bottom, 0px))'
      }}
      aria-label="Abrir widgets clínicos y telemetría"
      title="Widgets Clínicos (Telemetría, Censo, Calculadoras)"
    >
      <Activity className={`w-4 h-4 ${isOpen ? 'text-slate-950' : 'text-cyan-400 animate-pulse'}`} />
      <span className="hidden sm:inline font-bold">Widgets</span>
    </button>
  );
}
